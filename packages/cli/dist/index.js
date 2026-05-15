#!/usr/bin/env node
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { mapCapabilities, toManifestCapabilities } from "@browser-compat/capabilities";
import { compareManifestWithCurrentTargets, createCompatManifest, validateCompatManifest, } from "@browser-compat/core";
import { scanCompatCss } from "@browser-compat/postcss";
import { BrowserslistConfigError, resolveBrowserslistConfig } from "./projectConfig.js";
const CLI_PACKAGE_VERSION = "0.1.1";
async function main(argv) {
    const args = parseArgs(argv);
    if (args.help || !args.command) {
        printHelp();
        return args.command ? 0 : 1;
    }
    try {
        if (args.command === "prepare") {
            await prepare(args);
            return 0;
        }
        if (args.command === "check") {
            await check(args);
            return 0;
        }
        if (args.command === "report") {
            await report(args);
            return 0;
        }
        if (args.command === "generate") {
            await generate(args);
            return 0;
        }
        throw new CliError(`Unknown command: ${args.command}`);
    }
    catch (error) {
        if (error instanceof CliError || error instanceof BrowserslistConfigError) {
            console.error(`browser-compat: ${error.message}`);
            return 1;
        }
        console.error(error);
        return 1;
    }
}
async function prepare(args) {
    const projectDir = path.resolve(args.project ?? process.cwd());
    if (!args.out) {
        throw new CliError("prepare requires --out <file>");
    }
    const resolved = await resolveBrowserslistConfig({
        projectDir,
        targetsOverride: args.targets,
        strictBrowserslist: args.strictBrowserslist,
    });
    const capabilities = args.withCapabilities
        ? toManifestCapabilities(await mapCapabilities({
            projectDir,
            targets: resolved.normalizedTargets,
        }))
        : undefined;
    const manifest = createCompatManifest({
        source: resolved.source,
        targets: resolved.targets,
        normalizedTargets: resolved.normalizedTargets,
        browserslistVersion: resolved.browserslistVersion,
        packageVersion: CLI_PACKAGE_VERSION,
        capabilities,
    });
    const validation = validateCompatManifest(manifest);
    if (!validation.ok) {
        throw new CliError(`generated manifest failed validation: ${validation.errors.join("; ")}`);
    }
    const outPath = path.resolve(args.out);
    await mkdir(path.dirname(outPath), { recursive: true });
    await writeFile(outPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
    console.log(`Wrote ${outPath}`);
}
async function generate(args) {
    const projectDir = path.resolve(args.project ?? process.cwd());
    if (!args.out) {
        throw new CliError("generate requires --out <manifest-file>");
    }
    const resolved = await resolveBrowserslistConfig({
        projectDir,
        targetsOverride: args.targets,
        strictBrowserslist: args.strictBrowserslist,
    });
    const capabilityReport = await mapCapabilities({
        projectDir,
        targets: resolved.normalizedTargets,
    });
    const manifest = createCompatManifest({
        source: resolved.source,
        targets: resolved.targets,
        normalizedTargets: resolved.normalizedTargets,
        browserslistVersion: resolved.browserslistVersion,
        packageVersion: CLI_PACKAGE_VERSION,
        capabilities: toManifestCapabilities(capabilityReport),
    });
    const validation = validateCompatManifest(manifest);
    if (!validation.ok) {
        throw new CliError(`generated manifest failed validation: ${validation.errors.join("; ")}`);
    }
    const outPath = path.resolve(args.out);
    await mkdir(path.dirname(outPath), { recursive: true });
    await writeFile(outPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
    if (args.capabilities) {
        const capabilitiesPath = path.resolve(args.capabilities);
        await mkdir(path.dirname(capabilitiesPath), { recursive: true });
        await writeFile(capabilitiesPath, `${JSON.stringify(capabilityReport, null, 2)}\n`, "utf8");
    }
    if (args.cssReport || args.cssOut) {
        const cssReport = await scanCompatCss({
            projectDir,
            mode: args.cssMode ?? (args.cssOut ? "generate" : "report"),
        });
        if (args.cssReport) {
            const cssReportPath = path.resolve(args.cssReport);
            await mkdir(path.dirname(cssReportPath), { recursive: true });
            await writeFile(cssReportPath, `${JSON.stringify(cssReport, null, 2)}\n`, "utf8");
        }
        if (args.cssOut) {
            const cssOutPath = path.resolve(args.cssOut);
            await mkdir(path.dirname(cssOutPath), { recursive: true });
            await writeFile(cssOutPath, `${cssReport.generatedCss ?? ""}\n`, "utf8");
        }
    }
    console.log(`Wrote ${outPath}`);
}
async function check(args) {
    const projectDir = path.resolve(args.project ?? process.cwd());
    if (!args.manifest) {
        throw new CliError("check requires --manifest <file>");
    }
    const manifestPath = path.resolve(args.manifest);
    const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
    const validation = validateCompatManifest(manifest);
    if (!validation.ok) {
        throw new CliError(`manifest schema invalid: ${validation.errors.join("; ")}`);
    }
    const typedManifest = manifest;
    const resolved = await resolveBrowserslistConfig({
        projectDir,
        strictBrowserslist: args.strictBrowserslist,
    });
    const errors = compareManifestWithCurrentTargets(typedManifest, resolved.source, resolved.targets, resolved.normalizedTargets);
    if (errors.length > 0) {
        throw new CliError(`manifest is out of date: ${errors.join("; ")}`);
    }
    console.log(`Manifest is current: ${manifestPath}`);
}
async function report(args) {
    const projectDir = path.resolve(args.project ?? process.cwd());
    const resolved = await resolveBrowserslistConfig({
        projectDir,
        targetsOverride: args.targets,
        strictBrowserslist: args.strictBrowserslist,
    });
    const capabilityReport = await mapCapabilities({
        projectDir,
        targets: resolved.normalizedTargets,
    });
    const output = `${JSON.stringify(capabilityReport, null, 2)}\n`;
    const cssReport = args.cssReport
        ? await scanCompatCss({ projectDir, mode: args.cssMode ?? "report" })
        : undefined;
    if (args.out) {
        const outPath = path.resolve(args.out);
        await mkdir(path.dirname(outPath), { recursive: true });
        await writeFile(outPath, output, "utf8");
        console.log(`Wrote ${outPath}`);
    }
    if (args.cssReport && cssReport) {
        const cssReportPath = path.resolve(args.cssReport);
        await mkdir(path.dirname(cssReportPath), { recursive: true });
        await writeFile(cssReportPath, `${JSON.stringify(cssReport, null, 2)}\n`, "utf8");
    }
    if (!args.out) {
        process.stdout.write(output);
    }
}
function parseArgs(argv) {
    const parsed = {
        command: argv[0],
        withCapabilities: false,
        strictBrowserslist: false,
        help: false,
    };
    for (let index = 1; index < argv.length; index += 1) {
        const arg = argv[index];
        if (arg === "--help" || arg === "-h") {
            parsed.help = true;
            continue;
        }
        if (arg === "--strict-browserslist") {
            parsed.strictBrowserslist = true;
            continue;
        }
        if (arg === "--with-capabilities") {
            parsed.withCapabilities = true;
            continue;
        }
        if (arg === "--project") {
            parsed.project = readValue(argv, ++index, "--project");
            continue;
        }
        if (arg === "--out") {
            parsed.out = readValue(argv, ++index, "--out");
            continue;
        }
        if (arg === "--manifest") {
            parsed.manifest = readValue(argv, ++index, "--manifest");
            continue;
        }
        if (arg === "--capabilities") {
            parsed.capabilities = readValue(argv, ++index, "--capabilities");
            continue;
        }
        if (arg === "--css-report") {
            parsed.cssReport = readValue(argv, ++index, "--css-report");
            continue;
        }
        if (arg === "--css-out") {
            parsed.cssOut = readValue(argv, ++index, "--css-out");
            continue;
        }
        if (arg === "--css-mode") {
            const value = readValue(argv, ++index, "--css-mode");
            if (value !== "report" && value !== "generate") {
                throw new CliError("--css-mode must be report or generate");
            }
            parsed.cssMode = value;
            continue;
        }
        if (arg === "--targets") {
            parsed.targets = readValue(argv, ++index, "--targets");
            continue;
        }
        if (arg === "--format") {
            parsed.format = readValue(argv, ++index, "--format");
            if (parsed.format !== "json") {
                throw new CliError("--format currently supports only json");
            }
            continue;
        }
        throw new CliError(`Unknown option: ${arg}`);
    }
    return parsed;
}
function readValue(argv, index, option) {
    const value = argv[index];
    if (!value || value.startsWith("--")) {
        throw new CliError(`${option} requires a value`);
    }
    return value;
}
function printHelp() {
    console.log(`browser-compat

Usage:
  browser-compat prepare --project <dir> --out <file> [--strict-browserslist] [--targets "..."] [--with-capabilities]
  browser-compat check --project <dir> --manifest <file> [--strict-browserslist]
  browser-compat report --project <dir> [--out <file>] [--css-report <file>] [--strict-browserslist] [--format json]
  browser-compat generate --project <dir> --out <manifest-file> [--capabilities <file>] [--css-report <file>] [--css-out <file>] [--css-mode report|generate] [--strict-browserslist]
`);
}
class CliError extends Error {
    constructor(message) {
        super(message);
        this.name = "CliError";
    }
}
main(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
});
//# sourceMappingURL=index.js.map