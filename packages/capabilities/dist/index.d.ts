import type { CompatFeature, CompatLevel, CompatManifestCapabilities } from "@browser-compat/core";
export type CapabilityKind = "web-api" | "js-api" | "css" | "performance-signal";
export type CapabilityCategory = "requiredFeatures" | "bootCriticalPolyfills" | "optionalFeatures" | "cssFeatures" | "performanceSignals";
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
export declare const CAPABILITY_REGISTRY: CapabilityDefinition[];
export declare function mapCapabilities(options: CapabilityMappingOptions): Promise<CapabilityMappingReport>;
export declare function toCompatFeatures(report: CapabilityMappingReport): CompatFeature[];
export declare function toManifestCapabilities(report: CapabilityMappingReport): CompatManifestCapabilities;
//# sourceMappingURL=index.d.ts.map