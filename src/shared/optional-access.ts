import { MEET_ORIGIN_PATTERN } from "./meeting-signal.js";
import { TEAMS_ORIGIN_PATTERNS } from "./teams.js";
import { ZOOM_ORIGIN_PATTERN } from "./zoom.js";

export const ACCESS_LABELS = { meet: "Google Meet", zoom: "Zoom Web", teams: "Teams Web", idle: "Hareketsizlik" } as const;
export type Access = keyof typeof ACCESS_LABELS;
export const ACCESS_GROUPS = Object.keys(ACCESS_LABELS) as Access[];

function grantedOrigins(group: Access, grants: chrome.permissions.Permissions): string[] {
  return (grants.origins ?? []).filter(origin => {
    if (group === "meet") return origin === MEET_ORIGIN_PATTERN;
    if (group === "teams") return TEAMS_ORIGIN_PATTERNS.includes(origin);
    // Chrome can grant a narrower host than the optional Zoom wildcard.
    return group === "zoom" && /^https:\/\/(?:\*\.)?(?:[a-z0-9-]+\.)*zoom\.us\/\*$/i.test(origin);
  });
}

export function grantState(group: Access, grants: chrome.permissions.Permissions): "none" | "partial" | "full" {
  if (group === "idle") return grants.permissions?.includes("idle") ? "full" : "none";
  const origins = grantedOrigins(group, grants);
  if (!origins.length) return "none";
  if (group === "teams" && !TEAMS_ORIGIN_PATTERNS.every(origin => origins.includes(origin))) return "partial";
  if (group === "zoom" && !origins.includes(ZOOM_ORIGIN_PATTERN)) return "partial";
  return "full";
}

export async function revokeAccess(groups: readonly Access[]): Promise<void> {
  const grants = await chrome.permissions.getAll();
  const origins = groups.flatMap(group => grantedOrigins(group, grants));
  const permissions: NonNullable<chrome.permissions.Permissions["permissions"]> = groups.includes("idle") && grantState("idle", grants) === "full" ? ["idle"] : [];
  if (!origins.length && !permissions.length) return;
  await chrome.permissions.remove({ origins, permissions });
  const remaining = await chrome.permissions.getAll();
  if (groups.some(group => grantState(group, remaining) !== "none")) throw new Error("İzin geri alınamadı.");
}
