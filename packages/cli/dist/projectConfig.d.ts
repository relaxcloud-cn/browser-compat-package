import type { BrowserslistSource } from "@browser-compat/core";
export interface ResolvedBrowserslist {
    source: BrowserslistSource;
    targets: string[];
    normalizedTargets: string[];
    browserslistVersion?: string;
}
export declare class BrowserslistConfigError extends Error {
    constructor(message: string);
}
export declare function resolveBrowserslistConfig(options: {
    projectDir: string;
    targetsOverride?: string;
    strictBrowserslist?: boolean;
}): Promise<ResolvedBrowserslist>;
export declare function hashStable(value: unknown): string;
//# sourceMappingURL=projectConfig.d.ts.map