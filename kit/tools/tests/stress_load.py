#!/usr/bin/env python3
"""Run check.py (and optionally the test suite) several times while CPU burners load the machine,
and print each run's verdicts. Proof that a verdict does not depend on how busy the machine is:
the same correct page must get the same verdict every time, or "inconclusive" (exit 4), never a
FAIL that a fast machine would not give.

  python3 stress_load.py                      # check.py all on the engine's kitchen sink, 5 runs, 4 burners
  python3 stress_load.py --runs 3 --burners 6 --suite
  python3 stress_load.py --target ../../engine/demo/field-drift.html --only pointer

Not part of the unit tests (it takes many minutes). The burners are started before each run and
stopped after it, whatever happens; one Chrome at a time.
"""

import argparse
import json
import multiprocessing
import os
import subprocess
import sys
import tempfile
import time

HERE = os.path.dirname(os.path.abspath(__file__))
TOOLS = os.path.dirname(HERE)
KIT = os.path.dirname(TOOLS)
CHECK = os.path.join(TOOLS, "check.py")
KEY = ("live.intro", "live.pointer", "live.states", "live.pinned", "live.axis", "live.pacing")


def burn():
    x = 0
    while True:
        x = (x * 31 + 7) % 1000003


class Burners:
    def __init__(self, n):
        self.n, self.procs = n, []

    def __enter__(self):
        self.procs = [multiprocessing.Process(target=burn, daemon=True) for _ in range(self.n)]
        for p in self.procs:
            p.start()
        return self

    def __exit__(self, *exc):
        for p in self.procs:
            p.terminate()
        for p in self.procs:
            p.join(5)
        return False


def loadavg():
    try:
        with open("/proc/loadavg") as fh:
            return fh.read().split()[0]
    except OSError:
        return "?"


def run_check(target, only, timeout):
    out = tempfile.mkdtemp(prefix="stress-film-")
    cmd = [sys.executable, CHECK, "all" if not only else "live", target, "--json"]
    cmd += ["--only", only] if only else ["--out", out]
    t0 = time.time()
    p = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, timeout=timeout)
    took = time.time() - t0
    try:
        rep = json.loads(p.stdout.decode("utf-8", "replace"))
    except ValueError:
        rep = {"error": "no JSON"}
    subprocess.call(["rm", "-rf", out])
    return p.returncode, took, rep


def run_suite(timeout):
    t0 = time.time()
    p = subprocess.run([sys.executable, "-m", "unittest", os.path.join(HERE, "test_check.py")],
                       stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=timeout)
    tail = p.stdout.decode("utf-8", "replace").strip().splitlines()[-1:]
    fails = [l for l in p.stdout.decode("utf-8", "replace").splitlines() if l.startswith(("FAIL:", "ERROR:"))]
    return p.returncode, time.time() - t0, tail + fails


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--target", default=os.path.join(KIT, "engine", "demo", "kitchen-sink.html"))
    ap.add_argument("--only", help="live groups (default: check.py all)")
    ap.add_argument("--runs", type=int, default=5)
    ap.add_argument("--burners", type=int, default=4)
    ap.add_argument("--suite", action="store_true", help="also run the unit and browser tests under load, each run")
    ap.add_argument("--timeout", type=int, default=1800)
    args = ap.parse_args()
    rows = []
    for k in range(1, args.runs + 1):
        with Burners(args.burners):
            time.sleep(2)  # let the burners take the CPU first
            before = loadavg()
            code, took, rep = run_check(args.target, args.only, args.timeout)
            statuses = {c["id"]: c["status"] for c in rep.get("checks", [])}
            fps = None
            for c in rep.get("checks", []):
                if c["id"] == "live.pacing":
                    fps = c.get("measured", {}).get("median_fps")
            row = {"run": k, "exit": code, "seconds": round(took), "load_start": before, "load_end": loadavg(),
                   "pacing_fps": fps, "verdicts": {i: statuses.get(i) for i in KEY},
                   "not_pass": sorted(i for i, s in statuses.items() if s not in ("pass", "warn")),
                   "error": rep.get("error")}
            if args.suite:
                s_code, s_took, s_tail = run_suite(args.timeout * 2)
                row["suite"] = {"exit": s_code, "seconds": round(s_took), "result": s_tail}
        rows.append(row)
        print(json.dumps(row), flush=True)
    codes = sorted({r["exit"] for r in rows})
    print("exits over %d runs with %d burners: %s" % (len(rows), args.burners, codes))
    return 0 if codes in ([0], [0, 4], [4]) else 1


if __name__ == "__main__":
    sys.exit(main())
