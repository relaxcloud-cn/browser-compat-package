import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { CompatStatus } from "@browser-compat/core";
import {
  initCompatRuntime,
  type CompatRuntimeOptions,
  type CompatRuntimeState,
} from "@browser-compat/runtime";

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

const CompatContext = createContext<CompatRuntimeState | null>(null);

export function CompatProvider({
  children,
  initialState,
  ...runtimeOptions
}: CompatProviderProps): React.JSX.Element {
  const [state, setState] = useState<CompatRuntimeState | null>(initialState ?? null);

  useEffect(() => {
    let active = true;
    initCompatRuntime(runtimeOptions).then((nextState) => {
      if (active) {
        setState(nextState);
      }
    });

    return () => {
      active = false;
    };
  }, [
    runtimeOptions.manifest,
    runtimeOptions.manifestUrl,
    runtimeOptions.features,
    runtimeOptions.forceLowPower,
    runtimeOptions.forceLowMemory,
  ]);

  return <CompatContext.Provider value={state}>{children}</CompatContext.Provider>;
}

export function useCompat(): CompatRuntimeState | null {
  return useContext(CompatContext);
}

export function CompatBanner({
  state: explicitState,
  messages,
  render,
  className,
  hiddenStatuses = ["ok"],
}: CompatBannerProps): React.JSX.Element | null {
  const contextState = useCompat();
  const state = explicitState ?? contextState;
  const messageMap = useMemo(() => ({ ...defaultMessages, ...messages }), [messages]);

  if (!state || hiddenStatuses.includes(state.decision.status)) {
    return null;
  }

  if (render) {
    return <>{render(state)}</>;
  }

  return (
    <div className={className ?? "browser-compat-banner"} role="status">
      {messageMap[state.decision.status]}
    </div>
  );
}

const defaultMessages: Record<CompatStatus, ReactNode> = {
  ok: null,
  degraded: "Your browser is running in compatibility mode.",
  lowPower: "Low power mode is enabled for this browser.",
  lowMemory: "Low memory mode is enabled for this browser.",
  unsupported: "This browser is missing required capabilities.",
};
