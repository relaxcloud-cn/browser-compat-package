import postcss, { type PluginCreator, type Root } from "postcss";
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
declare const plugin: PluginCreator<CompatPostcssOptions>;
export default plugin;
export declare const browserCompatPostcssPlugin: postcss.PluginCreator<CompatPostcssOptions>;
export declare function scanCompatCss(options: CompatPostcssOptions & {
    projectDir: string;
    mode?: CompatCssMode;
}): Promise<CompatCssProjectReport>;
export declare function collectFindings(root: Root, options?: CompatPostcssOptions): CompatCssFinding[];
//# sourceMappingURL=index.d.ts.map