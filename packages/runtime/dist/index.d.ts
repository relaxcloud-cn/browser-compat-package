import { type CompatDecision, type CompatFeature, type CompatManifest, type FeatureResult } from "@browser-compat/core";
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
    fetch?: (input: string) => Promise<{
        json: () => Promise<unknown>;
    }>;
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
export declare function initCompatRuntime(options?: CompatRuntimeOptions): Promise<CompatRuntimeState>;
//# sourceMappingURL=index.d.ts.map