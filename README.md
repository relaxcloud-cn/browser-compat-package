# Browser Compat Package

Reusable browser compatibility tooling based on explicit project
`browserslist` configuration.

This package intentionally does not encode any project-specific browser
versions, memory thresholds, or business routes. Static targets must come from
the consuming project configuration or from an explicit CLI override.

## Commands

```bash
npm run build
npm test
npm run typecheck
```

Generate a manifest:

```bash
node packages/cli/dist/index.js prepare --project /path/to/project --out /tmp/browser-compat.manifest.json --strict-browserslist --with-capabilities
```

Check a manifest against the current project browserslist:

```bash
node packages/cli/dist/index.js check --project /path/to/project --manifest /tmp/browser-compat.manifest.json --strict-browserslist
```

## Runtime MVP

`@browser-compat/runtime` is intentionally small in this milestone:

- accepts a build-time manifest object or a `manifestUrl`
- validates the manifest before evaluating features
- only checks explicitly supplied features
- injects `compat-ready`, status classes, `compat-no-*`, and
  `compat-polyfilled-*`
- supports explicit low-power / low-memory overrides
- queues optional reporting asynchronously

It does not scan source code, infer feature usage, load default polyfills, run
benchmarks, sample FPS, sample heap/process memory, or integrate React.

## React Adapter

`@browser-compat/react` provides:

- `CompatProvider`
- `useCompat`
- `CompatBanner`

The React adapter delegates runtime state to `@browser-compat/runtime`; it does
not perform feature detection itself.

## Boot Fallback

`@browser-compat/boot` provides `createCompatBootScript()` for early unsupported
browser fallback. The generated script avoids modern syntax markers such as
arrow functions, `let`, `const`, `async`, and optional chaining.

## PostCSS Report

`@browser-compat/postcss` provides report and generate modes for low-power CSS:

- reports high-cost declarations such as animation, transition, filter,
  backdrop-filter, box-shadow, and text-shadow
- marks denylisted Ant Design overlays/loading/focus selectors as report-only
- generated rules are scoped under `.compat-low-power <selector>` and never use
  `.compat-low-power *`

## Capabilities Mapping

`@browser-compat/capabilities` maps explicit browserslist targets plus scanned
source usage into:

- `requiredFeatures`
- `bootCriticalPolyfills`
- `optionalFeatures`
- `cssFeatures`
- `performanceSignals`

It uses MDN browser compatibility data for registered Web/JS APIs and
`caniuse-lite` for registered CSS features. Project overrides can change a
single capability level or category without changing package defaults.

CLI report:

```bash
node packages/cli/dist/index.js report --project /path/to/project --out /tmp/capabilities.json --strict-browserslist --format json
```

Generate manifest and capability report together:

```bash
node packages/cli/dist/index.js generate \
  --project /path/to/project \
  --out /tmp/browser-compat.manifest.json \
  --capabilities /tmp/capabilities.json \
  --css-report /tmp/css-report.json \
  --css-out /tmp/compat.generated.css \
  --css-mode generate \
  --strict-browserslist
```

When manifest `capabilities` are present, `@browser-compat/runtime` reads
runtime-relevant features from the manifest by default. Callers can still pass
`features` explicitly to override that behavior.

`report` can also write the CSS risk report alongside the capability report:

```bash
node packages/cli/dist/index.js report \
  --project /path/to/project \
  --out /tmp/capabilities.json \
  --css-report /tmp/css-report.json \
  --strict-browserslist \
  --format json
```
