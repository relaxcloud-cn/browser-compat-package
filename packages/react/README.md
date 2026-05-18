# @browser-compat/react

React bindings for the Browser Compat toolkit.

Browser Compat helps applications generate browser compatibility manifests from
their own `browserslist` targets, check those manifests in CI, and use the
result at runtime through small framework adapters.

## What This Package Does

`@browser-compat/react` provides:

- `CompatProvider`
- `useCompat`
- `CompatBanner`

The adapter delegates feature detection and compatibility decisions to
`@browser-compat/runtime`.

## Installation

For a typical React or Next.js app:

```bash
npm install @browser-compat/react
npm install -D @browser-compat/cli
```

Install `@browser-compat/boot` as well if you want an early unsupported-browser
fallback before the main app bundle runs.

## Usage

```tsx
import { CompatBanner, CompatProvider } from "@browser-compat/react";
import manifest from "../generated/browser-compat.manifest.json";
import "./styles/browser-compat.generated.css";

export function App({ children }: { children: React.ReactNode }) {
  return (
    <CompatProvider manifest={manifest}>
      <CompatBanner hiddenStatuses={["ok", "degraded"]} />
      {children}
    </CompatProvider>
  );
}
```

You can also load a manifest by URL:

```tsx
<CompatProvider manifestUrl="/browser-compat.manifest.json">
  <CompatBanner />
  {children}
</CompatProvider>
```

## Related Packages

- `@browser-compat/cli` generates the manifest used by this package.
- `@browser-compat/runtime` performs runtime feature detection.
- `@browser-compat/boot` provides early unsupported-browser fallback.

Full documentation: https://github.com/relaxcloud-cn/browser-compat-package
