import { decideCompatStatus, getManifestRuntimeFeatures, validateCompatManifest, } from "@browser-compat/core";
const DEFAULT_DETECTORS = {
    AbortController: ({ global }) => typeof global.AbortController === "function",
    IntersectionObserver: ({ global }) => typeof global.IntersectionObserver === "function",
    ResizeObserver: ({ global }) => typeof global.ResizeObserver === "function",
    ReadableStream: ({ global }) => typeof global.ReadableStream === "function",
    TextDecoder: ({ global }) => typeof global.TextDecoder === "function",
    "Intl.DateTimeFormat": ({ global }) => {
        const intlValue = global.Intl;
        return typeof intlValue?.DateTimeFormat === "function";
    },
    "Intl.ListFormat": ({ global }) => {
        const intlValue = global.Intl;
        return typeof intlValue?.ListFormat === "function";
    },
    "navigator.clipboard": ({ global }) => {
        const navigatorValue = global.navigator;
        return typeof navigatorValue?.clipboard === "object" && navigatorValue.clipboard !== null;
    },
};
export async function initCompatRuntime(options = {}) {
    const globalLike = options.global ?? globalThis;
    const documentLike = options.document ?? globalThis.document;
    const warnings = [];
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
            status: "degraded",
            missingRequired: [],
            missingOptional: [],
            polyfilled: [],
        };
    const state = {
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
async function resolveManifest(options, globalLike, warnings) {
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
        return (await (await globalLike.fetch(options.manifestUrl)).json());
    }
    catch {
        warnings.push("manifestUrl fetch failed");
        return undefined;
    }
}
async function evaluateFeatures(options) {
    const results = [];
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
function detectFeature(feature, options) {
    const detectorKey = feature.detect ?? feature.id;
    const detector = options.detect[detectorKey] ?? DEFAULT_DETECTORS[detectorKey];
    if (!detector) {
        return false;
    }
    try {
        return Boolean(detector({ global: options.global, document: options.document }));
    }
    catch {
        return false;
    }
}
function injectClasses(documentLike, state) {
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
function resolveForcedFlag(key, explicitValue, globalLike) {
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
function queueReport(options, state) {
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
function toClassToken(value) {
    return value
        .trim()
        .replace(/[^a-zA-Z0-9_-]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .toLowerCase();
}
//# sourceMappingURL=index.js.map