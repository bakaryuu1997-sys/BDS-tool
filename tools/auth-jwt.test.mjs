// 28/12 — tự kiểm phiên đăng nhập (ES256 + JWKS) thay vì hỏi Supabase /auth/v1/user mỗi lượt
import test from "node:test";
import assert from "node:assert/strict";
import { verifySupabaseJwt } from "./api/_bds-http.mjs";
import { SUPABASE_URL, OWNER_EMAIL } from "./content.js";

const b64u = (buf) => Buffer.from(buf).toString("base64url");
async function makeToken(kp, kid, payload) {
  const h = b64u(JSON.stringify({ alg: "ES256", kid, typ: "JWT" })), p = b64u(JSON.stringify(payload));
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, kp.privateKey, new TextEncoder().encode(`${h}.${p}`));
  return `${h}.${p}.${b64u(sig)}`;
}

test("verifySupabaseJwt: chữ ký ES256 đúng → không gọi /auth/v1/user; sai chữ ký / hết hạn / người khác → từ chối", async () => {
  const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const jwk = { ...(await crypto.subtle.exportKey("jwk", kp.publicKey)), kid: "k-test", alg: "ES256", use: "sig" };
  const realFetch = globalThis.fetch;
  const asked = [];
  globalThis.fetch = async (u) => { asked.push(String(u)); if (/jwks\.json/.test(u)) return { ok: true, json: async () => ({ keys: [jwk] }) }; throw new Error("không được gọi " + u); };
  try {
    const now = Math.floor(Date.now() / 1000);
    const base = { sub: "u-1", email: OWNER_EMAIL, iss: `${SUPABASE_URL}/auth/v1`, exp: now + 600 };
    const ok = await verifySupabaseJwt(await makeToken(kp, "k-test", base));
    assert.equal(ok.userId, "u-1");
    assert.ok(asked.every((u) => /jwks\.json/.test(u)), asked.join(" "));
    await assert.rejects(verifySupabaseJwt(await makeToken(kp, "k-test", { ...base, exp: now - 5 })), { status: 401 });
    await assert.rejects(verifySupabaseJwt(await makeToken(kp, "k-test", { ...base, email: "x@example.com" })), { status: 403 });
    const good = await makeToken(kp, "k-test", { ...base, sub: "u-2" });
    const forged = good.split(".").slice(0, 2).join(".") + "." + b64u(new Uint8Array(64));
    await assert.rejects(verifySupabaseJwt(forged), { status: 401 });
  } finally { globalThis.fetch = realFetch; }
});
