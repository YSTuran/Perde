// Whole information surfaces are covered; names, numbers, descriptions and
// member contents are never read. Only fixed control labels/DOM structure matter.
const perdeDailyPanels = (() => {
  const DRAWER = '[data-testid="drawer-right"]';
  const INFO = '[data-testid="chat-info-drawer"], [data-testid="contact-info-drawer"], [data-testid="group-info-drawer"], ' +
    '[data-testid="group-participants"], [data-testid="contact-card"], [data-testid="profile-picture-viewer"]';
  const POPUP = '[role="dialog"], [aria-modal="true"], dialog[open], [data-animate-modal-popup], [role="menu"], :popover-open, :fullscreen';
  const BUTTON = 'button, [role="button"]';
  const CLOSE = /^(close|kapat|cancel|iptal)$/iu, BACK = /^(back|geri)$/iu;
  const INFO_LABEL = /^(contact info|group info|group participants|kişi bilgisi|kişi bilgileri|grup bilgisi|grup bilgileri|grup katılımcıları)$/iu;
  const covered = new Set<HTMLElement>(), marks = new Set<HTMLElement>();
  let active = false, opening = false;
  function clear(): void {
    for (const node of marks) for (const attr of ["surface", "path", "control", "static"]) node.removeAttribute("data-perde-info-" + attr);
    marks.clear();
  }
  function owns(node: Element): boolean {
    return active && Array.from(covered).some((root) => root.isConnected && (root === node || root.contains(node)));
  }
  function visible(node: HTMLElement): boolean {
    if (!node.isConnected || node.closest('[hidden], [aria-hidden="true"]') || getComputedStyle(node).display === "none") return false;
    const rect = node.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 && rect.right > 0 && rect.bottom > 0 && rect.left < innerWidth && rect.top < innerHeight;
  }
  function isSearch(node: HTMLElement): boolean {
    if (node.matches(INFO) || node.querySelector(INFO)) return false;
    if (node.matches('[data-testid="search-messages"], [data-testid="conversation-search"]') ||
      node.querySelector('[data-testid="search-messages"], [data-testid="conversation-search"]')) return true;
    return !!node.querySelector('input[placeholder="Mesajlarda ara" i], input[placeholder="Search messages" i], ' +
      '[aria-label="Search messages" i], [aria-label="Mesajlarda ara" i]');
  }
  function cover(node: HTMLElement): void {
    if (getComputedStyle(node).position === "static") node.setAttribute("data-perde-info-static", "true");
    node.setAttribute("data-perde-info-surface", "true"); marks.add(node); covered.add(node);
  }
  function kind(button: HTMLElement): "close" | "back" | null {
    const label = button.getAttribute("aria-label") ?? button.getAttribute("title") ?? "";
    const icon = (button.matches("[data-icon]") ? button : button.querySelector("[data-icon]"))?.getAttribute("data-icon") ?? "";
    if (CLOSE.test(label) || button.matches('[data-testid="btn-closer-drawer"]') ||
      ["x", "x-alt", "x-viewer", "wds-ic-x"].includes(icon)) return "close";
    return BACK.test(label) || ["back", "back-alt", "wds-ic-arrow-left"].includes(icon) ? "back" : null;
  }
  function restore(button: HTMLElement, type: "close" | "back", boundary: HTMLElement): boolean {
    if (button.matches('[disabled], [aria-disabled="true"], a, input') || button.shadowRoot || button.localName.includes("-") ||
      (button.hasAttribute("title") && !CLOSE.test(button.title) && !BACK.test(button.title))) return false;
    const path: HTMLElement[] = [];
    for (let node = button.parentElement; node; node = node.parentElement) {
      if (node.hasAttribute("title") || node.shadowRoot || node.localName.includes("-") || path.length > 24) return false;
      path.push(node);
      if (node === boundary) break;
    }
    if (path.at(-1) !== boundary) return false;
    if (getComputedStyle(button).position === "static") button.setAttribute("data-perde-info-static", "true");
    button.setAttribute("data-perde-info-control", type); marks.add(button);
    for (const node of path) { node.setAttribute("data-perde-info-path", "true"); marks.add(node); }
    return true;
  }
  function evaluate(enabled: boolean): DailyDocumentStatus["infoPhase"] {
    clear(); active = enabled;
    const root = document.documentElement;
    root.dataset.perdeInfoActive = String(active);
    if (!active) { covered.clear(); opening = false; root.dataset.perdeInfoContext = "false"; root.dataset.perdeInfoOpening = "false"; return "off"; }
    for (const panel of Array.from(covered)) if (!visible(panel) || isSearch(panel)) covered.delete(panel);
    for (const node of Array.from(document.body?.querySelectorAll<HTMLElement>(INFO) ?? [])) {
      const panel = node.closest<HTMLElement>(DRAWER) ?? node.closest<HTMLElement>(POPUP) ?? node;
      if (visible(panel)) cover(panel);
    }
    for (const panel of Array.from(document.body?.querySelectorAll<HTMLElement>(DRAWER) ?? []))
      if (visible(panel) && !isSearch(panel)) cover(panel);
    const context = opening || covered.size > 0;
    for (const popup of Array.from(document.body?.querySelectorAll<HTMLElement>(POPUP) ?? []))
      if (visible(popup) && !isSearch(popup) && (context || INFO_LABEL.test(popup.getAttribute("aria-label") ?? ""))) cover(popup);
    // Cover every retained surface before limits or dismissal validation.
    for (const panel of covered) cover(panel);
    if (covered.size) opening = false;
    root.dataset.perdeInfoContext = String(covered.size > 0);
    root.dataset.perdeInfoOpening = String(opening);
    if (opening) return "pending";
    if (!covered.size) return "absent";
    if (covered.size > 20) return "partial";
    let partial = false;
    for (const panel of covered) {
      if (!panel.matches(DRAWER + ", " + INFO + ", " + POPUP)) partial = true;
      const buttons = Array.from(panel.querySelectorAll<HTMLElement>(BUTTON)).filter((button) =>
        !Array.from(covered).some((other) => other !== panel && panel.contains(other) && other.contains(button)));
      if (buttons.length > 120) { partial = true; continue; }
      const controls = buttons.map((button) => ({ button, type: kind(button) })).filter((c) => c.type !== null);
      if (!controls.length) partial = true;
      const boundary = Array.from(covered).find((outer) => outer !== panel && outer.contains(panel) &&
        !Array.from(covered).some((other) => other !== outer && other.contains(outer))) ?? panel;
      for (const control of controls) {
        if (controls.filter((c) => c.type === control.type).length !== 1 || !restore(control.button, control.type!, boundary)) partial = true;
      }
    }
    return partial ? "partial" : "ready";
  }
  function onAction(event: Event): boolean {
    const target = event.target;
    if (!(target instanceof Element)) return false;
    const action = target.closest<HTMLElement>(BUTTON + ', [role="menuitem"]');
    const label = action?.getAttribute("aria-label") ?? "";
    const header = target.closest("#main header");
    const identity = header && (target.closest('[data-perde-header-part="identity"], [data-perde-header-part="avatar"]') ||
      (action && !action.querySelector('[data-icon="search"], [data-icon="menu"], [data-icon*="call"]') &&
        action.querySelector('[data-testid="conversation-info-header-chat-title"], span[title], img, [data-icon^="default-"]')));
    if (!identity && !INFO_LABEL.test(label)) return false;
    opening = true;
    document.documentElement.dataset.perdeInfoOpening = "true";
    return true;
  }
  function affected(mutations: MutationRecord[]): boolean {
    return mutations.some((m) => {
      if (Array.from(covered).some((p) => !p.isConnected || p.contains(m.target) || m.target.contains(p))) return true;
      if (m.target instanceof Element && m.target.closest(DRAWER + ", " + INFO + ", " + POPUP)) return true;
      return Array.from(m.addedNodes).concat(Array.from(m.removedNodes)).some((node) => node instanceof Element &&
        (node.matches(DRAWER + ", " + INFO + ", " + POPUP) || !!node.querySelector(DRAWER + ", " + INFO + ", " + POPUP)));
    });
  }
  return { evaluate, affected, onAction, owns, clear };
})();
