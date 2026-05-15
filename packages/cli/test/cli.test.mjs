import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(fileURLToPath(new URL("../../..", import.meta.url)));
const cliPath = path.join(rootDir, "packages/cli/dist/index.js");
const fixturesDir = path.join(rootDir, "fixtures");

test("prepare reads package.json browserslist", async () => {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), "browser-compat-"));
  const outPath = path.join(tempDir, "browser-compat.manifest.json");

  try {
    const result = runCli([
      "prepare",
      "--project",
      path.join(fixturesDir, "web-front-end-browserslist"),
      "--out",
      outPath,
      "--strict-browserslist",
    ]);

    assert.equal(result.status, 0, result.stderr);

    const manifest = JSON.parse(await readFile(outPath, "utf8"));
    assert.equal(manifest.source.type, "package-json");
    assert.equal(manifest.source.path, "package.json");
    assert.deepEqual(manifest.targets, ["chrome 111", "edge 111", "firefox 111", "safari 16.4"]);
    assert.equal(JSON.stringify(manifest).includes("/email-disposal"), false);
    assert.equal(JSON.stringify(manifest).includes("512"), false);
    assert.equal(JSON.stringify(manifest).includes("350"), false);
    assert.equal(JSON.stringify(manifest).includes("4GB"), false);
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
});

test("prepare can embed capability mapping in manifest", async () => {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), "browser-compat-"));
  const outPath = path.join(tempDir, "browser-compat.manifest.json");

  try {
    const result = runCli([
      "prepare",
      "--project",
      path.join(fixturesDir, "capability-source"),
      "--out",
      outPath,
      "--targets",
      "chrome 111, edge 111, firefox 111, safari 16.4",
      "--with-capabilities",
    ]);

    assert.equal(result.status, 0, result.stderr);

    const manifest = JSON.parse(await readFile(outPath, "utf8"));
    assert.ok(manifest.capabilities.requiredFeatures.some((entry) => entry.id === "AbortController"));
    assert.ok(manifest.capabilities.optionalFeatures.some((entry) => entry.id === "ResizeObserver"));
    assert.ok(manifest.capabilities.cssFeatures.some((entry) => entry.id === "css.backdrop-filter"));
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
});

test("prepare reads .browserslistrc", async () => {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), "browser-compat-"));
  const outPath = path.join(tempDir, "browser-compat.manifest.json");

  try {
    const result = runCli([
      "prepare",
      "--project",
      path.join(fixturesDir, "browserslistrc-project"),
      "--out",
      outPath,
      "--strict-browserslist",
    ]);

    assert.equal(result.status, 0, result.stderr);

    const manifest = JSON.parse(await readFile(outPath, "utf8"));
    assert.equal(manifest.source.type, "browserslistrc");
    assert.deepEqual(manifest.targets, ["chrome 120", "firefox 120"]);
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
});

test("prepare records cli override source", async () => {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), "browser-compat-"));
  const outPath = path.join(tempDir, "browser-compat.manifest.json");

  try {
    const result = runCli([
      "prepare",
      "--project",
      path.join(fixturesDir, "no-browserslist"),
      "--out",
      outPath,
      "--targets",
      "chrome 120, firefox 120",
    ]);

    assert.equal(result.status, 0, result.stderr);

    const manifest = JSON.parse(await readFile(outPath, "utf8"));
    assert.equal(manifest.source.type, "cli-override");
    assert.deepEqual(manifest.targets, ["chrome 120", "firefox 120"]);
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
});

test("strict mode fails without explicit browserslist", () => {
  const result = runCli([
    "prepare",
    "--project",
    path.join(fixturesDir, "no-browserslist"),
    "--out",
    path.join(os.tmpdir(), "unused-browser-compat.manifest.json"),
    "--strict-browserslist",
  ]);

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /No explicit browserslist found/);
});

test("check fails after browserslist changes", async () => {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), "browser-compat-"));
  const projectDir = path.join(tempDir, "project");
  const outPath = path.join(tempDir, "browser-compat.manifest.json");

  try {
    await import("node:fs/promises").then(async ({ mkdir }) => mkdir(projectDir));
    await writeFile(
      path.join(projectDir, "package.json"),
      JSON.stringify({ browserslist: ["chrome 120"] }, null, 2),
      "utf8",
    );

    assert.equal(runCli(["prepare", "--project", projectDir, "--out", outPath]).status, 0);

    await writeFile(
      path.join(projectDir, "package.json"),
      JSON.stringify({ browserslist: ["chrome 121"] }, null, 2),
      "utf8",
    );

    const result = runCli(["check", "--project", projectDir, "--manifest", outPath]);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /manifest is out of date/);
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
});

