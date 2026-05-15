import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import path from "node:path";

const distPath = path.resolve("packages/react/dist/index.js");

test("react adapter exports provider hook and banner", async () => {
  const reactAdapter = await import(`file://${distPath}`);

  assert.equal(typeof reactAdapter.CompatProvider, "function");
  assert.equal(typeof reactAdapter.useCompat, "function");
  assert.equal(typeof reactAdapter.CompatBanner, "function");
});

test("react adapter delegates to runtime instead of defining detectors", async () => {
  const source = await readFile("packages/react/src/index.tsx", "utf8");

  assert.equal(source.includes("initCompatRuntime"), true);
  assert.equal(source.includes("AbortController"), false);
  assert.equal(source.includes("ResizeObserver"), false);
  assert.equal(source.includes("IntersectionObserver"), false);
});
