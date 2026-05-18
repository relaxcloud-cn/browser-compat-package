# @browser-compat/capabilities

Capability mapping for the Browser Compat toolkit.

Browser Compat helps applications generate browser compatibility manifests from
their own `browserslist` targets, check those manifests in CI, and use the
result at runtime through small framework adapters.

## What This Package Does

`@browser-compat/capabilities` scans project source usage and combines it with
explicit browser targets to produce:

- required runtime features
- boot-critical features
- optional runtime features
- CSS feature findings
- performance signals

It uses MDN browser compatibility data for registered Web and JavaScript APIs,
and `caniuse-lite` for registered CSS features.

Most applications use this package through `@browser-compat/cli`.

## Installation

```bash
npm install @browser-compat/capabilities
```

## Usage

```ts
import { mapCapabilities, toManifestCapabilities } from "@browser-compat/capabilities";

const report = await mapCapabilities({
  projectDir: process.cwd(),
  targets: ["chrome 109", "edge 109", "firefox 115", "safari 16"]
});

const manifestCapabilities = toManifestCapabilities(report);
```

## Related Packages

- `@browser-compat/cli` is the recommended entry point for applications.
- `@browser-compat/core` provides shared manifest types.
- `@browser-compat/runtime` evaluates manifest features in the browser.

Full documentation: https://github.com/relaxcloud-cn/browser-compat-package
