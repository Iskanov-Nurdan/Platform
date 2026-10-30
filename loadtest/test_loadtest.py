from loadtest import Stats, percentile


def test_percentile():
    data = list(range(1, 101))
    assert percentile(data, 50) == 50
    assert percentile(data, 95) == 95
    assert percentile([], 95) == 0


def test_stats_summary_and_slo():
    s = Stats()
    for ms in (100, 200, 300, 400):
        s.add("GET /x", ms, ok=True)
    s.add("GET /x", 900, ok=False)
    row = s.summary()["GET /x"]
    assert row["count"] == 5 and row["errors"] == 1 and row["p95_ms"] == 900
    assert s.error_rate() == 0.2
    assert s.violations(max_error_rate=0.01, max_p95_ms=2000) == ["error rate 20.0% > 1.0%"]
