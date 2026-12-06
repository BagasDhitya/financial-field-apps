# CMS API End-to-End Testing Guide

This document provides step-by-step instructions for running the automated end-to-end (E2E) test suite (`e2e-article-flow.mjs`) to verify role-based access control (RBAC), author ownership enforcement, and the editorial workflow (draft, review, approval/rejection, and publishing) in the Strapi CMS.

---

## Prerequisites

Before executing the test script, ensure the following requirements are met:

1. **Node.js** (v18 or higher recommended, with native `fetch` support) is installed on your machine.
2. **Strapi CMS Server** is running locally (default: `http://localhost:1337`) or accessible on your target environment.
3. **Test Accounts & Profiles** are configured in Strapi:
   - Two users assigned to the **Writer** role (`writerA` and `writerB`), each linked to a valid `Writer Profile`.
   - One user assigned to the **CFP (Content Focal Point / Reviewer)** role (`cfp1`), linked to a valid `Writer Profile`.
4. **Role Permissions** are properly configured under **Settings → Users & Permissions Plugin → Roles** for `writer`, `cfp`, and `public`.

---

## Setup & Usage

### 1. Place the Test Script
Save or place the `e2e-article-flow.mjs` file inside your project root directory (or any preferred working directory).

### 2. Start the Local Strapi Server
Ensure your local Strapi instance is up and running before triggering the tests:

```bash
npm run develop
```

### 3. Run the E2E Test Suite
Open your terminal, navigate to the directory containing `e2e-article-flow.mjs`, and execute the script by passing the credentials for your test users as environment variables:

```bash
WRITER_A_ID=writerA WRITER_A_PASS=xxx \
WRITER_B_ID=writerB WRITER_B_PASS=xxx \
CFP_ID=cfp1 CFP_PASS=xxx \
node e2e-article-flow.mjs
```

> **Note:** Replace `writerA`, `writerB`, `cfp1`, and `xxx` with the actual usernames (or emails) and passwords configured in your Strapi environment.

---

## Testing Against a Different Server (Optional)

By default, the test runner targets `http://localhost:1337`. To run the test suite against a staging or remote server, prepend the `BASE_URL` environment variable to the command:

```bash
BASE_URL=https://staging-cms.example.com \
WRITER_A_ID=writerA WRITER_A_PASS=xxx \
WRITER_B_ID=writerB WRITER_B_PASS=xxx \
CFP_ID=cfp1 CFP_PASS=xxx \
node e2e-article-flow.mjs
```

---

## Environment Variables Reference

| Variable | Required | Default | Description |
| :--- | :---: | :--- | :--- |
| `BASE_URL` | No | `http://localhost:1337` | Base URL of the target Strapi CMS instance. |
| `WRITER_A_ID` | Yes | — | Username or email of the primary test writer (`Writer A`). |
| `WRITER_A_PASS` | Yes | — | Password for `Writer A`. |
| `WRITER_B_ID` | Yes | — | Username or email of the secondary test writer (`Writer B`). |
| `WRITER_B_PASS` | Yes | — | Password for `Writer B`. |
| `CFP_ID` | Yes | — | Username or email of the reviewer/publisher (`CFP`). |
| `CFP_PASS` | Yes | — | Password for `CFP`. |

---

## Covered Test Scenarios

Running `e2e-article-flow.mjs` automatically validates the following core API behaviors:

- **Authentication:** Acquires JWT tokens for `Writer A`, `Writer B`, and `CFP`.
- **Author Ownership Protection:** Ensures the server automatically assigns the authenticated user's profile as the `author` upon creation and ignores or blocks attempts to spoof another writer's ID.
- **Access Control & Isolation:** Verifies that writers can only view, update, and submit their own drafts, and are blocked (`403 Forbidden`) from modifying other writers' articles or performing CFP actions (review/publish).
- **Editorial Lifecycle:** Validates the full state transition flow: `draft` → `in_review` → `rejected` (with revision & resubmission) → `approved` → `published`.
- **Published Content Integrity:** Confirms public accessibility of published articles and prevents unauthorized edits to live/in-review entries.