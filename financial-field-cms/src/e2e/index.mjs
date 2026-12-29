import { DEFAULT_BASE, DEFAULT_USERS, REPORT_FILES } from "./config.mjs";
import { createClient } from "./http.mjs";
import { writeHtmlReport } from "./report.mjs";
import { runArticleCrudRbac } from "./suites/article-crud-rbac.mjs";
import { runArticleWorkflow } from "./suites/article-workflow.mjs";
import { runArticleInsights } from "./suites/article-insights.mjs";
import { runArticlePublication } from "./suites/article-publication.mjs";
import { runUserManagement } from "./suites/user-management.mjs";

function parseSuiteArg() {
    const arg = process.argv.find((a) => a.startsWith("--suite="));
    return arg ? arg.split("=")[1] : "all";
}

async function cleanupDrafts(client, state) {
    for (const docId of state.createdDrafts) {
        await client.call("DELETE", `/api/articles/${docId}`, "A").catch(() => { });
    }
}

async function main() {
    const suiteArg = parseSuiteArg();
    const startedAt = new Date();
    const client = createClient(DEFAULT_BASE);

    console.log(`Target: ${DEFAULT_BASE} | Suite: ${suiteArg}`);
    await client.ensureTokens(DEFAULT_USERS, ["A", "B", "CFP", "ADMIN"]);

    const state = {
        mainArticle: null,
        noTitleId: null,
        insightDocId: null,
        createdDrafts: [],
        createdPublished: [],
    };

    const suitesToRun = {
        "article-crud": runArticleCrudRbac,
        "article-workflow": runArticleWorkflow,
        "article-insights": runArticleInsights,
        "article-publication": runArticlePublication,
        "user-management": runUserManagement,
    };

    const selected =
        suiteArg === "all"
            ? Object.values(suitesToRun)
            : suitesToRun[suiteArg]
                ? [suitesToRun[suiteArg]]
                : null;

    if (!selected) {
        console.error(
            `Suite tidak dikenal: ${suiteArg}. Pilihan: ${["all", ...Object.keys(suitesToRun)].join(", ")}`,
        );
        process.exit(1);
    }

    const summaries = [];
    for (const fn of selected) {
        summaries.push(await fn({ client, state }));
    }

    await cleanupDrafts(client, state);

    const combinedResults = summaries.flatMap((s) => s.results).map((item, idx) => ({
        ...item,
        no: idx + 1,
    }));
    const passed = summaries.reduce((acc, s) => acc + s.passed, 0);
    const failed = summaries.reduce((acc, s) => acc + s.failed, 0);
    const fatalError =
        summaries.map((s) => s.fatalError).filter(Boolean).join(" | ") || null;

    const reportPath = writeHtmlReport(REPORT_FILES.combined, {
        baseUrl: DEFAULT_BASE,
        startedAt,
        finishedAt: new Date(),
        passed,
        failed,
        fatalError,
        results: combinedResults,
    });

    console.log(`\nHTML report: ${reportPath}`);
    console.log(`Total: ${passed} lulus, ${failed} gagal`);
    if (state.createdPublished.length) {
        console.log(
            `Info: ${state.createdPublished.length} artikel published E2E perlu dibersihkan manual bila perlu.`,
        );
    }
    process.exit(failed ? 1 : 0);
}

main().catch((e) => {
    console.error("FATAL ERROR:", e.message);
    process.exit(1);
});