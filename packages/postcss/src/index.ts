import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import postcss, { type Declaration, type PluginCreator, type Result, type Root, type Rule } from "postcss";

export type CompatCssMode = "report" | "generate";

export type CompatCssRisk = "low" | "medium" | "high";

export interface CompatCssFinding {
  source?: string;
  selector: string;
  property: string;
  value: string;
  generatedOverride?: string;
  risk: CompatCssRisk;
  reason: string;
}

export interface CompatPostcssOptions {
  mode?: CompatCssMode;
  include?: string[];
  exclude?: string[];
  allowlist?: string[];
  denylist?: string[];
  report?: (findings: CompatCssFinding[]) => void;
}

export interface CompatCssProjectReport {
  mode: CompatCssMode;
  scannedFiles: string[];
  findings: CompatCssFinding[];
  generatedCss?: string;
}

const HIGH_COST_PROPERTIES = new Set([
  "animation",
  "animation-name",
  "transition",
  "transition-property",
  "filter",
  "backdrop-filter",
  "-webkit-backdrop-filter",
  "box-shadow",
  "text-shadow",
  "scroll-behavior",
]);

const DEFAULT_DENYLIST = [
  ".ant-modal",
  ".ant-tooltip",
  ".ant-drawer",
  ".ant-dropdown",
  ".ant-message",
  ".ant-notification",
  ".ant-skeleton",
  ".ant-spin",
  ":focus",
  ":focus-visible",
];

const plugin: PluginCreator<CompatPostcssOptions> = (options = {}) => {
  const mode = options.mode ?? "report";

  return {
    postcssPlugin: "browser-compat-low-power",
    Once(root: Root, helpers: { result: Result }) {
      const findings = collectFindings(root, options);

      helpers.result.messages.push({
        type: "browser-compat-report",
        plugin: "browser-compat-low-power",
        findings,
      });

      options.report?.(findings);

      if (mode === "generate") {
        appendGeneratedOverrides(root, findings);
      }
    },
  };
};

plugin.postcss = true;

export default plugin;

export const browserCompatPostcssPlugin = plugin;

export async function scanCompatCss(options: CompatPostcssOptions & {
  projectDir: string;
  mode?: CompatCssMode;
}): Promise<CompatCssProjectReport> {
  const mode = options.mode ?? "report";
  const files = await collectCssFiles(options.projectDir);
  const findings: CompatCssFinding[] = [];
  const generatedChunks: string[] = [];

  for (const file of files) {
    const css = await readFile(file, "utf8");
    const result = await postcss([
      plugin({
        ...options,
        mode,
        report(nextFindings) {
          findings.push(
            ...nextFindings.map((finding) => ({
              ...finding,
              source: finding.source ? path.relative(options.projectDir, finding.source) : finding.source,
            })),
          );
        },
      }),
    ]).process(css, { from: file });

    if (mode === "generate" && result.css !== css) {
      generatedChunks.push(`/* ${path.relative(options.projectDir, file)} */\n${extractGeneratedCss(css, result.css)}`);
    }
  }

  return {
    mode,
    scannedFiles: files.map((file) => path.relative(options.projectDir, file)),
    findings,
    ...(mode === "generate" ? { generatedCss: generatedChunks.join("\n\n") } : {}),
  };
}

export function collectFindings(root: Root, options: CompatPostcssOptions = {}): CompatCssFinding[] {
  const findings: CompatCssFinding[] = [];
  const denylist = [...DEFAULT_DENYLIST, ...(options.denylist ?? [])];

  root.walkDecls((declaration) => {
    const rule = declaration.parent;
    if (!isRule(rule)) {
      return;
    }

    const property = declaration.prop.toLowerCase();
    if (!HIGH_COST_PROPERTIES.has(property)) {
      return;
    }

    if (!matchesSelectorOptions(rule.selector, options)) {
      return;
    }

    const risk = denylist.some((entry) => rule.selector.includes(entry)) ? "high" : riskForProperty(property);
    const generatedOverride = risk === "high" ? undefined : overrideForDeclaration(declaration);

    findings.push({
      source: declaration.source?.input.file,
      selector: rule.selector,
      property: declaration.prop,
      value: declaration.value,
      generatedOverride,
      risk,
      reason: reasonForProperty(property, risk),
    });
  });

  return findings;
}

function appendGeneratedOverrides(root: Root, findings: CompatCssFinding[]): void {
  const generated = findings.filter((finding) => finding.generatedOverride && finding.risk !== "high");
  if (generated.length === 0) {
    return;
  }

  root.append({
    text: "browser-compat low-power generated overrides",
  });

  for (const finding of generated) {
    root.append({
      selector: `.compat-low-power ${finding.selector}:not([data-compat-keep-motion])`,
      nodes: [
        {
          prop: finding.property,
          value: finding.generatedOverride,
          raws: {
            before: "\n  ",
            between: ": ",
          },
        },
      ],
    } as unknown as Rule);
  }
}

function matchesSelectorOptions(selector: string, options: CompatPostcssOptions): boolean {
  if (options.include && !options.include.some((entry) => selector.includes(entry))) {
    return false;
  }

  if (options.exclude && options.exclude.some((entry) => selector.includes(entry))) {
    return false;
  }

  if (options.allowlist && options.allowlist.some((entry) => selector.includes(entry))) {
    return false;
  }

  return true;
}

function isRule(value: unknown): value is Rule {
  return Boolean(value && typeof value === "object" && "selector" in value);
}

function riskForProperty(property: string): CompatCssRisk {
  if (property.includes("filter") || property.includes("shadow")) {
    return "medium";
  }

  return "low";
}

function overrideForDeclaration(declaration: Declaration): string {
  const property = declaration.prop.toLowerCase();

  if (property.startsWith("animation")) {
    return "none";
  }

  if (property.startsWith("transition")) {
    return "none";
  }

  if (property === "scroll-behavior") {
    return "auto";
  }

  return "none";
}

function reasonForProperty(property: string, risk: CompatCssRisk): string {
  if (risk === "high") {
    return "selector is denylisted; report only";
  }

  if (property.includes("filter")) {
    return "filter effects can be expensive in remote or low-power rendering";
  }

  if (property.includes("shadow")) {
    return "large shadow effects can increase paint cost";
  }

  return "motion can be reduced in low-power mode";
}

async function collectCssFiles(projectDir: string): Promise<string[]> {
  const root = path.resolve(projectDir);
  const files: string[] = [];
  await walkCss(root, files);
  return files;
}

async function walkCss(currentPath: string, files: string[]): Promise<void> {
  const currentStat = await stat(currentPath);

  if (currentStat.isFile()) {
    if (/\.css$/.test(currentPath)) {
      files.push(currentPath);
    }
    return;
  }

  if (!currentStat.isDirectory() || shouldSkipDir(currentPath)) {
    return;
  }

  const entries = await readdir(currentPath);
  for (const entry of entries) {
    await walkCss(path.join(currentPath, entry), files);
  }
}

function shouldSkipDir(value: string): boolean {
  return /(^|\/)(node_modules|dist|build|\.next|\.git)(\/|$)/.test(value);
}

function extractGeneratedCss(originalCss: string, processedCss: string): string {
  if (processedCss.startsWith(originalCss)) {
    return processedCss.slice(originalCss.length).trim();
  }

  return processedCss;
}
