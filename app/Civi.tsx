"use client";

import {
  Activity, AlertCircle, ArrowRight, Bus, Check, CheckCircle2,
  ChevronRight, CircleGauge, Cloud, Database, FileCheck2, GitBranch, Globe2,
  HeartPulse, Landmark, Library, Menu, MessageSquareText, Radio, RefreshCw,
  ShieldCheck, Siren, TriangleAlert, WifiOff, X, Zap, ExternalLink, MapPin,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

type Scenario = "healthy" | "degraded" | "outage";
type ServiceState = "operational" | "degraded" | "offline";
type Service = { id: string; name: string; description: string; url: string; source: string; status: ServiceState; latencyMs: number; uptime: string; checkedAt: string };
type City = { id: string; name: string; region: string; services: Service[] };
type Sweep = { id?: number; cityId?: string; cityName?: string; scenario: Scenario; services: Service[]; summary: string; fallbackServed: boolean; createdAt: string };

const service = (id: string, name: string, description: string, url: string, source: string, latencyMs: number): Service => ({ id, name, description, url, source, status: "operational", latencyMs, uptime: "Demo", checkedAt: "not live" });

const cities: City[] = [
  { id: "austin", name: "Austin", region: "Texas", services: [
    service("elections", "Election information", "Voting dates, ballots, and voter resources", "https://votetravis.gov/", "Travis County Clerk", 84),
    service("emergency", "Emergency information", "Official alerts and safety instructions", "https://www.austintexas.gov/emergency-management/active-emergency-information-hub", "City of Austin", 61),
    service("transit", "Public transit", "Routes, schedules, and service alerts", "https://www.capmetro.org/", "CapMetro", 112),
    service("library", "Library services", "Locations, hours, events, and digital resources", "https://library.austintexas.gov/", "Austin Public Library", 97),
  ]},
  { id: "san-francisco", name: "San Francisco", region: "California", services: [
    service("elections", "Election information", "Voting dates, ballots, and voter resources", "https://www.sf.gov/departments/department-elections", "City and County of San Francisco", 89),
    service("emergency", "Emergency information", "Preparedness, alerts, and safety resources", "https://www.sf.gov/departments/department-emergency-management", "City and County of San Francisco", 74),
    service("transit", "Public transit", "Muni routes, schedules, and service notices", "https://www.sfmta.com/", "SFMTA", 118),
    service("library", "Library services", "Locations, hours, events, and digital resources", "https://sfpl.org/", "San Francisco Public Library", 101),
  ]},
  { id: "san-diego", name: "San Diego", region: "California", services: [
    service("elections", "Election information", "Voting dates, ballots, and voter resources", "https://www.sdvote.com/", "County of San Diego", 92),
    service("emergency", "Emergency information", "Official alerts and preparedness resources", "https://www.alertsandiego.org/", "County of San Diego", 68),
    service("transit", "Public transit", "Routes, schedules, and service alerts", "https://www.sdmts.com/", "San Diego MTS", 108),
    service("library", "Library services", "Locations, hours, events, and digital resources", "https://www.sandiego.gov/public-library", "City of San Diego", 95),
  ]},
];

const bulletin = {
  title: "Example: heat advisory resources",
  body: "In a real deployment, an authorized public team would place its reviewed instructions, locations, and contact information here before an outage happens.",
  updated: "Sample content only · Not an active public alert",
};

export default function Civi() {
  const [cityId, setSelectedCityId] = useState(cities[0].id);
  const city = cities.find((item) => item.id === cityId) ?? cities[0];
  const [services, setServices] = useState(city.services);
  const [history, setHistory] = useState<Sweep[]>([]);
  const [running, setRunning] = useState<Scenario | null>(null);
  const [fallback, setFallback] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const [view, setView] = useState<"operator" | "public">("operator");
  const activeIncidents = services.filter((item) => item.status !== "operational").length;
  const averageLatency = Math.round(services.reduce((total, item) => total + item.latencyMs, 0) / services.length);
  const overall = useMemo(() => services.some((item) => item.status === "offline") ? "Major disruption" : services.some((item) => item.status === "degraded") ? "Partial disruption" : "All services available", [services]);

  useEffect(() => {
    fetch("/api/checks").then((res) => res.ok ? res.json() : null).then((data) => { if (data?.checks?.length) setHistory(data.checks); }).catch(() => undefined);
  }, []);

  function setCityId(nextCityId: string) {
    const nextCity = cities.find((item) => item.id === nextCityId) ?? cities[0];
    setSelectedCityId(nextCity.id);
    setServices(nextCity.services);
    setFallback(false);
  }

  async function runSweep(scenario: Scenario) {
    setRunning(scenario);
    try {
      const response = await fetch("/api/sweep", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ scenario, cityId: city.id }) });
      const sweep = await response.json() as Sweep;
      if (!response.ok) throw new Error("Sweep failed");
      const statusById = new Map(sweep.services.map((item) => [item.id, item]));
      setServices(city.services.map((item) => ({ ...item, ...statusById.get(item.id), url: item.url, source: item.source })));
      setFallback(sweep.fallbackServed); setHistory((current) => [{ ...sweep, cityId: city.id, cityName: city.name }, ...current].slice(0, 6));
    } catch {
      const next = city.services.map((item, index) => scenario === "healthy" ? item : scenario === "degraded" && index === 2 ? { ...item, status: "degraded" as const, latencyMs: 892 } : scenario === "outage" && index < 2 ? { ...item, status: "offline" as const, latencyMs: 0 } : item);
      setServices(next); setFallback(scenario === "outage");
    } finally { setRunning(null); }
  }

  if (view === "public") return <PublicStatus city={city} services={services} overall={overall} fallback={fallback} onBack={() => setView("operator")} />;

  return (
    <main className="civi-shell">
      <header className="civi-header"><a className="civi-brand" href="#top"><span><Landmark size={18} /></span><strong>civi</strong><small>reliability for public information</small></a><nav className={navOpen ? "open" : ""}><a href="#how-it-works">How it works</a><a href="#services">City resources</a><a href="#lab">Reliability lab</a><a href="#bulletin">Fallback page</a></nav><div className="header-end"><span className="monitoring-pill"><i /> Demo ready</span><button className="public-button" onClick={() => setView("public")}><Globe2 size={15} /> Public view</button><button className="civi-menu" onClick={() => setNavOpen(!navOpen)} aria-label="Toggle navigation">{navOpen ? <X /> : <Menu />}</button></div></header>

      <section className="civi-hero" id="top"><div className="hero-main"><span className="civi-overline"><ShieldCheck size={14} /> PUBLIC-INTEREST RELIABILITY LAB</span><h1>Important information<br />shouldn&apos;t disappear.</h1><p>Choose a city to find its official election, emergency, transit, and library websites. Then use the lab to see how a future reliability system could react if one of those services slowed down or stopped responding.</p><label className="city-picker"><span><MapPin size={14} /> Choose your city</span><select value={cityId} onChange={(event) => setCityId(event.target.value)}>{cities.map((item) => <option key={item.id} value={item.id}>{item.name}, {item.region}</option>)}</select></label><div className="hero-actions"><a className="civi-primary" href="#services"><Globe2 size={16} /> View official resources</a><a className="civi-secondary" href="#lab">Try the demo <ArrowRight size={15} /></a></div><div className="jurisdiction-note"><ShieldCheck size={15} /><span><strong>Real links, simulated status:</strong> resource buttons open official websites, but the green/yellow/red results are a controlled demonstration—not live government status.</span></div></div><div className="hero-status-card"><div className="card-top"><span>{city.name.toUpperCase()} · DEMO STATUS</span><span className="live-badge"><i /> SIMULATION</span></div><div className={`overall-icon ${activeIncidents ? "alert" : ""}`}>{activeIncidents ? <TriangleAlert /> : <CheckCircle2 />}</div><h2>{overall}</h2><p>{activeIncidents ? `${activeIncidents} simulated service${activeIncidents === 1 ? "" : "s"} need attention.` : "All four sample checks are passing."}</p><div className="status-meta"><span><strong>4</strong> resources</span><span><strong>{averageLatency} ms</strong> sample response</span><span><strong>Manual</strong> demo runs</span></div><div className="heartbeat"><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /></div></div></section>

      <section className="plain-section" id="how-it-works"><div className="plain-intro"><span className="civi-overline">CIVI IN PLAIN ENGLISH</span><h2>Think of it as a smoke alarm and a backup notice board for public websites.</h2><p>The city links are real. The outage results are practice runs that show what the finished monitoring system could do.</p></div><div className="plain-steps"><PlainStep number="1" title="Pick a city" text="civi gathers important official links in one easy place." /><PlainStep number="2" title="Practice a problem" text="A demo check pretends a public website is healthy, slow, or offline." /><PlainStep number="3" title="Keep people informed" text="If a site fails, civi shows how a previously approved notice could remain available." /></div><div className="plain-boundary"><ShieldCheck /><p><strong>What works today:</strong> city selection, official resource links, interactive outage scenarios, a public-facing view, and saved demo history. <strong>What is not live yet:</strong> automatic monitoring of government websites or official emergency alerts.</p></div></section>

      <section className="snapshot"><div><span className="civi-overline">DEMO SNAPSHOT</span><h2>{city.name} at a glance</h2></div><div className="snapshot-metrics"><Snapshot icon={<CircleGauge />} label="Sample checks passing" value={`${services.length - activeIncidents} of ${services.length}`} /><Snapshot icon={<HeartPulse />} label="Sample latency" value={`${averageLatency} ms`} /><Snapshot icon={<AlertCircle />} label="Simulated incidents" value={`${activeIncidents}`} /><Snapshot icon={<FileCheck2 />} label="Fallback sample" value="Ready" /></div></section>

      <section className="services-section" id="services"><div className="section-title"><div><span className="civi-overline">OFFICIAL RESOURCE DIRECTORY</span><h2>Useful links for {city.name}</h2><p>Each button opens the named public agency&apos;s official website in a new tab.</p></div><span className="last-check"><ShieldCheck size={14} /> Official sources</span></div><div className="service-grid">{services.map((item) => <ServiceCard service={item} key={item.id} />)}</div></section>

      <section className="lab-section-civi" id="lab"><div className="lab-copy"><span className="civi-overline light">OPERATOR TEST BENCH</span><h2>Practice the failure<br />before it matters.</h2><p>Run a controlled scenario for {city.name} to watch the dashboard change, record the practice incident, and preview a backup information page.</p><div className="safety-note"><ShieldCheck /><div><strong>This is a simulation</strong><span>These buttons never change or interrupt the official websites linked above.</span></div></div></div><div className="lab-console"><div className="console-head"><div><Radio size={16} /><span>DEMO CHECK CONTROLS</span></div><span>Cloudflare Worker</span></div><div className="scenario-list"><ScenarioButton icon={<CheckCircle2 />} title="Healthy practice run" text="Show all four sample services as available" tone="healthy" busy={running === "healthy"} onClick={() => runSweep("healthy")} /><ScenarioButton icon={<Activity />} title="Pretend transit is slow" text="Raise the sample delay and show a warning" tone="degraded" busy={running === "degraded"} onClick={() => runSweep("degraded")} /><ScenarioButton icon={<WifiOff />} title="Pretend two sites are offline" text="Show an outage and activate sample fallback content" tone="outage" busy={running === "outage"} onClick={() => runSweep("outage")} /></div><div className="console-footer"><Database size={14} /><span>Each practice run is stored as a D1 demo record.</span></div></div></section>

      <section className="bulletin-section" id="bulletin"><div className="bulletin-copy"><span className="civi-overline">BACKUP INFORMATION CONCEPT</span><h2>A useful page, even when<br />the original is unavailable.</h2><p>Before an emergency, an authorized public team could save a reviewed bulletin. If its main website went down, residents could still see that exact saved information instead of an error screen.</p><div className="fallback-rules"><span><Check /> Clearly marked as a saved copy</span><span><Check /> Shows when an agency last approved it</span><span><Check /> Never invents or rewrites emergency instructions</span></div><button onClick={() => setView("public")}>Preview resident experience <ChevronRight size={15} /></button></div><article className={`bulletin-card ${fallback ? "fallback-active" : ""}`}><div className="bulletin-banner"><Siren size={18} /><div><strong>{fallback ? "Sample fallback activated" : "Sample fallback ready"}</strong><span>{fallback ? "The practice outage is active. Showing demonstration copy." : "Demonstration content only"}</span></div></div><div className="county-mark"><span><Landmark /></span><div><strong>{city.name}</strong><small>civi reliability simulation · Not an agency page</small></div></div><span className="advisory-label">SAMPLE PUBLIC BULLETIN</span><h3>{bulletin.title}</h3><p>{bulletin.body}</p><div className="bulletin-meta"><FileCheck2 size={14} /> {bulletin.updated}</div><div className="bulletin-links"><span>Sample resource link</span><span>Sample contact link</span><span>Sample accessibility link</span></div></article></section>

      <section className="timeline-section"><div className="section-title"><div><span className="civi-overline">DEMO RECORD</span><h2>Recent practice runs</h2></div><span className="d1-tag"><Database size={14} /> Durable D1 history</span></div><div className="timeline">{(history.length ? history : [{ cityId:city.id, cityName:city.name, scenario:"healthy", services:city.services, summary:"All four sample checks passed.", fallbackServed:false, createdAt:"Demo preview" } as Sweep]).map((sweep, index) => <div className="timeline-row" key={`${sweep.createdAt}-${index}`}><span className={`timeline-signal ${sweep.scenario}`} /> <div><strong>{sweep.scenario === "healthy" ? "Healthy practice run completed" : sweep.scenario === "degraded" ? "Sample transit delay detected" : "Sample outage detected"}</strong><p>{sweep.cityName ? `${sweep.cityName}: ` : ""}{sweep.summary}</p></div><span>{sweep.createdAt.includes("T") ? new Date(sweep.createdAt).toLocaleTimeString([], { hour:"numeric", minute:"2-digit" }) : sweep.createdAt}</span><span className={`scenario-tag ${sweep.scenario}`}>{sweep.scenario}</span></div>)}</div></section>

      <section className="mission-section" id="mission"><div><span className="civi-overline light">WHY CIVI EXISTS</span><h2>Reliability is a form<br />of public access.</h2><p>Residents should be able to reach voting information, safety notices, transit updates, and community resources when those services matter most.</p></div><div className="mission-points"><Mission icon={<Cloud />} title="Detect early" text="A future live version could turn a silent website failure into a visible warning." /><Mission icon={<Zap />} title="Respond quickly" text="Cloudflare can run checks and serve backup content close to the people requesting it." /><Mission icon={<MessageSquareText />} title="Communicate clearly" text="Residents could see transparent status and agency-approved guidance instead of a mysterious error." /></div></section>

      <footer><div className="civi-brand"><span><Landmark size={15} /></span><strong>civi</strong></div><p>Built by Kayla Santiesteban as a Cloudflare civic reliability lab.</p><div><a href="https://github.com/kaylasantiesteban"><GitBranch size={14} /> GitHub</a><a href="#top">Back to top ↑</a></div></footer>
    </main>
  );
}

