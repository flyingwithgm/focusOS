import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const dist = join(root, "dist");

function fail(message) {
  console.error(`[smoke] FAIL: ${message}`);
  process.exit(1);
}

function pass(message) {
  console.log(`[smoke] OK: ${message}`);
}

if (!existsSync(dist)) fail("dist folder not found. Run build first.");
if (!existsSync(join(dist, "index.html"))) fail("dist/index.html missing.");
if (!existsSync(join(dist, "sw.js"))) fail("dist/sw.js missing.");

const indexHtml = readFileSync(join(dist, "index.html"), "utf8");
if (!indexHtml.includes("manifest")) fail("index.html does not reference manifest.");
if (!indexHtml.includes("assets/index-")) fail("index.html does not reference built assets.");

const assetsDir = join(dist, "assets");
if (!existsSync(assetsDir)) fail("dist/assets missing.");

const assets = readdirSync(assetsDir);
if (!assets.some((name) => name.endsWith(".js"))) fail("no JS bundle in dist/assets.");
if (!assets.some((name) => name.endsWith(".css"))) fail("no CSS bundle in dist/assets.");
if (!assets.some((name) => name.includes("manifest") && name.endsWith(".webmanifest"))) {
  fail("no webmanifest emitted in dist/assets.");
}

pass("build artifacts look healthy.");
