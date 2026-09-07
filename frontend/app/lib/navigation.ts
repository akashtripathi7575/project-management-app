export const getSafeRedirectPath = (
  requestedRedirect: string | null,
  fallback = "/dashboard",
) => {
  if (!requestedRedirect?.startsWith("/") || requestedRedirect.startsWith("//") || requestedRedirect.includes("\\") || [...requestedRedirect].some((character) => character.charCodeAt(0) <= 32)) return fallback;
  const base = "https://flowdesk.invalid";
  try {
    const destination = new URL(requestedRedirect, base);
    return destination.origin === base ? requestedRedirect : fallback;
  } catch { return fallback; }
};

export const getCurrentDestination = (pathname: string, search: string) =>
  `${pathname}${search}`;
