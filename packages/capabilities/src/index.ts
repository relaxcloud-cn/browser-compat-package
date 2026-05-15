import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import mdnData from "@mdn/browser-compat-data/forLegacyNode";
import { feature as caniuseFeature } from "caniuse-lite";
import cssBackdropFilter from "caniuse-lite/data/features/css-backdrop-filter.js";
import type {
  CompatFeature,
  CompatLevel,
  CompatManifestCapabilities,
  CompatManifestCapabilitySummary,
} from "@browser-compat/core";

export type CapabilityKind = "web-api" | "js-api" | "css" | "performance-signal";

export type CapabilityCategory =
  | "requiredFeatures"
  | "bootCriticalPolyfills"
  | "optionalFeatures"
  | "cssFeatures"
  | "performanceSignals";

export interface CapabilityDefinition {
  id: string;
  kind: CapabilityKind;
  category: CapabilityCategory;
  level: CompatLevel;
  detect?: string;
  polyfill?: string;
  tokens: string[];
  cssProperties?: string[];
  mdnPath?: string[];
  caniuseFeature?: string;
  reason: string;
}

export interface CapabilityOverride {
  id: string;
  category?: CapabilityCategory;
  level?: CompatLevel;
  polyfill?: string;
  reason?: string;
}

export interface CapabilityMappingOptions {
  projectDir?: string;
  files?: string[];
  sourceText?: string;
  targets: string[];
  overrides?: CapabilityOverride[];
}

export interface CapabilityEntry {
  id: string;
  kind: CapabilityKind;
  category: CapabilityCategory;
  level: CompatLevel;
  detect?: string;
  polyfill?: string;
  source: "scan" | "override";
  usedTokens: string[];
  support: BrowserSupportSummary[];
  reason: string;
}

export interface BrowserSupportSummary {
  target: string;
  supported: boolean;
  source: "mdn" | "caniuse" | "unknown";
  note?: string;
}

export interface CapabilityMappingReport {
  targets: string[];
  requiredFeatures: CapabilityEntry[];
  bootCriticalPolyfills: CapabilityEntry[];
  optionalFeatures: CapabilityEntry[];
  cssFeatures: CapabilityEntry[];
  performanceSignals: CapabilityEntry[];
  scannedFiles: string[];
  unmatchedTokens: string[];
}

export const CAPABILITY_REGISTRY: CapabilityDefinition[] = [
  {
    id: "AbortController",
    kind: "web-api",
    category: "requiredFeatures",
    level: "required",
    detect: "AbortController",
    tokens: ["AbortController"],
    mdnPath: ["api", "AbortController"],
    reason: "request cancellation is used by modern data flows",
  },
  {
    id: "ReadableStream",
    kind: "web-api",
    category: "optionalFeatures",
    level: "optional",
    detect: "ReadableStream",
    tokens: ["ReadableStream", "getReader()"],
    mdnPath: ["api", "ReadableStream"],
    reason: "streaming responses should have a non-streaming fallback",
  },
  {
    id: "TextDecoder",
    kind: "web-api",
    category: "optionalFeatures",
    level: "optional",
    detect: "TextDecoder",
    tokens: ["TextDecoder"],
    mdnPath: ["api", "TextDecoder"],
    reason: "stream decoding can be replaced by full response parsing",
  },
  {
    id: "ResizeObserver",
    kind: "web-api",
    category: "optionalFeatures",
    level: "optional",
    detect: "ResizeObserver",
    tokens: ["ResizeObserver"],
    mdnPath: ["api", "ResizeObserver"],
    reason: "layout observation can degrade to resize events or static layout",
  },
  {
    id: "IntersectionObserver",
    kind: "web-api",
    category: "optionalFeatures",
    level: "optional",
    detect: "IntersectionObserver",
    tokens: ["IntersectionObserver"],
    mdnPath: ["api", "IntersectionObserver"],
    reason: "visibility observation can degrade to eager rendering",
  },
  {
    id: "navigator.clipboard",
    kind: "web-api",
    category: "optionalFeatures",
    level: "optional",
    detect: "navigator.clipboard",
    tokens: ["navigator.clipboard", "clipboard.writeText", "clipboard.readText"],
    mdnPath: ["api", "Clipboard"],
    reason: "clipboard may be blocked by browser or enterprise security policy",
  },
  {
    id: "Intl.ListFormat",
    kind: "js-api",
    category: "optionalFeatures",
    level: "optional",
    detect: "Intl.ListFormat",
    tokens: ["Intl.ListFormat"],
    mdnPath: ["javascript", "builtins", "Intl", "ListFormat"],
    reason: "localized list formatting can fall back to simple joins",
  },
  {
    id: "Intl.DateTimeFormat",
    kind: "js-api",
    category: "requiredFeatures",
    level: "required",
    detect: "Intl.DateTimeFormat",
    tokens: ["Intl.DateTimeFormat"],
    mdnPath: ["javascript", "builtins", "Intl", "DateTimeFormat"],
    reason: "date formatting is a core application capability",
  },
  {
    id: "css.backdrop-filter",
    kind: "css",
    category: "cssFeatures",
    level: "optional",
    tokens: ["backdrop-filter", "-webkit-backdrop-filter"],
    cssProperties: ["backdrop-filter", "-webkit-backdrop-filter"],
    caniuseFeature: "css-backdrop-filter",
    reason: "backdrop filtering can be removed in compatibility or low-power mode",
  },
  {
    id: "css.motion",
    kind: "performance-signal",
    category: "performanceSignals",
    level: "optional",
    tokens: ["animation", "transition"],
    cssProperties: ["animation", "transition"],
    reason: "motion-heavy UI is a low-power degradation signal",
  },
  {
    id: "css.paint-effects",
    kind: "performance-signal",
    category: "performanceSignals",
    level: "optional",
    tokens: ["box-shadow", "filter"],
    cssProperties: ["box-shadow", "filter"],
    reason: "paint-heavy effects are a low-power degradation signal",
  },
];

