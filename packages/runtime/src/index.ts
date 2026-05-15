import {
  decideCompatStatus,
  getManifestRuntimeFeatures,
  validateCompatManifest,
  type CompatDecision,
  type CompatFeature,
  type CompatManifest,
  type FeatureResult,
} from "@browser-compat/core";

export interface CompatRuntimeOptions {
  manifest?: CompatManifest;
  manifestUrl?: string;
  features?: CompatFeature[];
  document?: DocumentLike;
  global?: GlobalLike;
  forceLowPower?: boolean;
  forceLowMemory?: boolean;
  detect?: Record<string, FeatureDetector>;
  loadPolyfill?: PolyfillLoader;
  onReport?: ReportHandler;
  reportSampleRate?: number;
  reporting?: boolean;
}

export interface CompatRuntimeState {
  ready: boolean;
  manifestLoaded: boolean;
  manifestValid: boolean;
  decision: CompatDecision;
  featureResults: FeatureResult[];
  warnings: string[];
}

export type FeatureDetector = (runtime: DetectionRuntime) => boolean;

export type PolyfillLoader = (feature: CompatFeature) => Promise<boolean> | boolean;

export type ReportHandler = (state: CompatRuntimeState) => void | Promise<void>;

export interface DetectionRuntime {
  global: GlobalLike;
  document?: DocumentLike;
}

export interface GlobalLike {
  fetch?: (input: string) => Promise<{ json: () => Promise<unknown> }>;
  localStorage?: {
    getItem(key: string): string | null;
  };
  URLSearchParams?: typeof URLSearchParams;
  location?: {
    search?: string;
  };
  [key: string]: unknown;
}

export interface DocumentLike {
  documentElement: {
    classList: {
      add(...tokens: string[]): void;
      remove(...tokens: string[]): void;
    };
  };
}

const DEFAULT_DETECTORS: Record<string, FeatureDetector> = {
  AbortController: ({ global }) => typeof global.AbortController === "function",
  IntersectionObserver: ({ global }) => typeof global.IntersectionObserver === "function",
  ResizeObserver: ({ global }) => typeof global.ResizeObserver === "function",
  ReadableStream: ({ global }) => typeof global.ReadableStream === "function",
  TextDecoder: ({ global }) => typeof global.TextDecoder === "function",
  "Intl.DateTimeFormat": ({ global }) => {
    const intlValue = global.Intl as { DateTimeFormat?: unknown } | undefined;
    return typeof intlValue?.DateTimeFormat === "function";
  },
  "Intl.ListFormat": ({ global }) => {
    const intlValue = global.Intl as { ListFormat?: unknown } | undefined;
    return typeof intlValue?.ListFormat === "function";
  },
  "navigator.clipboard": ({ global }) => {
    const navigatorValue = global.navigator as { clipboard?: unknown } | undefined;
    return typeof navigatorValue?.clipboard === "object" && navigatorValue.clipboard !== null;
  },
};

export async function initCompatRuntime(options: CompatRuntimeOptions = {}): Promise<CompatRuntimeState> {
  const globalLike = options.global ?? globalThis;
  const documentLike = options.document ?? globalThis.document;
  const warnings: string[] = [];
  const manifest = await resolveManifest(options, globalLike, warnings);
  const manifestValid = manifest ? validateCompatManifest(manifest).ok : false;

  if (manifest && !manifestValid) {
    warnings.push("manifest schema invalid");
  }

  if (!manifest) {
    warnings.push("manifest missing");
  }

  const features = manifest ? options.features ?? getManifestRuntimeFeatures(manifest) : [];
  const featureResults = manifestValid
    ? await evaluateFeatures({
        features,
        global: globalLike,
        document: documentLike,
        detect: options.detect ?? {},
        loadPolyfill: options.loadPolyfill,
      })
    : [];

  const decision = manifestValid
    ? decideCompatStatus({
        featureResults,
        lowPower: resolveForcedFlag("lowPower", options.forceLowPower, globalLike),
        lowMemory: resolveForcedFlag("lowMemory", options.forceLowMemory, globalLike),
      })
    : {
        status: "degraded" as const,
        missingRequired: [],
        missingOptional: [],
        polyfilled: [],
      };

  const state: CompatRuntimeState = {
    ready: true,
    manifestLoaded: Boolean(manifest),
    manifestValid,
    decision,
    featureResults,
    warnings,
  };

  injectClasses(documentLike, state);
  queueReport(options, state);

  return state;
}

