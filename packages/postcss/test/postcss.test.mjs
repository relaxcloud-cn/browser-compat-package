import assert from "node:assert/strict";
import test from "node:test";
import postcss from "postcss";
import path from "node:path";
import plugin, { collectFindings, scanCompatCss } from "../dist/index.js";

test("reports high-cost declarations with source selector and risk", () => {
  const root = postcss.parse(`
    .card { transition: all .2s; box-shadow: 0 8px 24px #0003; }
    .plain { color: red; }
  `);

  const findings = collectFindings(root);

  assert.equal(findings.length, 2);
  assert.deepEqual(
    findings.map((finding) => finding.property),
    ["transition", "box-shadow"],
  );
  assert.equal(findings[0].selector, ".card");
  assert.equal(findings[0].generatedOverride, "none");
});

test("marks denylisted Ant Design selectors as report-only high risk", () => {
  const root = postcss.parse(`
    .ant-modal { animation: fade .2s; }
  `);

  const findings = collectFindings(root);

  assert.equal(findings.length, 1);
  assert.equal(findings[0].risk, "high");
  assert.equal(findings[0].generatedOverride, undefined);
});

test("generate mode appends scoped low-power overrides", async () => {
  const result = await postcss([plugin({ mode: "generate" })]).process(
    `.card { transition: all .2s; }`,
    { from: undefined },
  );

  assert.match(result.css, /\.compat-low-power \.card:not\(\[data-compat-keep-motion\]\)/);
  assert.equal(result.css.includes(".compat-low-power *"), false);
  assert.equal(result.messages[0].type, "browser-compat-report");
  assert.equal(result.messages[0].findings.length, 1);
});

test("scans project css files and returns optional generated css", async () => {
  const report = await scanCompatCss({
    projectDir: path.resolve("fixtures/capability-source"),
    mode: "generate",
  });

  assert.ok(report.scannedFiles.some((file) => file.endsWith("styles.css")));
  assert.equal(report.scannedFiles.some((file) => file.startsWith("/")), false);
  assert.equal(report.findings.some((finding) => finding.source?.startsWith("/")), false);
  assert.ok(report.findings.some((finding) => finding.property === "transition"));
  assert.match(report.generatedCss, /\.compat-low-power \.glass:not\(\[data-compat-keep-motion\]\)/);
  assert.equal(report.generatedCss.includes(".compat-low-power *"), false);
  assert.ok(report.findings.some((finding) => finding.selector === ".ant-modal" && finding.risk === "high"));
});
