"""Load test for «Конструктивный учитель» (ТЗ §24–25). Standard library only.

Each virtual user registers, then loops through a teacher's real path: documents list, subscription,
lesson-plan generation (+ polling until done), document, DOCX export, course catalogue.

    python loadtest.py --base http://localhost:8080 --users 20 --duration 60 --max-p95-ms 1500
Exit code 1 when the error rate or the p95 latency (non-generation requests) exceed the thresholds.
"""
import argparse
import json
import random
import threading
import time
import urllib.error
import urllib.request
from collections import defaultdict


def percentile(values, p):
    if not values:
        return 0
    s = sorted(values)
    k = max(0, min(len(s) - 1, int(round(p / 100 * len(s))) - 1))
    return s[k]


class Stats:
    def __init__(self):
        self.lock = threading.Lock()
        self.rows = defaultdict(lambda: {"times": [], "errors": 0})
        self.codes = defaultdict(int)
        self.generations = []  # end-to-end seconds from submit to completed

    def add(self, name, ms, ok, status=None):
        with self.lock:
            if status is not None:
                self.codes[status] += 1
            self.rows[name]["times"].append(ms)
            self.rows[name]["errors"] += 0 if ok else 1

    def summary(self):
        return {name: {"count": len(r["times"]), "errors": r["errors"], "p50_ms": percentile(r["times"], 50),
                       "p95_ms": percentile(r["times"], 95), "max_ms": max(r["times"], default=0)} for name, r in sorted(self.rows.items())}

    def total(self):
        return sum(len(r["times"]) for r in self.rows.values())

    def error_rate(self):
        n = self.total()
        return sum(r["errors"] for r in self.rows.values()) / n if n else 0.0

    def violations(self, max_error_rate, max_p95_ms):
        out = []
        if self.error_rate() > max_error_rate:
            out.append(f"error rate {self.error_rate():.1%} > {max_error_rate:.1%}")
        for name, row in self.summary().items():
            if "generation-jobs" not in name and row["p95_ms"] > max_p95_ms:
                out.append(f"{name}: p95 {row['p95_ms']} ms > {max_p95_ms} ms")
        return out


class Client:
    def __init__(self, base, stats):
        self.base, self.stats, self.token = base.rstrip("/"), stats, None

    def call(self, method, path, body=None, name=None, raw=False):
        data = json.dumps(body).encode() if body is not None else None
        req = urllib.request.Request(self.base + "/api/v1" + path, data=data, method=method)
        req.add_header("Content-Type", "application/json")
        if self.token:
            req.add_header("Authorization", f"Bearer {self.token}")
        t0 = time.perf_counter()
        status, payload = 0, None
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                status = r.status
                content = r.read()
                payload = content if raw else (json.loads(content) if content else None)
        except urllib.error.HTTPError as e:
            status = e.code
        except Exception:
            status = 0
        ms = int((time.perf_counter() - t0) * 1000)
        label = name or f"{method} {path}"
        self.stats.add(label, ms, ok=200 <= status < 300, status=status)
        return status, payload


def virtual_user(i, args, stats, stop):
    c = Client(args.base, stats)
    email = f"load-{int(time.time())}-{i}-{random.randint(1000, 9999)}@example.com"
    st, data = c.call("POST", "/auth/register/", {"email": email, "password": "Str0ng-pass!", "full_name": f"Load {i}",
                                                  "language": "ky", "accept_policy": True}, name="POST /auth/register/")
    if st != 201:
        return
    c.token = data["access"]
    n = 0
    while not stop.is_set():
        n += 1
        c.call("GET", "/documents/?page_size=10", name="GET /documents/")
        c.call("GET", "/subscriptions/me/")
        c.call("GET", "/courses/")
        if n % 2 == 1:  # every other loop: a full generation cycle
            t0 = time.perf_counter()
            st, job = c.call("POST", "/generation-jobs/", {"generator_type": "lesson_plan", "language": random.choice(["ky", "ru"]),
                             "parameters": {"subject": "Математика", "grade": "5", "topic": f"Бөлчөктөр {n}", "model": random.choice(["classic", "5e", "levels"])}},
                             name="POST /generation-jobs/")
            if st == 202:
                doc_id = None
                for _ in range(60):
                    st, j = c.call("GET", f"/generation-jobs/{job['id']}/", name="GET /generation-jobs/{id}/")
                    if j and j.get("status") in ("completed", "failed"):
                        doc_id = j.get("document_id")
                        break
                    time.sleep(1)
                if doc_id:
                    with stats.lock:
                        stats.generations.append(time.perf_counter() - t0)
                    c.call("GET", f"/documents/{doc_id}/", name="GET /documents/{id}/")
                    c.call("GET", f"/documents/{doc_id}/export/?format=docx", name="GET /documents/{id}/export/", raw=True)
        time.sleep(random.uniform(args.think_min, args.think_max))  # think time between screens


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="http://localhost:8080")
    ap.add_argument("--users", type=int, default=20)
    ap.add_argument("--duration", type=int, default=60)
    ap.add_argument("--ramp", type=float, default=10, help="seconds to start all users")
    ap.add_argument("--think-min", type=float, default=3.0)
    ap.add_argument("--think-max", type=float, default=8.0)
    ap.add_argument("--max-error-rate", type=float, default=0.01)
    ap.add_argument("--max-p95-ms", type=int, default=1500)
    args = ap.parse_args()

    stats, stop = Stats(), threading.Event()
    threads = []
    t_start = time.time()
    for i in range(args.users):
        th = threading.Thread(target=virtual_user, args=(i, args, stats, stop), daemon=True)
        th.start()
        threads.append(th)
        time.sleep(args.ramp / max(args.users, 1))
    time.sleep(max(0, args.duration - (time.time() - t_start)))
    stop.set()
    for th in threads:
        th.join(timeout=70)
    elapsed = time.time() - t_start

    print(f"\nusers={args.users} duration={elapsed:.0f}s requests={stats.total()} rps={stats.total() / elapsed:.1f} errors={stats.error_rate():.2%}")
    print(f"{'endpoint':<34}{'count':>7}{'err':>6}{'p50':>8}{'p95':>8}{'max':>8}")
    for name, r in stats.summary().items():
        print(f"{name:<34}{r['count']:>7}{r['errors']:>6}{r['p50_ms']:>8}{r['p95_ms']:>8}{r['max_ms']:>8}")
    print("status codes:", dict(sorted(stats.codes.items())))
    g = stats.generations
    if g:
        print(f"generation end-to-end: n={len(g)} p50={percentile(g, 50):.1f}s p95={percentile(g, 95):.1f}s")
    problems = stats.violations(args.max_error_rate, args.max_p95_ms)
    print("\nRESULT:", "PASS" if not problems else "FAIL — " + "; ".join(problems))
    raise SystemExit(1 if problems else 0)


if __name__ == "__main__":
    main()
