export const DEFAULT_BASE = process.env.BASE_URL ?? "http://localhost:1337";

export const REPORT_FILES = {
    combined: process.env.REPORT_FILE ?? "e2e-cms-report.html",
    article: process.env.ARTICLE_REPORT_FILE ?? "e2e-article-report.html",
    user: process.env.USER_REPORT_FILE ?? "e2e-user-management-report.html",
};

export const DEFAULT_USERS = {
    A: {
        id: process.env.WRITER_A_ID ?? "writerA",
        pass: process.env.WRITER_A_PASS ?? "password",
    },
    B: {
        id: process.env.WRITER_B_ID ?? "writerB",
        pass: process.env.WRITER_B_PASS ?? "password",
    },
    CFP: {
        id: process.env.CFP_ID ?? "cfp1",
        pass: process.env.CFP_PASS ?? "password",
    },
    ADMIN: {
        id: process.env.ADMIN_ID ?? "admin1",
        pass: process.env.ADMIN_PASS ?? "password",
    },
};