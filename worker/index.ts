/** Cloudflare Worker entry point for the vinext-starter template. */
import { handleImageOptimization, DEFAULT_DEVICE_SIZES, DEFAULT_IMAGE_SIZES } from "vinext/server/image-optimization";
import handler from "vinext/server/app-router-entry";

interface Env {
  ASSETS: Fetcher;
  DB: D1Database;
  IMAGES: {
    input(stream: ReadableStream): {
      transform(options: Record<string, unknown>): {
        output(options: { format: string; quality: number }): Promise<{ response(): Response }>;
      };
    };
  };
}

type Scenario = "healthy" | "degraded" | "outage";
const cityNames: Record<string, string> = { austin: "Austin", "san-francisco": "San Francisco", "san-diego": "San Diego" };
const baseServices = [
  { id: "elections", name: "Election information", description: "Voting locations, dates, and notices", status: "operational", latencyMs: 84, uptime: "99.99%", checkedAt: "just now" },
  { id: "emergency", name: "Emergency alerts", description: "Safety updates and evacuation guidance", status: "operational", latencyMs: 61, uptime: "100%", checkedAt: "just now" },
  { id: "transit", name: "Public transit", description: "Routes, schedules, and service notices", status: "operational", latencyMs: 112, uptime: "99.97%", checkedAt: "just now" },
  { id: "library", name: "Library services", description: "Hours, programs, and digital resources", status: "operational", latencyMs: 97, uptime: "99.96%", checkedAt: "just now" },
];

async function ensureSweepSchema(db: D1Database) {
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS reliability_sweeps (
      id INTEGER PRIMARY KEY AUTOINCREMENT, scenario TEXT NOT NULL, services_json TEXT NOT NULL,
      summary TEXT NOT NULL, fallback_served INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL
    )`),
    db.prepare("CREATE INDEX IF NOT EXISTS idx_reliability_sweeps_created_at ON reliability_sweeps(created_at)"),
  ]);
}

function buildSweep(scenario: Scenario, requestedCityId = "austin") {
  const cityId = cityNames[requestedCityId] ? requestedCityId : "austin";
  const cityName = cityNames[cityId];
  const services = baseServices.map((service, index) => {
    if (scenario === "degraded" && service.id === "transit") return { ...service, status: "degraded", latencyMs: 892 };
    if (scenario === "outage" && index < 2) return { ...service, status: "offline", latencyMs: 0 };
    return service;
  });
  const summary = scenario === "healthy" ? "All four sample checks passed." : scenario === "degraded" ? "The sample transit check crossed the 750 ms warning threshold." : "Two sample checks were marked offline and the demonstration fallback was activated.";
  return { cityId, cityName, scenario, services, summary, fallbackServed: scenario === "outage", createdAt: new Date().toISOString() };
}

async function handleSweep(request: Request, env: Env) {
  const body = await request.json<{ scenario?: Scenario; cityId?: string }>();
  const scenario: Scenario = ["healthy", "degraded", "outage"].includes(body.scenario ?? "") ? body.scenario as Scenario : "healthy";
  const sweep = buildSweep(scenario, body.cityId);
  try {
    await ensureSweepSchema(env.DB);
    const saved = await env.DB.prepare("INSERT INTO reliability_sweeps (scenario, services_json, summary, fallback_served, created_at) VALUES (?, ?, ?, ?, ?) RETURNING id")
      .bind(sweep.scenario, JSON.stringify({ cityId: sweep.cityId, cityName: sweep.cityName, services: sweep.services }), sweep.summary, sweep.fallbackServed ? 1 : 0, sweep.createdAt).first<{ id: number }>();
    return Response.json({ ...sweep, id: saved?.id });
  } catch { return Response.json(sweep); }
}

async function handleHistory(env: Env) {
  try {
    await ensureSweepSchema(env.DB);
    const rows = await env.DB.prepare("SELECT id, scenario, services_json, summary, fallback_served, created_at FROM reliability_sweeps ORDER BY created_at DESC LIMIT 6").all<Record<string, unknown>>();
    const checks = rows.results.map((row) => {
      const saved = JSON.parse(String(row.services_json)) as unknown;
      const legacy = Array.isArray(saved);
      const record = legacy ? null : saved as { cityId?: string; cityName?: string; services?: typeof baseServices };
      return { id: row.id, cityId: record?.cityId ?? "austin", cityName: record?.cityName ?? "Austin", scenario: row.scenario, services: legacy ? saved : record?.services ?? baseServices, summary: row.summary, fallbackServed: Boolean(row.fallback_served), createdAt: row.created_at };
    });
    return Response.json({ checks });
  } catch { return Response.json({ checks: [] }); }
}

interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}

// Image security config. SVG sources with .svg extension auto-skip the
// optimization endpoint on the client side (served directly, no proxy).
// To route SVGs through the optimizer (with security headers), set
// dangerouslyAllowSVG: true in next.config.js and uncomment below:
// const imageConfig: ImageConfig = { dangerouslyAllowSVG: true };

const worker = {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/api/sweep" && request.method === "POST") return handleSweep(request, env);
    if (url.pathname === "/api/checks" && request.method === "GET") return handleHistory(env);

    if (url.pathname === "/_vinext/image") {
      const allowedWidths = [...DEFAULT_DEVICE_SIZES, ...DEFAULT_IMAGE_SIZES];
      return handleImageOptimization(request, {
        fetchAsset: (path) => env.ASSETS.fetch(new Request(new URL(path, request.url))),
        transformImage: async (body, { width, format, quality }) => {
          const result = await env.IMAGES.input(body).transform(width > 0 ? { width } : {}).output({ format, quality });
          return result.response();
        },
      }, allowedWidths);
    }

    return handler.fetch(request, env, ctx);
  },

  async scheduled(_controller: ScheduledController, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil((async () => {
      const sweep = buildSweep("healthy", "austin");
      await ensureSweepSchema(env.DB);
      await env.DB.prepare("INSERT INTO reliability_sweeps (scenario, services_json, summary, fallback_served, created_at) VALUES (?, ?, ?, ?, ?)")
        .bind(sweep.scenario, JSON.stringify({ cityId: sweep.cityId, cityName: sweep.cityName, services: sweep.services }), sweep.summary, 0, sweep.createdAt).run();
    })());
  },
};

export default worker;
