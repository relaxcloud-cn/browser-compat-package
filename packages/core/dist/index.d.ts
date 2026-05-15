export type BrowserslistSourceType = "package-json" | "browserslistrc" | "cli-override";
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
export declare function createCompatManifest(input: ManifestInput): CompatManifest;
export declare function validateCompatManifest(value: unknown): ManifestValidationResult;
export declare function getManifestRuntimeFeatures(manifest: CompatManifest): CompatFeature[];
export declare function compareManifestWithCurrentTargets(manifest: CompatManifest, currentSource: BrowserslistSource, currentTargets: string[], currentNormalizedTargets: string[]): string[];
export declare function decideCompatStatus(options: {
    featureResults: FeatureResult[];
    lowPower?: boolean;
    lowMemory?: boolean;
}): CompatDecision;
//# sourceMappingURL=index.d.ts.map