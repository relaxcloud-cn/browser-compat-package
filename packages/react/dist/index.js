import { jsx as _jsx, Fragment as _Fragment } from "react/jsx-runtime";
import { createContext, useContext, useEffect, useMemo, useState, } from "react";
import { initCompatRuntime, } from "@browser-compat/runtime";
const CompatContext = createContext(null);
export function CompatProvider({ children, initialState, ...runtimeOptions }) {
    const [state, setState] = useState(initialState ?? null);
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
    return _jsx(CompatContext.Provider, { value: state, children: children });
}
export function useCompat() {
    return useContext(CompatContext);
}
export function CompatBanner({ state: explicitState, messages, render, className, hiddenStatuses = ["ok"], }) {
    const contextState = useCompat();
    const state = explicitState ?? contextState;
    const messageMap = useMemo(() => ({ ...defaultMessages, ...messages }), [messages]);
    if (!state || hiddenStatuses.includes(state.decision.status)) {
        return null;
    }
    if (render) {
        return _jsx(_Fragment, { children: render(state) });
    }
    return (_jsx("div", { className: className ?? "browser-compat-banner", role: "status", children: messageMap[state.decision.status] }));
}
const defaultMessages = {
    ok: null,
    degraded: "Your browser is running in compatibility mode.",
    lowPower: "Low power mode is enabled for this browser.",
    lowMemory: "Low memory mode is enabled for this browser.",
    unsupported: "This browser is missing required capabilities.",
};
//# sourceMappingURL=index.js.map