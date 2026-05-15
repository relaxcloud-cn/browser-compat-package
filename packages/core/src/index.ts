export type BrowserslistSourceType =
  | "package-json"
  | "browserslistrc"
  | "cli-override";

export interface BrowserslistSource {
  type: BrowserslistSourceType;
  path?: string;
  raw: unknown;
  hash: string;
}

export interface CompatManifestV1 {
  schemaVersion: 1;
  generatedAt: string;
  source: BrowserslistSource;
  targets: string[];
  normalizedTargets: string[];
  capabilities?: CompatManifestCapabilities;
  toolchain: {
    packageName: "browser-compat";
    packageVersion: string;
    browserslistVersion?: string;
  };
  runtimePerformance: {
    initBudgetMs: number;
    deferredSampling: true;
  };
  performancePolicy: {
    lowPowerMode: "opt-in";
    lowMemoryMode: "project-config-required";
  };
  overrides: unknown[];
}

export type CompatManifest = CompatManifestV1;

export type CompatLevel = "required" | "optional";

export type CompatStatus = "ok" | "degraded" | "lowPower" | "lowMemory" | "unsupported";

export interface CompatFeature {
  id: string;
  level: CompatLevel;
  detect?: string;
  polyfill?: string;
}

export interface FeatureResult {
  id: string;
  level: CompatLevel;
  supported: boolean;
  polyfilled: boolean;
}

export interface CompatDecision {
  status: CompatStatus;
  missingRequired: string[];
  missingOptional: string[];
  polyfilled: string[];
}

export interface CompatManifestCapabilities {
  requiredFeatures: CompatFeature[];
  bootCriticalPolyfills: CompatFeature[];
  optionalFeatures: CompatFeature[];
  cssFeatures: CompatManifestCapabilitySummary[];
  performanceSignals: CompatManifestCapabilitySummary[];
}

export interface CompatManifestCapabilitySummary {
  id: string;
  level: CompatLevel;
  reason?: string;
}

export interface ManifestValidationResult {
  ok: boolean;
  errors: string[];
}

export interface ManifestInput {
  source: BrowserslistSource;
  targets: string[];
  normalizedTargets: string[];
  packageVersion: string;
  browserslistVersion?: string;
  generatedAt?: string;
  capabilities?: CompatManifestCapabilities;
}

export function createCompatManifest(input: ManifestInput): CompatManifest {
  return {
    schemaVersion: 1,
    generatedAt: input.generatedAt ?? new Date().toISOString(),
    source: input.source,
    targets: [...input.targets],
    normalizedTargets: [...input.normalizedTargets],
    ...(input.capabilities ? { capabilities: input.capabilities } : {}),
    toolchain: {
      packageName: "browser-compat",
      packageVersion: input.packageVersion,
      ...(input.browserslistVersion
        ? { browserslistVersion: input.browserslistVersion }
        : {}),
    },
    runtimePerformance: {
      initBudgetMs: 5,
      deferredSampling: true,
    },
    performancePolicy: {
      lowPowerMode: "opt-in",
      lowMemoryMode: "project-config-required",
    },
    overrides: [],
  };
}

export function validateCompatManifest(value: unknown): ManifestValidationResult {
  const errors: string[] = [];

  if (!isRecord(value)) {
    return { ok: false, errors: ["manifest must be an object"] };
  }

  if (value.schemaVersion !== 1) {
    errors.push("schemaVersion must be 1");
  }

  if (typeof value.generatedAt !== "string" || Number.isNaN(Date.parse(value.generatedAt))) {
    errors.push("generatedAt must be an ISO date string");
  }

  validateSource(value.source, errors);
  validateStringArray(value.targets, "targets", errors);
  validateStringArray(value.normalizedTargets, "normalizedTargets", errors);
  if ("capabilities" in value && value.capabilities !== undefined) {
    validateCapabilities(value.capabilities, errors);
  }
  validateToolchain(value.toolchain, errors);
  validateRuntimePerformance(value.runtimePerformance, errors);
  validatePerformancePolicy(value.performancePolicy, errors);

  if (!Array.isArray(value.overrides)) {
    errors.push("overrides must be an array");
  }

  return { ok: errors.length === 0, errors };
}

export function getManifestRuntimeFeatures(manifest: CompatManifest): CompatFeature[] {
  if (!manifest.capabilities) {
    return [];
  }

  return [
    ...manifest.capabilities.requiredFeatures,
    ...manifest.capabilities.bootCriticalPolyfills,
    ...manifest.capabilities.optionalFeatures,
  ];
}

export function compareManifestWithCurrentTargets(
  manifest: CompatManifest,
  currentSource: BrowserslistSource,
  currentTargets: string[],
  currentNormalizedTargets: string[],
): string[] {
  const errors: string[] = [];

  if (manifest.source.type !== currentSource.type) {
    errors.push(`source.type changed: manifest=${manifest.source.type} current=${currentSource.type}`);
  }

  if (manifest.source.hash !== currentSource.hash) {
    errors.push("browserslist source hash changed");
  }

  if (!arraysEqual(manifest.targets, currentTargets)) {
    errors.push(
      `targets changed: manifest=${JSON.stringify(manifest.targets)} current=${JSON.stringify(currentTargets)}`,
    );
  }

  if (!arraysEqual(manifest.normalizedTargets, currentNormalizedTargets)) {
    errors.push(
      `normalizedTargets changed: manifest=${JSON.stringify(
        manifest.normalizedTargets,
      )} current=${JSON.stringify(currentNormalizedTargets)}`,
    );
  }

  return errors;
}