export async function mapCapabilities(options: CapabilityMappingOptions): Promise<CapabilityMappingReport> {
  const scanInput = await readScanInput(options);
  const matches = findCapabilityMatches(scanInput.text, CAPABILITY_REGISTRY);
  const entries = applyOverrides(matches, options.overrides ?? [], options.targets);
  const unmatchedTokens = collectUnmatchedTokens(scanInput.text, CAPABILITY_REGISTRY);

  return {
    targets: [...options.targets],
    requiredFeatures: entries.filter((entry) => entry.category === "requiredFeatures"),
    bootCriticalPolyfills: entries.filter((entry) => entry.category === "bootCriticalPolyfills"),
    optionalFeatures: entries.filter((entry) => entry.category === "optionalFeatures"),
    cssFeatures: entries.filter((entry) => entry.category === "cssFeatures"),
    performanceSignals: entries.filter((entry) => entry.category === "performanceSignals"),
    scannedFiles: scanInput.files,
    unmatchedTokens,
  };
}

export function toCompatFeatures(report: CapabilityMappingReport): CompatFeature[] {
  return [
    ...report.requiredFeatures,
    ...report.bootCriticalPolyfills,
    ...report.optionalFeatures,
  ].map((entry) => ({
    id: entry.id,
    level: entry.level,
    ...(entry.detect ? { detect: entry.detect } : {}),
    ...(entry.polyfill ? { polyfill: entry.polyfill } : {}),
  }));
}

export function toManifestCapabilities(report: CapabilityMappingReport): CompatManifestCapabilities {
  return {
    requiredFeatures: entriesToFeatures(report.requiredFeatures),
    bootCriticalPolyfills: entriesToFeatures(report.bootCriticalPolyfills),
    optionalFeatures: entriesToFeatures(report.optionalFeatures),
    cssFeatures: entriesToSummaries(report.cssFeatures),
    performanceSignals: entriesToSummaries(report.performanceSignals),
  };
}

function entriesToFeatures(entries: CapabilityEntry[]): CompatFeature[] {
  return entries.map((entry) => ({
    id: entry.id,
    level: entry.level,
    ...(entry.detect ? { detect: entry.detect } : {}),
    ...(entry.polyfill ? { polyfill: entry.polyfill } : {}),
  }));
}

function entriesToSummaries(entries: CapabilityEntry[]): CompatManifestCapabilitySummary[] {
  return entries.map((entry) => ({
    id: entry.id,
    level: entry.level,
    reason: entry.reason,
  }));
}