async function resolveManifest(
  options: CompatRuntimeOptions,
  globalLike: GlobalLike,
  warnings: string[],
): Promise<CompatManifest | undefined> {
  if (options.manifest) {
    return options.manifest;
  }

  if (!options.manifestUrl) {
    return undefined;
  }

  if (typeof globalLike.fetch !== "function") {
    warnings.push("manifestUrl provided but fetch is unavailable");
    return undefined;
  }

  try {
    return (await (await globalLike.fetch(options.manifestUrl)).json()) as CompatManifest;
  } catch {
    warnings.push("manifestUrl fetch failed");
    return undefined;
  }
}

async function evaluateFeatures(options: {
  features: CompatFeature[];
  global: GlobalLike;
  document?: DocumentLike;
  detect: Record<string, FeatureDetector>;
  loadPolyfill?: PolyfillLoader;
}): Promise<FeatureResult[]> {
  const results: FeatureResult[] = [];

  for (const feature of options.features) {
    const supportedBeforePolyfill = detectFeature(feature, options);
    let polyfilled = false;

    if (!supportedBeforePolyfill && feature.polyfill && options.loadPolyfill) {
      polyfilled = Boolean(await options.loadPolyfill(feature));
    }

    results.push({
      id: feature.id,
      level: feature.level,
      supported: supportedBeforePolyfill || polyfilled,
      polyfilled,
    });
  }

  return results;
}

function detectFeature(
  feature: CompatFeature,
  options: {
    global: GlobalLike;
    document?: DocumentLike;
    detect: Record<string, FeatureDetector>;
  },
): boolean {
  const detectorKey = feature.detect ?? feature.id;
  const detector = options.detect[detectorKey] ?? DEFAULT_DETECTORS[detectorKey];

  if (!detector) {
    return false;
  }

  try {
    return Boolean(detector({ global: options.global, document: options.document }));
  } catch {
    return false;
  }
}

function injectClasses(documentLike: DocumentLike | undefined, state: CompatRuntimeState): void {
  if (!documentLike) {
    return;
  }

  const classList = documentLike.documentElement.classList;
  classList.add("compat-ready", `compat-${state.decision.status}`);

  if (state.decision.status === "unsupported") {
    classList.add("compat-unsupported");
  }

  if (state.decision.status === "lowPower") {
    classList.add("compat-low-power");
  }

  if (state.decision.status === "lowMemory") {
    classList.add("compat-low-memory");
  }

  for (const id of [...state.decision.missingRequired, ...state.decision.missingOptional]) {
    classList.add(`compat-no-${toClassToken(id)}`);
  }

  for (const id of state.decision.polyfilled) {
    classList.add(`compat-polyfilled-${toClassToken(id)}`);
  }
}

function resolveForcedFlag(
  key: "lowPower" | "lowMemory",
  explicitValue: boolean | undefined,
  globalLike: GlobalLike,
): boolean {
  if (typeof explicitValue === "boolean") {
    return explicitValue;
  }

  const queryKey = key === "lowPower" ? "compatLowPower" : "compatLowMemory";
  const storageKey = key === "lowPower" ? "browserCompat.lowPower" : "browserCompat.lowMemory";

  const search = globalLike.location?.search ?? "";
  if (typeof globalLike.URLSearchParams === "function" && search) {
    const params = new globalLike.URLSearchParams(search);
    if (params.get(queryKey) === "1") {
      return true;
    }
  }

  return globalLike.localStorage?.getItem(storageKey) === "1";
}

function queueReport(options: CompatRuntimeOptions, state: CompatRuntimeState): void {
  if (options.reporting === false || !options.onReport) {
    return;
  }

  const sampleRate = options.reportSampleRate ?? 1;
  if (sampleRate < 1 && Math.random() > sampleRate) {
    return;
  }

  setTimeout(() => {
    Promise.resolve(options.onReport?.(state)).catch(() => undefined);
  }, 0);
}

function toClassToken(value: string): string {
  return value
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
}
