# @browser-compat/cli

CLI for browser-compat.

Install package: `@browser-compat/cli`
Command: `browser-compat`

```bash
browser-compat generate --project . --out generated/browser-compat.manifest.json --strict-browserslist
browser-compat check --project . --manifest generated/browser-compat.manifest.json --strict-browserslist
browser-compat report --project . --out generated/browser-compat.capabilities.json --format json
```

The CLI uses the consuming project's explicit browserslist configuration by
default. It does not include built-in project-specific browser versions,
memory thresholds, or business routes.
