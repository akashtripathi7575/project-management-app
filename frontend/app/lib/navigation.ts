export const getSafeRedirectPath = (
  requestedRedirect: string | null,
  fallback = "/dashboard",
) =>
  requestedRedirect?.startsWith("/") && !requestedRedirect.startsWith("//")
    ? requestedRedirect
    : fallback;

export const getCurrentDestination = (pathname: string, search: string) =>
  `${pathname}${search}`;
