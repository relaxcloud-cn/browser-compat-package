import assert from "node:assert/strict";
import test from "node:test";
import { createCompatManifest } from "../../core/dist/index.js";
import { initCompatRuntime } from "../dist/index.js";

const manifest = createCompatManifest({
  source: {
    type: "package-json",
    raw: ["chrome 120"],
    hash: "hash",
  },
  targets: ["chrome 120"],
  normalizedTargets: ["chrome 120"],
  packageVersion: "0.1.0",
  generatedAt: "2026-05-11T00:00:00.000Z",
});

test("marks ready and ok when required features are present", async () => {
  const classes = new Set();
  const state = await initCompatRuntime({
    manifest,
    features: [{ id: "AbortController", level: "required" }],
    global: { AbortController: function AbortController() {} },
    document: fakeDocument(classes),
  });

  assert.equal(state.decision.status, "ok");
  assert.equal(classes.has("compat-ready"), true);
  assert.equal(classes.has("compat-ok"), true);
});

test("detects Intl capabilities by default", async () => {
  const state = await initCompatRuntime({
    manifest,
    features: [
      { id: "Intl.DateTimeFormat", level: "required", detect: "Intl.DateTimeFormat" },
      { id: "Intl.ListFormat", level: "optional", detect: "Intl.ListFormat" },
    ],
    global: {
      Intl: {
        DateTimeFormat: function DateTimeFormat() {},
        ListFormat: function ListFormat() {},
      },
    },
  });

  assert.equal(state.decision.status, "ok");
});

test("marks unsupported and compat-no class for missing required features", async () => {
  const classes = new Set();
  const state = await initCompatRuntime({
    manifest,
    features: [{ id: "ReadableStream", level: "required" }],
    global: {},
    document: fakeDocument(classes),
  });

  assert.equal(state.decision.status, "unsupported");
  assert.deepEqual(state.decision.missingRequired, ["ReadableStream"]);
  assert.equal(classes.has("compat-unsupported"), true);
  assert.equal(classes.has("compat-no-readablestream"), true);
});

test("marks degraded for missing optional features", async () => {
  const classes = new Set();
  const state = await initCompatRuntime({
    manifest,
    features: [{ id: "navigator.clipboard", level: "optional" }],
    global: { navigator: {} },
    document: fakeDocument(classes),
  });

  assert.equal(state.decision.status, "degraded");
  assert.deepEqual(state.decision.missingOptional, ["navigator.clipboard"]);
  assert.equal(classes.has("compat-degraded"), true);
  assert.equal(classes.has("compat-no-navigator-clipboard"), true);
});

test("loads polyfill for missing feature and marks degraded", async () => {
  const classes = new Set();
  const state = await initCompatRuntime({
    manifest,
    features: [{ id: "ResizeObserver", level: "optional", polyfill: "resize-observer" }],
    global: {},
    document: fakeDocument(classes),
    loadPolyfill: async () => true,
  });

  assert.equal(state.decision.status, "degraded");
  assert.deepEqual(state.decision.polyfilled, ["ResizeObserver"]);
  assert.equal(classes.has("compat-polyfilled-resizeobserver"), true);
});

test("does not use package defaults when manifest is missing", async () => {
  const classes = new Set();
  const state = await initCompatRuntime({
    features: [{ id: "AbortController", level: "required" }],
    global: { AbortController: function AbortController() {} },
    document: fakeDocument(classes),
  });

  assert.equal(state.manifestLoaded, false);
  assert.equal(state.manifestValid, false);
  assert.equal(state.decision.status, "degraded");
  assert.deepEqual(state.featureResults, []);
  assert.equal(state.warnings.includes("manifest missing"), true);
});

test("uses manifest capabilities when explicit features are not provided", async () => {
  const classes = new Set();
  const manifestWithCapabilities = {
    ...manifest,
    capabilities: {
      requiredFeatures: [{ id: "AbortController", level: "required", detect: "AbortController" }],
      bootCriticalPolyfills: [],
      optionalFeatures: [{ id: "ResizeObserver", level: "optional", detect: "ResizeObserver" }],
      cssFeatures: [],
      performanceSignals: [],
    },
  };
  const state = await initCompatRuntime({
    manifest: manifestWithCapabilities,
    global: { AbortController: function AbortController() {} },
    document: fakeDocument(classes),
  });

  assert.equal(state.decision.status, "degraded");
  assert.deepEqual(state.decision.missingOptional, ["ResizeObserver"]);
  assert.equal(classes.has("compat-no-resizeobserver"), true);
});

test("supports explicit low power and low memory flags", async () => {
  const lowPower = await initCompatRuntime({
    manifest,
    features: [],
    forceLowPower: true,
    global: {},
  });
  const lowMemory = await initCompatRuntime({
    manifest,
    features: [],
    forceLowMemory: true,
    global: {},
  });

  assert.equal(lowPower.decision.status, "lowPower");
  assert.equal(lowMemory.decision.status, "lowMemory");
});

function fakeDocument(classes) {
  return {
    documentElement: {
      classList: {
        add(...tokens) {
          for (const token of tokens) {
            classes.add(token);
          }
        },
        remove(...tokens) {
          for (const token of tokens) {
            classes.delete(token);
          }
        },
      },
    },
  };
}