function findCapabilityMatches(
  sourceText: string,
  definitions: CapabilityDefinition[],
): Map<string, { definition: CapabilityDefinition; usedTokens: string[] }> {
  const matches = new Map<string, { definition: CapabilityDefinition; usedTokens: string[] }>();

  for (const definition of definitions) {
    const usedTokens = definition.tokens.filter((token) => sourceText.includes(token));
    if (usedTokens.length > 0) {
      matches.set(definition.id, { definition, usedTokens });
    }
  }

  return matches;
}

function applyOverrides(
  matches: Map<string, { definition: CapabilityDefinition; usedTokens: string[] }>,
  overrides: CapabilityOverride[],
  targets: string[],
): CapabilityEntry[] {
  const entries = [...matches.values()].map(({ definition, usedTokens }) =>
    createEntry(definition, usedTokens, targets, "scan"),
  );

  for (const override of overrides) {
    const existing = entries.find((entry) => entry.id === override.id);
    if (existing) {
      applyOverride(existing, override);
      continue;
    }

    const definition = CAPABILITY_REGISTRY.find((item) => item.id === override.id);
    if (!definition) {
      continue;
    }

    const entry = createEntry(definition, [], targets, "override");
    applyOverride(entry, override);
    entries.push(entry);
  }

  return entries.sort((left, right) => left.id.localeCompare(right.id));
}

function applyOverride(entry: CapabilityEntry, override: CapabilityOverride): void {
  if (override.category) {
    entry.category = override.category;
  }
  if (override.level) {
    entry.level = override.level;
  }
  if (override.polyfill !== undefined) {
    entry.polyfill = override.polyfill;
  }
  if (override.reason) {
    entry.reason = override.reason;
  }
}

function createEntry(
  definition: CapabilityDefinition,
  usedTokens: string[],
  targets: string[],
  source: "scan" | "override",
): CapabilityEntry {
  return {
    id: definition.id,
    kind: definition.kind,
    category: definition.category,
    level: definition.level,
    detect: definition.detect,
    polyfill: definition.polyfill,
    source,
    usedTokens,
    support: summarizeSupport(definition, targets),
    reason: definition.reason,
  };
}

function summarizeSupport(definition: CapabilityDefinition, targets: string[]): BrowserSupportSummary[] {
  return targets.map((target) => {
    if (definition.mdnPath) {
      return summarizeMdnSupport(definition, target);
    }

    if (definition.caniuseFeature) {
      return summarizeCaniuseSupport(definition, target);
    }

    return {
      target,
      supported: false,
      source: "unknown",
      note: "no support database mapping is registered",
    };
  });
}

function summarizeMdnSupport(definition: CapabilityDefinition, target: string): BrowserSupportSummary {
  const compat = readMdnCompat(definition.mdnPath ?? []);
  if (!compat) {
    return {
      target,
      supported: false,
      source: "unknown",
      note: "mdn compat data not found",
    };
  }

  const browser = toMdnBrowser(target);
  const version = parseTargetVersion(target);
  const support = browser ? compat.support?.[browser] : undefined;

  if (!support || version === undefined) {
    return {
      target,
      supported: false,
      source: "unknown",
      note: "target browser is not mapped to mdn compat data",
    };
  }

  const added = firstVersionAdded(support);
  if (added === true) {
    return { target, supported: true, source: "mdn" };
  }

  if (typeof added === "string") {
    return {
      target,
      supported: compareVersions(version, added) >= 0,
      source: "mdn",
      note: `version_added=${added}`,
    };
  }

  return {
    target,
    supported: false,
    source: "mdn",
    note: "version_added is false or unknown",
  };
}

function summarizeCaniuseSupport(definition: CapabilityDefinition, target: string): BrowserSupportSummary {
  const browser = toCaniuseBrowser(target);
  const version = parseTargetVersion(target);
  if (!browser || version === undefined || definition.caniuseFeature !== "css-backdrop-filter") {
    return {
      target,
      supported: false,
      source: "unknown",
      note: "target browser is not mapped to caniuse data",
    };
  }

  const data = caniuseFeature(cssBackdropFilter);
  const stats = data.stats[browser];
  const support = stats?.[String(version)];

  return {
    target,
    supported: typeof support === "string" && support.includes("y"),
    source: "caniuse",
    note: support ? `support=${support}` : "version not present in caniuse stats",
  };
}

