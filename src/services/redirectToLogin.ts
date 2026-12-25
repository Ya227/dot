import { appPath } from "../brojs";

export const redirectToLogin = () => {
  if (typeof window === "undefined") return;
  const base = appPath.replace(/\/$/, "");
  const path = window.location.pathname.replace(/\/$/, "");
  if (path !== `${base}/login` && path !== `${base}/registration`) {
    window.location.replace(`${base}/login`);
  }
};
