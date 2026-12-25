import assert from "node:assert/strict";
import { test } from "node:test";
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from "jose";
import { googleAuthUrl, verifyIdToken } from "../src/lib/auth/google";
import { signGoogleSignUp, signToken, verifyGoogleSignUp, verifyToken } from "../src/lib/auth/token";

test("only a fresh, verified Google token made for this app is accepted", async () => {
  const { publicKey, privateKey } = await generateKeyPair("RS256");
  const keys = createLocalJWKSet({ keys: [{ ...(await exportJWK(publicKey)), alg: "RS256" }] });
  const good = { iss: "https://accounts.google.com", aud: "app", sub: "g1", nonce: "n", email: "A@x.ge", email_verified: true, name: "Ana", exp: Math.floor(Date.now() / 1000) + 60 };
  const check = async (change: object, key = privateKey) =>
    verifyIdToken(await new SignJWT({ ...good, ...change }).setProtectedHeader({ alg: "RS256" }).sign(key), "app", "n", keys);

  assert.deepEqual(await check({}), { googleId: "g1", email: "a@x.ge", name: "Ana" });
  for (const bad of [{ aud: "other-app" }, { iss: "https://evil.example" }, { nonce: "old" }, { email_verified: false }, { exp: 1 }]) {
    await assert.rejects(check(bad), JSON.stringify(bad));
  }
  await assert.rejects(check({}, (await generateKeyPair("RS256")).privateKey));
});

test("sign-up and session tokens cannot replace each other", async () => {
  const profile = { googleId: "g1", email: "a@x.ge", name: "Ana" };
  const signUp = await signGoogleSignUp(profile);
  assert.deepEqual(await verifyGoogleSignUp(signUp), profile);
  assert.equal(await verifyToken(signUp), null);
  assert.equal(await verifyGoogleSignUp(await signToken("user")), null);
});

test("the verifier itself is never sent to Google's sign-in page", () => {
  const url = new URL(googleAuthUrl("app", "http://localhost:3000/cb", { state: "s", nonce: "n", verifier: "secret-verifier" }));
  assert.equal(url.searchParams.get("state"), "s");
  assert.ok(url.searchParams.get("code_challenge"));
  assert.ok(!url.href.includes("secret-verifier"));
});
