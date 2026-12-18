import { t } from "../locale/ui.js";
// Presentation-only navigation: keep the existing panels alive, including local
// drafts and preview tickets. This module never sends extension messages.
const element = <T extends HTMLElement>(id: string): T => {
  const node = document.getElementById(id);
  if (!node) throw new Error("Missing menu element: " + id);
  return node as T;
};
const content = element("menuContent");
const tabs = Array.from(element("menuTabs").querySelectorAll<HTMLButtonElement>('[role="tab"]'));
const panels = Array.from(content.querySelectorAll<HTMLElement>(".menu-panel"));
const help = element<HTMLButtonElement>("openHelp");
const positions = new Map<string, number>();
let current = "privacyPanel", lastTab = current, helpOrigin: HTMLElement | null = null;

function show(id: string): void {
  if (!panels.some(panel => panel.id === id)) return;
  if (current !== id) positions.set(current, content.scrollTop);
  current = id;
  if (id !== "helpPanel") lastTab = id;
  for (const panel of panels) panel.hidden = panel.id !== id;
  for (const tab of tabs) {
    const target = tab.getAttribute("aria-controls");
    tab.setAttribute("aria-selected", String(target === id));
    tab.tabIndex = target === (id === "helpPanel" ? lastTab : id) ? 0 : -1;
  }
  help.setAttribute("aria-expanded", String(id === "helpPanel"));
  content.scrollTop = positions.get(id) ?? 0;
}
function reveal(id: string): void {
  const target = element(id), panel = target.closest<HTMLElement>(".menu-panel");
  if (!panel) return;
  if (panel.id === "helpPanel" && current !== "helpPanel") helpOrigin = document.activeElement as HTMLElement;
  show(panel.id);
  let parent: HTMLElement | null = target;
  while (parent && parent !== content) {
    if (parent instanceof HTMLDetailsElement) parent.open = true;
    parent = parent.parentElement;
  }
  const focus = target instanceof HTMLDetailsElement ? target.querySelector<HTMLElement>("summary")! : target;
  if (!(target instanceof HTMLDetailsElement) && focus.tabIndex < 0) focus.tabIndex = -1;
  focus.focus({ preventScroll: true });
  target.scrollIntoView({ block: "nearest" });
}
for (const [index, tab] of tabs.entries()) {
  tab.addEventListener("click", () => show(tab.getAttribute("aria-controls")!));
  tab.addEventListener("keydown", event => {
    const next = event.key === "ArrowRight" ? (index + 1) % tabs.length :
      event.key === "ArrowLeft" ? (index + tabs.length - 1) % tabs.length :
      event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : -1;
    if (next < 0) return;
    event.preventDefault(); tabs[next]!.focus(); tabs[next]!.click();
  });
}
function closeHelp(): void {
  show(lastTab);
  if (helpOrigin?.isConnected && !helpOrigin.closest("[hidden]")) helpOrigin.focus({ preventScroll: true });
  else tabs.find(tab => tab.getAttribute("aria-controls") === lastTab)?.focus();
}
help.addEventListener("click", () => {
  if (current === "helpPanel") { closeHelp(); return; }
  helpOrigin = help; show("helpPanel"); element("helpTitle").focus({ preventScroll: true });
});
element("backFromHelp").addEventListener("click", closeHelp);
document.addEventListener("click", event => {
  const trigger = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-reveal]") : null;
  if (trigger?.dataset.reveal) reveal(trigger.dataset.reveal);
});
element("inspectNotices").addEventListener("click", () => reveal("currentWarnings"));

const sources = [
  { id: "dailyStatus", label: t("Gizlilik"), target: "dailyReport" },
  { id: "presentationStatus", label: t("Sunum"), target: "presentationStatus" },
  ...["meet", "zoom", "teams"].flatMap(platform => ["Status", "JoinStatus"].map(suffix => ({
    id: platform + suffix, label: platform === "meet" ? "Meet" : platform === "zoom" ? "Zoom" : "Teams",
    target: platform + "Settings",
  }))),
].map(source => ({ ...source, node: element(source.id) }));
const notice = element("menuNotice"), noticeText = element("menuNoticeText"), noticeList = element("menuNoticeList");
let previousWarnings = "";
function refresh(): void {
  for (const platform of ["meet", "zoom", "teams"]) {
    const toggle = element<HTMLInputElement>(platform + "Toggle");
    const warning = sources.some(source => source.id.startsWith(platform) && source.node.classList.contains("integration__status--warning"));
    element(platform + "Compact").textContent = warning ? t("Kontrol gerekli") : toggle.disabled ? t("Denetleniyor…") : toggle.checked ? t("Açık") : t("Kapalı");
    element(platform + "JoinOptions").hidden = !toggle.checked;
  }
  const warnings = sources.filter(source => source.node.classList.contains("integration__status--warning"))
    .map(source => ({ label: source.label, target: source.target, text: source.node.textContent ?? "" }));
  const signature = JSON.stringify(warnings);
  if (signature === previousWarnings) return;
  previousWarnings = signature;
  notice.hidden = !warnings.length;
  element("currentWarnings").hidden = !warnings.length;
  noticeText.textContent = t("Dikkat: ") + [...new Set(warnings.map(warning => warning.label))].join(", ");
  noticeList.replaceChildren();
  for (const warning of warnings) {
    const item = document.createElement("div"), button = document.createElement("button"), text = document.createElement("p");
    button.type = "button"; button.className = "button button--text";
    button.dataset.reveal = warning.target; button.textContent = warning.label + t(" bölümünü aç");
    text.textContent = warning.text; item.append(button, text); noticeList.append(item);
  }
}
// Observe only reports owned by the existing controllers, never the summary
// nodes we update, so render/notice updates cannot feed an observer loop.
const observer = new MutationObserver(refresh);
for (const { node } of sources) observer.observe(node, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
show(current); refresh();
export {};