export function decideCompatStatus(options: {
  featureResults: FeatureResult[];
  lowPower?: boolean;
  lowMemory?: boolean;
}): CompatDecision {
  const missingRequired = options.featureResults
    .filter((result) => result.level === "required" && !result.supported && !result.polyfilled)
    .map((result) => result.id);
  const missingOptional = options.featureResults
    .filter((result) => result.level === "optional" && !result.supported && !result.polyfilled)
    .map((result) => result.id);
  const polyfilled = options.featureResults
    .filter((result) => result.polyfilled)
    .map((result) => result.id);

  if (missingRequired.length > 0) {
    return {
      status: "unsupported",
      missingRequired,
      missingOptional,
      polyfilled,
    };
  }

  if (options.lowMemory) {
    return {
      status: "lowMemory",
      missingRequired,
      missingOptional,
      polyfilled,
    };
  }

  if (options.lowPower) {
    return {
      status: "lowPower",
      missingRequired,
      missingOptional,
      polyfilled,
    };
  }

  if (missingOptional.length > 0 || polyfilled.length > 0) {
    return {
      status: "degraded",
      missingRequired,
      missingOptional,
      polyfilled,
    };
  }

  return {
    status: "ok",
    missingRequired,
    missingOptional,
    polyfilled,
  };
}

function validateSource(value: unknown, errors: string[]): void {
  if (!isRecord(value)) {
    errors.push("source must be an object");
    return;
  }

  if (!["package-json", "browserslistrc", "cli-override"].includes(String(value.type))) {
    errors.push("source.type must be package-json, browserslistrc, or cli-override");
  }

  if ("path" in value && typeof value.path !== "string") {
    errors.push("source.path must be a string when present");
  }

  if (!("raw" in value)) {
    errors.push("source.raw is required");
  }

  if (typeof value.hash !== "string" || value.hash.length === 0) {
    errors.push("source.hash must be a non-empty string");
  }
}

function validateCapabilities(value: unknown, errors: string[]): void {
  if (!isRecord(value)) {
    errors.push("capabilities must be an object when present");
    return;
  }

  validateFeatureArray(value.requiredFeatures, "capabilities.requiredFeatures", errors);
  validateFeatureArray(value.bootCriticalPolyfills, "capabilities.bootCriticalPolyfills", errors);
  validateFeatureArray(value.optionalFeatures, "capabilities.optionalFeatures", errors);
  validateCapabilitySummaryArray(value.cssFeatures, "capabilities.cssFeatures", errors);
  validateCapabilitySummaryArray(value.performanceSignals, "capabilities.performanceSignals", errors);
}

function validateFeatureArray(value: unknown, name: string, errors: string[]): void {
  if (!Array.isArray(value)) {
    errors.push(`${name} must be an array`);
    return;
  }

  for (const item of value) {
    if (!isRecord(item)) {
      errors.push(`${name} items must be objects`);
      continue;
    }

    validateCapabilityIdAndLevel(item, `${name} item`, errors);

    if ("detect" in item && typeof item.detect !== "string") {
      errors.push(`${name} item detect must be a string when present`);
    }

    if ("polyfill" in item && typeof item.polyfill !== "string") {
      errors.push(`${name} item polyfill must be a string when present`);
    }
  }
}

function validateCapabilitySummaryArray(value: unknown, name: string, errors: string[]): void {
  if (!Array.isArray(value)) {
    errors.push(`${name} must be an array`);
    return;
  }

  for (const item of value) {
    if (!isRecord(item)) {
      errors.push(`${name} items must be objects`);
      continue;
    }

    validateCapabilityIdAndLevel(item, `${name} item`, errors);

    if ("reason" in item && typeof item.reason !== "string") {
      errors.push(`${name} item reason must be a string when present`);
    }
  }
}

function validateCapabilityIdAndLevel(
  item: Record<string, unknown>,
  name: string,
  errors: string[],
): void {
  if (typeof item.id !== "string" || item.id.length === 0) {
    errors.push(`${name} id must be a non-empty string`);
  }

  if (item.level !== "required" && item.level !== "optional") {
    errors.push(`${name} level must be required or optional`);
  }
}

function validateToolchain(value: unknown, errors: string[]): void {
  if (!isRecord(value)) {
    errors.push("toolchain must be an object");
    return;
  }

  if (value.packageName !== "browser-compat") {
    errors.push("toolchain.packageName must be browser-compat");
  }

  if (typeof value.packageVersion !== "string" || value.packageVersion.length === 0) {
    errors.push("toolchain.packageVersion must be a non-empty string");
  }

  if ("browserslistVersion" in value && typeof value.browserslistVersion !== "string") {
    errors.push("toolchain.browserslistVersion must be a string when present");
  }
}

function validateRuntimePerformance(value: unknown, errors: string[]): void {
  if (!isRecord(value)) {
    errors.push("runtimePerformance must be an object");
    return;
  }

  if (typeof value.initBudgetMs !== "number" || value.initBudgetMs < 0) {
    errors.push("runtimePerformance.initBudgetMs must be a non-negative number");
  }

  if (value.deferredSampling !== true) {
    errors.push("runtimePerformance.deferredSampling must be true");
  }
}

function validatePerformancePolicy(value: unknown, errors: string[]): void {
  if (!isRecord(value)) {
    errors.push("performancePolicy must be an object");
    return;
  }

  if (value.lowPowerMode !== "opt-in") {
    errors.push("performancePolicy.lowPowerMode must be opt-in");
  }

  if (value.lowMemoryMode !== "project-config-required") {
    errors.push("performancePolicy.lowMemoryMode must be project-config-required");
  }
}

function validateStringArray(value: unknown, name: string, errors: string[]): void {
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    errors.push(`${name} must be an array of strings`);
  }
}

function arraysEqual(left: string[], right: string[]): boolean {
  return left.length === right.length && left.every((value, index) => value === right[index]);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