function readMdnCompat(pathParts: string[]): { support?: Record<string, unknown> } | undefined {
  let current: unknown = mdnData;
  for (const part of pathParts) {
    if (!isRecord(current)) {
      return undefined;
    }
    current = current[part];
  }

  if (!isRecord(current) || !isRecord(current.__compat)) {
    return undefined;
  }

  return current.__compat as { support?: Record<string, unknown> };
}

function firstVersionAdded(support: unknown): string | boolean | undefined {
  const item = Array.isArray(support) ? support[0] : support;
  if (!isRecord(item)) {
    return undefined;
  }

  return item.version_added as string | boolean | undefined;
}

function toMdnBrowser(target: string): string | undefined {
  const browser = target.split(/\s+/)[0];
  const map: Record<string, string> = {
    chrome: "chrome",
    edge: "edge",
    firefox: "firefox",
    safari: "safari",
    ios_saf: "safari_ios",
  };
  return map[browser];
}

function toCaniuseBrowser(target: string): string | undefined {
  const browser = target.split(/\s+/)[0];
  const map: Record<string, string> = {
    chrome: "chrome",
    edge: "edge",
    firefox: "firefox",
    safari: "safari",
    ios_saf: "ios_saf",
  };
  return map[browser];
}

function parseTargetVersion(target: string): string | undefined {
  return target.split(/\s+/)[1]?.split("-")[0];
}

function compareVersions(actual: string, required: string): number {
  const actualParts = actual.split(".").map(Number);
  const requiredParts = required.split(".").map(Number);
  const length = Math.max(actualParts.length, requiredParts.length);

  for (let index = 0; index < length; index += 1) {
    const left = actualParts[index] ?? 0;
    const right = requiredParts[index] ?? 0;
    if (left !== right) {
      return left - right;
    }
  }

  return 0;
}

async function readScanInput(options: CapabilityMappingOptions): Promise<{ text: string; files: string[] }> {
  if (typeof options.sourceText === "string") {
    return { text: options.sourceText, files: [] };
  }

  if (options.files && options.files.length > 0) {
    const texts = await Promise.all(options.files.map((file) => readFile(file, "utf8")));
    return { text: texts.join("\n"), files: options.files.map((file) => path.normalize(file)) };
  }

  if (!options.projectDir) {
    return { text: "", files: [] };
  }

  const files = await collectSourceFiles(options.projectDir);
  const texts = await Promise.all(files.map((file) => readFile(file, "utf8")));
  return {
    text: texts.join("\n"),
    files: files.map((file) => path.relative(path.resolve(options.projectDir as string), file)),
  };
}

async function collectSourceFiles(projectDir: string): Promise<string[]> {
  const root = path.resolve(projectDir);
  const files: string[] = [];
  await walk(root, files);
  return files;
}

async function walk(currentPath: string, files: string[]): Promise<void> {
  const currentStat = await stat(currentPath);
  if (currentStat.isFile()) {
    if (/\.(css|js|jsx|mjs|cjs|ts|tsx)$/.test(currentPath)) {
      files.push(currentPath);
    }
    return;
  }

  if (!currentStat.isDirectory() || shouldSkipDir(currentPath)) {
    return;
  }

  const entries = await readdir(currentPath);
  for (const entry of entries) {
    await walk(path.join(currentPath, entry), files);
  }
}

function shouldSkipDir(value: string): boolean {
  return /(^|\/)(node_modules|dist|build|\.next|\.git)(\/|$)/.test(value);
}

function collectUnmatchedTokens(sourceText: string, definitions: CapabilityDefinition[]): string[] {
  const knownTokens = new Set(definitions.flatMap((definition) => definition.tokens));
  const candidates = [
    "getReader",
    "clipboard",
    "backdropFilter",
    "WebGLRenderingContext",
    "Worker",
    "SharedWorker",
  ];

  return candidates.filter((token) => sourceText.includes(token) && !knownTokens.has(token));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
