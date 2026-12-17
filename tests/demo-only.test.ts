import assert from "node:assert/strict";
import { test } from "node:test";
import { signToken, verifyToken } from "../src/lib/auth/token";

const set = (values: Record<string, string | undefined>) => {
  for (const key of ["NODE_ENV", "MONGODB_URI", "JWT_SECRET", "DEMO_MODE"]) {
    if (values[key] === undefined) delete process.env[key];
    else Object.assign(process.env, { [key]: values[key] });
  }
};

test("production runs without a secret only as a demo with no database", async () => {
  set({ NODE_ENV: "production" });
  const demoToken = await signToken("user-resident");
  assert.equal(await verifyToken(demoToken), "user-resident");

  set({ NODE_ENV: "production", MONGODB_URI: "mongodb://db" });
  await assert.rejects(async () => signToken("user-resident"), /JWT_SECRET/);
  await assert.rejects(verifyToken(demoToken), /JWT_SECRET/);

  set({ NODE_ENV: "production", DEMO_MODE: "false" });
  await assert.rejects(async () => signToken("user-resident"), /JWT_SECRET/);

  set({ NODE_ENV: "production", MONGODB_URI: "mongodb://db", JWT_SECRET: "x".repeat(40) });
  assert.equal(await verifyToken(demoToken), null);
});
