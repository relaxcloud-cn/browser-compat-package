# @browser-compat/cli

Command line interface for the Browser Compat toolkit.

Browser Compat helps applications generate browser compatibility manifests from
their own `browserslist` targets, check those manifests in CI, and use the
result at runtime through small framework adapters.

## What This Package Does

`@browser-compat/cli` installs the `browser-compat` command. Use it to:

- generate a compatibility manifest
- generate capability and CSS reports
- generate scoped low-power CSS
- check whether a committed manifest still matches current `browserslist`
  targets

## Installation

```bash
npm install -D @browser-compat/cli
```

## Quick Start

```bash
browser-compat generate \
  --project . \
  --out generated/browser-compat.manifest.json \
  --capabilities generated/browser-compat.capabilities.json \
  --css-report generated/browser-compat.css-report.json \
  --css-out src/styles/browser-compat.generated.css \
  --css-mode generate \
  --strict-browserslist
```

Check the manifest in CI:

```bash
browser-compat check \
  --project . \
  --manifest generated/browser-compat.manifest.json \
  --strict-browserslist
```

You can also run without installing first:

```bash
npx @browser-compat/cli generate --project . --out generated/browser-compat.manifest.json --strict-browserslist
```

## Commands

```bash
browser-compat prepare --project <dir> --out <file> [--strict-browserslist] [--targets "..."] [--with-capabilities]
browser-compat check --project <dir> --manifest <file> [--strict-browserslist]
browser-compat report --project <dir> [--out <file>] [--css-report <file>] [--strict-browserslist] [--format json]
browser-compat generate --project <dir> --out <manifest-file> [--capabilities <file>] [--css-report <file>] [--css-out <file>] [--css-mode report|generate] [--strict-browserslist]
```

The CLI uses the consuming project's explicit `browserslist` configuration by
default. It does not include built-in project-specific browser versions, memory
thresholds, or business routes.

Full documentation: https://github.com/relaxcloud-cn/browser-compat-package
