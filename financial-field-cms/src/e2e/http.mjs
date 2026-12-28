export function createClient(baseUrl, tokens = {}) {
    const currentTokens = { ...tokens };

    async function call(method, path, tokenOrRole, body) {
        const token =
            typeof tokenOrRole === "string"
                ? (currentTokens[tokenOrRole] ?? tokenOrRole)
                : null;

        const res = await fetch(`${baseUrl}${path}`, {
            method,
            headers: {
                "Content-Type": "application/json",
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: body !== undefined ? JSON.stringify(body) : undefined,
        });

        let json = null;
        try {
            json = await res.json();
        } catch {
            json = null;
        }

        return {
            status: res.status,
            json,
            endpoint: `${method} ${path.split("?")[0]}`,
        };
    }

    async function login(user, roleKey = null) {
        const res = await call("POST", "/api/auth/local", null, {
            identifier: user.id,
            password: user.pass,
        });
        if (res.status !== 200 || !res.json?.jwt) {
            throw new Error(
                `Login gagal untuk ${user.id}: ${res.status} ${JSON.stringify(res.json)}`,
            );
        }
        if (roleKey) currentTokens[roleKey] = res.json.jwt;
        return res.json.jwt;
    }

    async function ensureTokens(users, requiredRoles) {
        for (const role of requiredRoles) {
            if (!currentTokens[role] && users[role]) {
                currentTokens[role] = await login(users[role], role);
            }
        }
        return currentTokens;
    }

    return { call, login, ensureTokens, tokens: currentTokens };
}