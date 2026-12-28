export function createRunner(suiteName) {
    const results = [];
    let passed = 0;
    let failed = 0;
    let section = suiteName;
    let endpoint = "-";

    return {
        setSection(name) {
            section = name;
            console.log(`\n[${name}]`);
        },
        setEndpoint(ep) {
            endpoint = ep;
        },
        check(name, ok, detail = "") {
            results.push({
                no: results.length + 1,
                section,
                name,
                endpoint,
                status: ok ? "PASS" : "FAIL",
                detail: detail || (ok ? "OK" : "Failed"),
            });

            if (ok) {
                passed++;
                console.log(`  PASS  ${name}`);
            } else {
                failed++;
                console.log(`  FAIL  ${name}${detail ? "  -> " + detail : ""}`);
            }
        },
        expectStatus(name, res, expectedStatus) {
            if (res?.endpoint) endpoint = res.endpoint;
            this.check(
                name,
                res.status === expectedStatus,
                `expected ${expectedStatus}, got ${res.status} ${JSON.stringify(res.json?.error?.message ?? "")}`,
            );
        },
        summary(startedAt, finishedAt, fatalError = null) {
            return { startedAt, finishedAt, passed, failed, fatalError, results };
        },
    };
}