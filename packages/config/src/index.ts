const supportedLocales = Object.freeze(["zh-CN", "en-US"] as const);

export const PUBLIC_APP_CONFIG = Object.freeze({
  name: "Fullstack SaaS Lab",
  defaultPageSize: 20,
  supportedLocales,
});