function Snapshot({ icon,label,value }:{ icon:React.ReactNode;label:string;value:string }) { return <div className="snapshot-item">{icon}<div><span>{label}</span><strong>{value}</strong></div></div>; }
function PlainStep({ number,title,text }:{ number:string;title:string;text:string }) { return <article><span>{number}</span><div><h3>{title}</h3><p>{text}</p></div></article>; }
function ServiceCard({ service }:{ service:Service }) { const icon = service.id === "elections" ? <Landmark /> : service.id === "emergency" ? <Siren /> : service.id === "transit" ? <Bus /> : <Library />; return <article className={`service-card ${service.status}`}><div className="service-top"><span className="service-icon">{icon}</span><span className={`service-status ${service.status}`}><i /> demo: {service.status}</span></div><h3>{service.name}</h3><p>{service.description}</p><div className="service-stats"><span><small>SAMPLE RESPONSE</small><strong>{service.status === "offline" ? "—" : `${service.latencyMs} ms`}</strong></span><span><small>STATUS SOURCE</small><strong>Simulation</strong></span></div><a className="service-foot" href={service.url} target="_blank" rel="noreferrer"><span>Open {service.source}</span><ExternalLink size={14} /></a></article>; }
function ScenarioButton({icon,title,text,tone,busy,onClick}:{icon:React.ReactNode;title:string;text:string;tone:string;busy:boolean;onClick:()=>void}) { return <button className={`scenario-row ${tone}`} onClick={onClick} disabled={busy}><span>{icon}</span><div><strong>{title}</strong><small>{text}</small></div>{busy ? <RefreshCw className="spin" /> : <PlayIcon />}</button>; }
function PlayIcon(){ return <ArrowRight size={16} />; }
function Mission({icon,title,text}:{icon:React.ReactNode;title:string;text:string}) { return <div className="mission-point"><span>{icon}</span><div><strong>{title}</strong><p>{text}</p></div></div>; }
function PublicStatus({city,services,overall,fallback,onBack}:{city:City;services:Service[];overall:string;fallback:boolean;onBack:()=>void}) { return <main className="public-shell"><header><div className="county-mark"><span><Landmark /></span><div><strong>{city.name}, {city.region}</strong><small>Official links · Simulated service status</small></div></div><button onClick={onBack}>← Operator view</button></header><div className="public-demo-note"><ShieldCheck /><span><strong>Demonstration:</strong> the links below are official; availability labels are simulated and are not agency alerts.</span></div>{fallback && <div className="public-fallback"><TriangleAlert /><span><strong>Practice fallback active.</strong> The sample outage scenario is showing demonstration backup content.</span></div>}<section className="public-hero"><span className={`public-overall ${overall === "All services available" ? "healthy" : "alert"}`}>{overall === "All services available" ? <CheckCircle2 /> : <TriangleAlert />}</span><h1>{overall}</h1><p>Simulated availability for {city.name}&apos;s public information resources.</p><span>Controlled practice run—not live monitoring</span></section><section className="public-services">{services.map((item)=><a key={item.id} href={item.url} target="_blank" rel="noreferrer"><span className={`public-dot ${item.status}`} /><div><strong>{item.name}</strong><small>Official source: {item.source}</small></div><span>Open site <ExternalLink size={12} /></span></a>)}</section><article className="public-bulletin"><span>SAMPLE BACKUP BULLETIN</span><h2>{bulletin.title}</h2><p>{bulletin.body}</p><small>{bulletin.updated}</small></article><footer><p>civi is an independent reliability demonstration, not a government agency or live alert service.</p><strong>Powered by civi</strong></footer></main>; }
