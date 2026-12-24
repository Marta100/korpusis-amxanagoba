import assert from "node:assert/strict";
import { test } from "node:test";
import { signToken, verifyToken } from "../src/lib/auth/token";

const set = (values: Record<string, string | undefined>) => {
  for (const key of ["NODE_ENV", "MONGODB_URI", "JWT_SECRET"]) {
    if (values[key] === undefined) delete process.env[key];
    else Object.assign(process.env, { [key]: values[key] });
  }
};

test("the public development secret never works with real data", async () => {
  set({});
  const devToken = await signToken("user");
  assert.equal(await verifyToken(devToken), "user");
  for (const env of [{ NODE_ENV: "production" }, { MONGODB_URI: "mongodb://db" }]) {
    set(env);
    await assert.rejects(async () => signToken("user"), /JWT_SECRET/);
    await assert.rejects(verifyToken(devToken), /JWT_SECRET/);
  }
  set({ MONGODB_URI: "mongodb://db", JWT_SECRET: "x".repeat(40) });
  assert.equal(await verifyToken(devToken), null);
});
