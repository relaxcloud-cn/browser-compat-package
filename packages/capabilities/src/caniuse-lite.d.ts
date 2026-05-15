declare module "caniuse-lite" {
  export function feature(input: unknown): {
    stats: Record<string, Record<string, string>>;
  };
}

declare module "caniuse-lite/data/features/css-backdrop-filter.js" {
  const value: unknown;
  export default value;
}

declare module "@mdn/browser-compat-data/forLegacyNode" {
  const value: unknown;
  export default value;
}
