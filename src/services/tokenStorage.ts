export const getAccessToken = (): string | null =>
  typeof window === "undefined" ? null : window.localStorage.getItem("dot.accessToken");

export const setAccessToken = (token: string) =>
  window.localStorage.setItem("dot.accessToken", token);

export const clearAccessToken = () => window.localStorage.removeItem("dot.accessToken");
