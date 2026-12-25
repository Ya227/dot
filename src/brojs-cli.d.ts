// BroJS 2.0.1 ships a malformed declaration and imports history for an unused API.
// Keep this adapter limited to the runtime functions used by src/brojs.ts.
export function getConfigValue(key: string): string | undefined;
export function getNavigationValue(key: string): string | undefined;
export function getFeatures(
  pkg: string,
): Record<string, { key: string; value: string } | string | boolean> | undefined;