test("report outputs capability mapping from project browserslist and source scan", async () => {
  const result = runCli([
    "report",
    "--project",
    path.join(fixturesDir, "capability-source"),
    "--targets",
    "chrome 111, edge 111, firefox 111, safari 16.4",
    "--format",
    "json",
  ]);

  assert.equal(result.status, 0, result.stderr);

  const report = JSON.parse(result.stdout);
  assert.deepEqual(report.targets, ["chrome 111", "edge 111", "firefox 111", "safari 16.4"]);
  assert.equal(report.scannedFiles.some((file) => file.startsWith("/")), false);
  assert.ok(report.requiredFeatures.some((entry) => entry.id === "AbortController"));
  assert.ok(report.optionalFeatures.some((entry) => entry.id === "ResizeObserver"));
  assert.ok(report.cssFeatures.some((entry) => entry.id === "css.backdrop-filter"));
});

test("report can also write css report", async () => {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), "browser-compat-"));
  const reportPath = path.join(tempDir, "capabilities.json");
  const cssReportPath = path.join(tempDir, "css-report.json");

  try {
    const result = runCli([
      "report",
      "--project",
      path.join(fixturesDir, "capability-source"),
      "--targets",
      "chrome 111, edge 111, firefox 111, safari 16.4",
      "--out",
      reportPath,
      "--css-report",
      cssReportPath,
      "--format",
      "json",
    ]);

    assert.equal(result.status, 0, result.stderr);

    const cssReport = JSON.parse(await readFile(cssReportPath, "utf8"));
    assert.ok(cssReport.findings.some((finding) => finding.property === "transition"));
    assert.equal(cssReport.scannedFiles.some((file) => file.startsWith("/")), false);
    assert.equal(cssReport.findings.some((finding) => finding.source?.startsWith("/")), false);
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
});

test("generate writes manifest with capabilities and optional capability report", async () => {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), "browser-compat-"));
  const manifestPath = path.join(tempDir, "browser-compat.manifest.json");
  const capabilitiesPath = path.join(tempDir, "capabilities.json");

  try {
    const result = runCli([
      "generate",
      "--project",
      path.join(fixturesDir, "capability-source"),
      "--out",
      manifestPath,
      "--capabilities",
      capabilitiesPath,
      "--targets",
      "chrome 111, edge 111, firefox 111, safari 16.4",
    ]);

    assert.equal(result.status, 0, result.stderr);

    const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
    const capabilities = JSON.parse(await readFile(capabilitiesPath, "utf8"));
    assert.ok(manifest.capabilities.requiredFeatures.some((entry) => entry.id === "AbortController"));
    assert.ok(capabilities.requiredFeatures.some((entry) => entry.id === "AbortController"));
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
});

test("generate can write css report and generated low-power css", async () => {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), "browser-compat-"));
  const manifestPath = path.join(tempDir, "browser-compat.manifest.json");
  const cssReportPath = path.join(tempDir, "css-report.json");
  const cssOutPath = path.join(tempDir, "compat.generated.css");

  try {
    const result = runCli([
      "generate",
      "--project",
      path.join(fixturesDir, "capability-source"),
      "--out",
      manifestPath,
      "--css-report",
      cssReportPath,
      "--css-out",
      cssOutPath,
      "--css-mode",
      "generate",
      "--targets",
      "chrome 111, edge 111, firefox 111, safari 16.4",
    ]);

    assert.equal(result.status, 0, result.stderr);

    const cssReport = JSON.parse(await readFile(cssReportPath, "utf8"));
    const generatedCss = await readFile(cssOutPath, "utf8");
    assert.ok(cssReport.findings.some((finding) => finding.property === "transition"));
    assert.equal(cssReport.findings.some((finding) => finding.source?.startsWith("/")), false);
    assert.match(generatedCss, /\.compat-low-power \.glass:not\(\[data-compat-keep-motion\]\)/);
    assert.equal(generatedCss.includes(".compat-low-power *"), false);
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
});

function runCli(args) {
  return spawnSync(process.execPath, [cliPath, ...args], {
    cwd: rootDir,
    encoding: "utf8",
  });
}
