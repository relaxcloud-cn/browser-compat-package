import React, { type ReactNode } from "react";
import type { CompatStatus } from "@browser-compat/core";
import { type CompatRuntimeOptions, type CompatRuntimeState } from "@browser-compat/runtime";
export interface CompatProviderProps extends CompatRuntimeOptions {
    children: ReactNode;
    initialState?: CompatRuntimeState;
}
export interface CompatBannerProps {
    state?: CompatRuntimeState;
    messages?: Partial<Record<CompatStatus, ReactNode>>;
    render?: (state: CompatRuntimeState) => ReactNode;
    className?: string;
    hiddenStatuses?: CompatStatus[];
}
export declare function CompatProvider({ children, initialState, ...runtimeOptions }: CompatProviderProps): React.JSX.Element;
export declare function useCompat(): CompatRuntimeState | null;
export declare function CompatBanner({ state: explicitState, messages, render, className, hiddenStatuses, }: CompatBannerProps): React.JSX.Element | null;
//# sourceMappingURL=index.d.ts.map