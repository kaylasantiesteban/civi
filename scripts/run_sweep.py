#!/usr/bin/env python3
"""Run a controlled civi reliability scenario."""
import argparse, json, urllib.request, urllib.error

parser = argparse.ArgumentParser(description="Run a civi service health sweep")
parser.add_argument("scenario", choices=["healthy", "degraded", "outage"], nargs="?", default="healthy")
parser.add_argument("--url", default="http://localhost:3000")
args = parser.parse_args()
request = urllib.request.Request(f"{args.url.rstrip('/')}/api/sweep", data=json.dumps({"scenario":args.scenario}).encode(), headers={"content-type":"application/json"}, method="POST")
try:
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    with opener.open(request, timeout=10) as response:
        result = json.load(response)
        print(result["summary"])
        print(f"Fallback served: {'yes' if result['fallbackServed'] else 'no'}")
except urllib.error.URLError as exc:
    raise SystemExit(f"Could not reach civi. Start it with npm run dev first.\n{exc}") from exc
