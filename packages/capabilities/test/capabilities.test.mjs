import assert from "node:assert/strict";
import test from "node:test";
import path from "node:path";
import { mapCapabilities, toCompatFeatures, toManifestCapabilities } from "../dist/index.js";

const targets = ["chrome 111", "edge 111", "firefox 111", "safari 16.4"];

test("maps scanned source tokens into categorized capabilities", async () => {
  const report = await mapCapabilities({
    targets,
    sourceText: `
      const controller = new AbortController();
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      navigator.clipboard.writeText("x");
      const label = new Intl.ListFormat("zh-CN").format([]);
      .panel { backdrop-filter: blur(8px); transition: all .2s; }
    `,
  });

  assert.deepEqual(
    report.requiredFeatures.map((entry) => entry.id),
    ["AbortController"],
  );
  assert.ok(report.optionalFeatures.some((entry) => entry.id === "ReadableStream"));
  assert.ok(report.optionalFeatures.some((entry) => entry.id === "TextDecoder"));
  assert.ok(report.optionalFeatures.some((entry) => entry.id === "navigator.clipboard"));
  assert.ok(report.optionalFeatures.some((entry) => entry.id === "Intl.ListFormat"));
  assert.ok(report.cssFeatures.some((entry) => entry.id === "css.backdrop-filter"));
  assert.ok(report.performanceSignals.some((entry) => entry.id === "css.motion"));
});

test("supports overrides to change feature category and level", async () => {
  const report = await mapCapabilities({
    targets,
    sourceText: "const reader = response.body.getReader();",
    overrides: [
      {
        id: "ReadableStream",
        category: "requiredFeatures",
        level: "required",
        reason: "project requires streaming response",
      },
    ],
  });

  assert.deepEqual(
    report.requiredFeatures.map((entry) => entry.id),
    ["ReadableStream"],
  );
  assert.equal(report.requiredFeatures[0].level, "required");
  assert.equal(report.requiredFeatures[0].reason, "project requires streaming response");
});

test("converts runtime-relevant capabilities to CompatFeature list", async () => {
  const report = await mapCapabilities({
    targets,
    sourceText: "new AbortController(); new ResizeObserver(() => {});",
  });

  const features = toCompatFeatures(report);

  assert.ok(features.some((feature) => feature.id === "AbortController" && feature.level === "required"));
  assert.ok(features.some((feature) => feature.id === "ResizeObserver" && feature.level === "optional"));
  assert.equal(features.some((feature) => feature.id === "css.motion"), false);
});

test("converts capability report into manifest capabilities", async () => {
  const report = await mapCapabilities({
    targets,
    sourceText: "new AbortController(); .panel { transition: all .2s; }",
  });
  const capabilities = toManifestCapabilities(report);

  assert.deepEqual(capabilities.requiredFeatures, [
    { id: "AbortController", level: "required", detect: "AbortController" },
  ]);
  assert.ok(capabilities.performanceSignals.some((entry) => entry.id === "css.motion"));
});

test("scans project directory files and records scanned paths", async () => {
  const projectDir = path.resolve("fixtures/capability-source");
  const report = await mapCapabilities({
    targets,
    projectDir,
  });

  assert.ok(report.scannedFiles.some((file) => file.endsWith("component.tsx")));
  assert.equal(report.scannedFiles.some((file) => file.startsWith("/")), false);
  assert.ok(report.requiredFeatures.some((entry) => entry.id === "AbortController"));
  assert.ok(report.optionalFeatures.some((entry) => entry.id === "ResizeObserver"));
  assert.ok(report.cssFeatures.some((entry) => entry.id === "css.backdrop-filter"));
});
