import { getConfigValue, getFeatures, getNavigationValue } from "@brojs/cli";

const navigation = getNavigationValue("dot.main");
export const appPath = navigation || "/dot";
export const apiUrl = getConfigValue("dot.api")?.trim();

// BroJS может исключать выключенные ключи из конфигурации.
const flags = getFeatures("dot");
const standalone = !navigation && !apiUrl && !Object.keys(flags ?? {}).length;

function enabled(key: "habits" | "board" | "resources" | "chat") {
  if (standalone) return true;
  const flag = flags?.[key];
  const value = typeof flag === "object" && flag !== null ? flag.value : flag;
  return String(value).trim().toLowerCase() === "true";
}

export const features = {
  habits: enabled("habits"),
  board: enabled("board"),
  resources: enabled("resources"),
  chat: enabled("chat"),
};
