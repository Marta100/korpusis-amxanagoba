// Some Windows computers block Next.js's native compiler (Application Control policy).
// Next.js can use its WebAssembly compiler instead, but 16.5.2 fails to find the installed package,
// so this copies it to the folder Next.js does check. Where the native compiler loads (Vercel, most
// computers) it does nothing. Runs automatically after `npm install`.
import { cpSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const { platform, arch } = process;
const native = {
  "win32-x64": "@next/swc-win32-x64-msvc", "win32-arm64": "@next/swc-win32-arm64-msvc",
}[`${platform}-${arch}`];

if (native) {
  try {
    require(native);
  } catch {
    const source = dirname(require.resolve("@next/swc-wasm-nodejs/package.json"));
    const target = join(dirname(require.resolve("next/package.json")), "wasm", "@next", "swc-wasm-nodejs");
    if (!existsSync(join(target, "wasm.js"))) cpSync(source, target, { recursive: true });
    console.log("Next.js native compiler is unavailable here; using the WebAssembly compiler.");
  }
}
