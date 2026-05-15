import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import browserslist from "browserslist";
import type { BrowserslistSource } from "@browser-compat/core";

export interface ResolvedBrowserslist {
  source: BrowserslistSource;
  targets: string[];
  normalizedTargets: string[];
  browserslistVersion?: string;
}

export class BrowserslistConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BrowserslistConfigError";
  }
}

export async function resolveBrowserslistConfig(options: {
  projectDir: string;
  targetsOverride?: string;
  strictBrowserslist?: boolean;
}): Promise<ResolvedBrowserslist> {
  const projectDir = path.resolve(options.projectDir);

  if (options.targetsOverride) {
    const targets = parseTargetsOverride(options.targetsOverride);
    return {
      source: {
        type: "cli-override",
        raw: options.targetsOverride,
        hash: hashStable(options.targetsOverride),
      },
      targets,
      normalizedTargets: normalizeTargets(targets, projectDir),
      browserslistVersion: browserslistVersion(),
    };
  }

  const packageJson = await readPackageBrowserslist(projectDir);
  if (packageJson) {
    return packageJson;
  }

  const browserslistrc = await readBrowserslistrc(projectDir);
  if (browserslistrc) {
    return browserslistrc;
  }

  const message = options.strictBrowserslist
    ? "No explicit browserslist found. Add package.json#browserslist or .browserslistrc."
    : "No explicit browserslist found. Refusing to use package defaults.";
  throw new BrowserslistConfigError(message);
}

export function hashStable(value: unknown): string {
  return createHash("sha256").update(stableStringify(value)).digest("hex");
}

function parseTargetsOverride(value: string): string[] {
  const targets = value
    .split(/[\n,]/)
    .map((item) => item.trim())
    .filter(Boolean);

  if (targets.length === 0) {
    throw new BrowserslistConfigError("--targets must contain at least one browserslist query");
  }

  return targets;
}

async function readPackageBrowserslist(projectDir: string): Promise<ResolvedBrowserslist | null> {
  const packageJsonPath = path.join(projectDir, "package.json");
  let packageJsonText: string;

  try {
    packageJsonText = await readFile(packageJsonPath, "utf8");
  } catch {
    return null;
  }

  let packageJson: unknown;
  try {
    packageJson = JSON.parse(packageJsonText);
  } catch (error) {
    throw new BrowserslistConfigError(
      `Failed to parse ${packageJsonPath}: ${error instanceof Error ? error.message : String(error)}`,
    );
  }

  if (!isRecord(packageJson) || !("browserslist" in packageJson)) {
    return null;
  }

  const raw = packageJson.browserslist;
  const targets = extractPackageBrowserslistTargets(raw);

  return {
    source: {
      type: "package-json",
      path: path.relative(projectDir, packageJsonPath),
      raw,
      hash: hashStable(raw),
    },
    targets,
    normalizedTargets: normalizeTargets(targets, projectDir),
    browserslistVersion: browserslistVersion(),
  };
}

async function readBrowserslistrc(projectDir: string): Promise<ResolvedBrowserslist | null> {
  const browserslistrcPath = path.join(projectDir, ".browserslistrc");
  let text: string;

  try {
    text = await readFile(browserslistrcPath, "utf8");
  } catch {
    return null;
  }

  const targets = parseBrowserslistrc(text);
  if (targets.length === 0) {
    throw new BrowserslistConfigError(`${browserslistrcPath} does not contain any browserslist query`);
  }

  return {
    source: {
      type: "browserslistrc",
      path: path.relative(projectDir, browserslistrcPath),
      raw: text,
      hash: hashStable(text),
    },
    targets,
    normalizedTargets: normalizeTargets(targets, projectDir),
    browserslistVersion: browserslistVersion(),
  };
}

function extractPackageBrowserslistTargets(raw: unknown): string[] {
  if (Array.isArray(raw) && raw.every((item) => typeof item === "string")) {
    return raw;
  }

  if (typeof raw === "string") {
    return parseBrowserslistrc(raw);
  }

  if (isRecord(raw)) {
    const production = raw.production;
    if (Array.isArray(production) && production.every((item) => typeof item === "string")) {
      return production;
    }

    const defaults = raw.defaults;
    if (Array.isArray(defaults) && defaults.every((item) => typeof item === "string")) {
      return defaults;
    }
  }

  throw new BrowserslistConfigError(
    "package.json#browserslist must be a string array, a string, or an object with production/defaults string array",
  );
}

function parseBrowserslistrc(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/#.*/, "").trim())
    .filter((line) => line.length > 0 && !line.startsWith("["));
}

function normalizeTargets(targets: string[], projectDir: string): string[] {
  try {
    return browserslist(targets, { path: projectDir }).sort();
  } catch (error) {
    throw new BrowserslistConfigError(
      `Invalid browserslist query: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

function browserslistVersion(): string | undefined {
  return undefined;
}

function stableStringify(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(stableStringify).join(",")}]`;
  }

  if (isRecord(value)) {
    return `{${Object.keys(value)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`)
      .join(",")}}`;
  }

  return JSON.stringify(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
