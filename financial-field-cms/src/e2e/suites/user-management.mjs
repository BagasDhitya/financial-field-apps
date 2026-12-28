import { createRunner } from "../runner.mjs";

export async function runUserManagement({ client }) {
    const startedAt = new Date();
    const t = createRunner("User Management");
    let fatalError = null;

    const stamp = Date.now();
    const newUser = {
        email: `e2e-writer-${stamp}@example.test`,
        password: "Temp-Pass-12345",
        role: "writer",
        full_name: "E2E Writer",
    };

    try {
        t.setSection("User Management: RBAC & Proteksi Role Admin");
        let r = await client.call("POST", "/api/manage/users", "A", newUser);
        t.expectStatus("Writer membuat user (403)", r, 403);

        r = await client.call("POST", "/api/manage/users", "CFP", newUser);
        t.expectStatus("CFP membuat user (403)", r, 403);

        r = await client.call("POST", "/api/manage/users", "ADMIN", {
            ...newUser,
            email: `adm-${newUser.email}`,
            role: "admin",
        });
        t.expectStatus("Admin membuat user ber-role admin (400)", r, 400);

        r = await client.call("GET", "/api/manage/users", "A");
        t.expectStatus("Writer melihat list user (403)", r, 403);

        r = await client.call("GET", "/api/manage/users", "CFP");
        t.expectStatus("CFP melihat list user (403)", r, 403);

        r = await client.call("GET", "/api/manage/users", null);
        t.setEndpoint(r.endpoint);
        t.check(
            "List user tanpa token ditolak (401/403)",
            [401, 403].includes(r.status),
            `Actual status: ${r.status}`,
        );

        t.setSection("User Management: Create Writer & CFP");
        r = await client.call("POST", "/api/manage/users", "ADMIN", newUser);
        t.expectStatus("Admin membuat writer (200)", r, 200);
        const newId = r.json?.data?.id;
        t.check(
            "Role writer",
            r.json?.data?.role === "writer",
            `Actual role: ${r.json?.data?.role}`,
        );
        t.check(
            "Writer Profile terbentuk otomatis",
            Boolean(r.json?.data?.writer_profile),
            "writer_profile relation present",
        );
        t.check(
            "full_name profile sesuai input",
            r.json?.data?.writer_profile?.full_name === "E2E Writer",
            `Actual full_name: ${r.json?.data?.writer_profile?.full_name}`,
        );

        const newCfp = {
            email: `e2e-cfp-${stamp}@example.test`,
            password: "Temp-Pass-12345",
            role: "cfp",
            full_name: "E2E CFP",
        };
        r = await client.call("POST", "/api/manage/users", "ADMIN", newCfp);
        t.expectStatus("Admin membuat CFP (200)", r, 200);
        const newCfpId = r.json?.data?.id;
        t.check(
            "Role cfp",
            r.json?.data?.role === "cfp",
            `Actual role: ${r.json?.data?.role}`,
        );
        t.check(
            "Profile CFP terbentuk otomatis",
            Boolean(r.json?.data?.writer_profile),
            "writer_profile relation present",
        );
        t.check(
            "full_name CFP sesuai input",
            r.json?.data?.writer_profile?.full_name === "E2E CFP",
            `Actual full_name: ${r.json?.data?.writer_profile?.full_name}`,
        );

        r = await client.call("POST", "/api/auth/local", null, {
            identifier: newCfp.email,
            password: newCfp.password,
        });
        t.expectStatus("User CFP baru bisa login (200)", r, 200);
        if (newCfpId) {
            r = await client.call("PATCH", `/api/manage/users/${newCfpId}`, "ADMIN", {
                blocked: true,
            });
            t.expectStatus("Nonaktifkan user CFP tes (200)", r, 200);
        }

        r = await client.call("POST", "/api/auth/local", null, {
            identifier: newUser.email,
            password: newUser.password,
        });
        t.expectStatus("User writer baru bisa login (200)", r, 200);

        const newWriterJwt = r.json?.jwt;
        r = await client.call("GET", "/api/my-articles", newWriterJwt);
        t.expectStatus("User writer baru bisa akses my-articles (200)", r, 200);

        r = await client.call("GET", "/api/manage/users", "ADMIN");
        t.setEndpoint(r.endpoint);
        t.check(
            "List user memuat user baru",
            r.status === 200 && Boolean(r.json?.data?.some((u) => u.id === newId)),
            `status ${r.status}, id ${newId}`,
        );

        t.setSection("User Management: Edit Data Akun");
        const updatedEmail = `e2e-writer-updated-${stamp}@example.test`;
        r = await client.call("PATCH", `/api/manage/users/${newId}`, "ADMIN", {
            full_name: "E2E Writer Updated",
            email: updatedEmail,
            role: "cfp",
        });
        t.expectStatus("Admin edit full_name, email, dan role user (200)", r, 200);
        t.check(
            "full_name terupdate",
            r.json?.data?.writer_profile?.full_name === "E2E Writer Updated",
            `Actual full_name: ${r.json?.data?.writer_profile?.full_name}`,
        );
        t.check(
            "email terupdate",
            r.json?.data?.email === updatedEmail,
            `Actual email: ${r.json?.data?.email}`,
        );
        t.check(
            "role terupdate ke cfp",
            r.json?.data?.role === "cfp",
            `Actual role: ${r.json?.data?.role}`,
        );

        r = await client.call("PATCH", `/api/manage/users/${newId}`, "ADMIN", {
            role: "writer",
        });
        t.expectStatus("Admin kembalikan role ke writer (200)", r, 200);

        r = await client.call("PATCH", `/api/manage/users/${newId}`, "ADMIN", {
            email: "bukan-email-valid",
        });
        t.expectStatus("Edit email tidak valid ditolak (400)", r, 400);

        r = await client.call("PATCH", `/api/manage/users/${newId}`, "ADMIN", {
            email: newCfp.email,
        });
        t.expectStatus("Edit email duplikat ditolak (400)", r, 400);

        r = await client.call("PATCH", `/api/manage/users/${newId}`, "ADMIN", {
            role: "admin",
        });
        t.expectStatus("Admin menaikkan user ke admin (400)", r, 400);

        t.setSection("User Management: Validasi Input & Default Role");
        r = await client.call("POST", "/api/manage/users", "ADMIN", {
            ...newUser,
            email: updatedEmail,
        });
        t.expectStatus("Email duplikat ditolak (400)", r, 400);

        r = await client.call("POST", "/api/manage/users", "ADMIN", {
            email: "bukan-email",
            password: "Temp-Pass-12345",
            role: "writer",
        });
        t.expectStatus("Email tidak valid ditolak (400)", r, 400);

        r = await client.call("POST", "/api/manage/users", "ADMIN", {
            email: `pendek-${stamp}@example.test`,
            password: "123",
            role: "writer",
        });
        t.expectStatus("Password terlalu pendek ditolak (400)", r, 400);

        r = await client.call("POST", "/api/manage/users", "ADMIN", {
            email: `default-${stamp}@example.test`,
            password: "Temp-Pass-12345",
        });
        t.expectStatus("Buat user tanpa role (200)", r, 200);
        t.check(
            "Role default writer",
            r.json?.data?.role === "writer",
            `Actual role: ${r.json?.data?.role}`,
        );
        t.check(
            "Profile terbentuk untuk user tanpa role eksplisit",
            Boolean(r.json?.data?.writer_profile),
            "writer_profile relation present",
        );
        const defaultId = r.json?.data?.id;
        if (defaultId) {
            r = await client.call("PATCH", `/api/manage/users/${defaultId}`, "ADMIN", {
                blocked: true,
            });
            t.expectStatus("Nonaktifkan user default-role (200)", r, 200);
        }

        t.setSection("User Management: Aktivasi & Registrasi Publik");
        r = await client.call("POST", "/api/auth/local/register", null, {
            username: `reg${stamp}`,
            email: `reg-${stamp}@example.test`,
            password: "Temp-Pass-12345",
        });
        t.setEndpoint(r.endpoint);
        t.check(
            "Registrasi publik ditutup",
            r.status >= 400,
            `Actual status: ${r.status}`,
        );

        r = await client.call("PATCH", `/api/manage/users/${newId}`, "ADMIN", {
            blocked: true,
        });
        t.expectStatus("Admin menonaktifkan user (200)", r, 200);

        r = await client.call("POST", "/api/auth/local", null, {
            identifier: updatedEmail,
            password: newUser.password,
        });
        t.setEndpoint(r.endpoint);
        t.check(
            "User nonaktif tidak bisa login",
            r.status === 400,
            `Actual status: ${r.status}`,
        );

        console.log(
            `  info  user tes e2e-writer-${stamp} tertinggal (diblokir), hapus manual di Content Manager`,
        );
    } catch (e) {
        fatalError = e.message;
        t.check("Fatal error di user-management", false, e.message);
    }

    return t.summary(startedAt, new Date(), fatalError);
}