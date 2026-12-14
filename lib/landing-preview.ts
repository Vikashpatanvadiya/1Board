export const LANDING_PREVIEW_EVENT = "control-preview-route";
export function showLandingPreview(route: string): boolean {
  if (
    typeof window === "undefined" ||
    window.location.pathname !== "/" ||
    !route.startsWith("/") ||
    route.startsWith("//")
  )
    return false;
  const target = document.getElementById("product");
  if (!target) return false;
  window.dispatchEvent(
    new CustomEvent(LANDING_PREVIEW_EVENT, { detail: route }),
  );
  target.scrollIntoView?.({
    behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
      ? "auto"
      : "smooth",
    block: "start",
  });
  return true;
}
