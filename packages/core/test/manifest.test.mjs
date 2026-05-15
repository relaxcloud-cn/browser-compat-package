import assert from "node:assert/strict";
import test from "node:test";
import {
  compareManifestWithCurrentTargets,
  createCompatManifest,
  validateCompatManifest,
} from "../dist/index.js";

test("creates and validates manifest v1", () => {
  const manifest = createCompatManifest({
    source: {
      type: "package-json",
      path: "/tmp/project/package.json",
      raw: ["last 1 chrome version"],
      hash: "hash",
    },
    targets: ["last 1 chrome version"],
    normalizedTargets: ["chrome 142"],
    packageVersion: "0.1.0",
    browserslistVersion: "4.24.4",
    generatedAt: "2026-05-11T00:00:00.000Z",
  });

  assert.equal(validateCompatManifest(manifest).ok, true);
  assert.equal(manifest.performancePolicy.lowPowerMode, "opt-in");
  assert.equal(manifest.performancePolicy.lowMemoryMode, "project-config-required");
  assert.equal(manifest.runtimePerformance.deferredSampling, true);
});

test("validates manifest capabilities when present", () => {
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
    capabilities: {
      requiredFeatures: [{ id: "AbortController", level: "required", detect: "AbortController" }],
      bootCriticalPolyfills: [],
      optionalFeatures: [{ id: "ResizeObserver", level: "optional", detect: "ResizeObserver" }],
      cssFeatures: [{ id: "css.backdrop-filter", level: "optional", reason: "visual fallback" }],
      performanceSignals: [{ id: "css.motion", level: "optional", reason: "low-power signal" }],
    },
  });

  assert.equal(validateCompatManifest(manifest).ok, true);
});

test("rejects invalid manifest shape", () => {
  const result = validateCompatManifest({
    schemaVersion: 2,
    source: {},
    targets: "chrome 111",
  });

  assert.equal(result.ok, false);
  assert.ok(result.errors.length > 0);
});

test("detects changed browserslist source", () => {
  const manifest = createCompatManifest({
    source: {
      type: "package-json",
      raw: ["chrome 120"],
      hash: "old",
    },
    targets: ["chrome 120"],
    normalizedTargets: ["chrome 120"],
    packageVersion: "0.1.0",
    generatedAt: "2026-05-11T00:00:00.000Z",
  });

  const errors = compareManifestWithCurrentTargets(
    manifest,
    { type: "package-json", raw: ["chrome 121"], hash: "new" },
    ["chrome 121"],
    ["chrome 121"],
  );

  assert.ok(errors.some((error) => error.includes("hash changed")));
  assert.ok(errors.some((error) => error.includes("targets changed")));
});
