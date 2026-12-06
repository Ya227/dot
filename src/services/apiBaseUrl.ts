const LOCAL_API_BASE_URL = "http://localhost:3001/api/";
const RENDER_API_BASE_URL = "https://dot-euvr.onrender.com/api/";

export const getApiBaseUrl = (hostname: string): string =>
  hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1" || hostname === "[::1]"
    ? LOCAL_API_BASE_URL
    : RENDER_API_BASE_URL;

export const API_BASE_URL =
  typeof window === "undefined" ? RENDER_API_BASE_URL : getApiBaseUrl(window.location.hostname);
