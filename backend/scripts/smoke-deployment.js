import assert from "node:assert/strict";

const [frontend, api] = process.argv.slice(2);
if (!frontend || !api) throw new Error("Usage: npm run smoke:deployment -- https://app.example.com https://api.example.com/api-v1");
for (const value of [frontend, api]) {
  const url = new URL(value);
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.search || url.hash) throw new Error("Use plain frontend/API base URLs without credentials.");
  if (url.protocol !== "https:" && !["localhost", "127.0.0.1"].includes(url.hostname)) throw new Error("Remote smoke tests require HTTPS.");
}
async function check(path, expected, options = {}) {
  const result = await fetch(path, { redirect: "manual", signal: AbortSignal.timeout(120000), ...options });
  assert.equal(result.status, expected, `Unexpected HTTP status for ${new URL(path).pathname}`);
  return result;
}
await check(`${frontend}/health`, 200);
for (const path of ["/sign-in", "/dashboard/settings", "/dashboard/archived"]) {
  const result = await check(`${frontend}${path}`, 200);
  assert.equal(result.headers.get("referrer-policy"), "no-referrer");
  assert.match(result.headers.get("cache-control"), /no-store/);
}
await check(`${new URL(api).origin}/health`, 200);
for (const path of ["/user/profile", "/workspaces", "/notifications"]) await check(`${api}${path}`, 401);
const preflight = await check(`${api}/user/profile`, 204, { method: "OPTIONS", headers: { Origin: frontend, "Access-Control-Request-Method": "GET" } });
assert.equal(preflight.headers.get("access-control-allow-origin"), frontend);
const alien = await check(`${api}/user/profile`, 204, { method: "OPTIONS", headers: { Origin: "https://untrusted.example", "Access-Control-Request-Method": "GET" } });
assert.notEqual(alien.headers.get("access-control-allow-origin"), "https://untrusted.example");
console.log("PASS: frontend routes/headers, backend health, unauthenticated denials, and CORS. No records or emails were created.");
