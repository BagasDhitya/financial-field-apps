# CMS API End-to-End Testing Guide

This document provides step-by-step instructions for running the automated end-to-end (E2E) test suite (`e2e-article-flow.mjs`) to verify role-based access control (RBAC), author ownership enforcement, the editorial workflow (draft, review, approval/rejection, and publishing), and admin user management in Strapi CMS.

---

## Prerequisites

Before executing the test script, ensure the following requirements are met:

1. **Node.js** (v18 or higher recommended, with native `fetch` support) is installed on your machine.
2. **Strapi CMS Server** is running locally (default: `http://localhost:1337`) or accessible on your target environment.
3. **Test Accounts & Profiles** are configured in Strapi:
   - Two users assigned to the **Writer** role (`writerA` and `writerB`), each linked to a valid `Writer Profile`.
   - One user assigned to the **CFP (Content Focal Point / Reviewer)** role (`cfp1`).
   - One user assigned to the **Admin** role (`admin1`).
4. **Role & Route Permissions** are properly configured for `writer`, `cfp`, `admin`, and `public` (including article workflow endpoints, `/api/manage/users`, and public registration behavior).

---

## Setup & Usage

### 1. Place the Test & Report Files

Place both `e2e-article-flow.mjs` and `report.mjs` in the same working directory (for example, your project root or a dedicated `tests/` folder).

### 2. Start the Local Strapi Server

Ensure your local Strapi instance is up and running before triggering the tests:

```bash
npm run develop
```
