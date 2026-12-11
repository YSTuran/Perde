// Search terms are only tested for empty/nonempty; no query/result is copied,
// stored or sent. Native inputs, result handlers and clear/close actions stay intact.
const perdeDailySearch = (() => {
  const INPUT = 'input[type="text"], input[type="search"], input[role="textbox"], [contenteditable="true"], [contenteditable="plaintext-only"]';
  const DRAWER = '[data-testid="drawer-right"], [data-testid="search-messages"], [data-testid="conversation-search"]';
  const RESULTS = '#pane-side, [data-testid="search-results"], [data-testid="search-history"], [role="list"], [role="grid"]';
  const ROW = '[role="row"], [role="listitem"], [data-testid="cell-frame-container"], [data-testid="search-result"], [data-testid="message-search-result"]';
  const BUTTON = 'button, [role="button"]';
  const LABEL = /^(clear( search)?|close|back|cancel|temizle|aramayı temizle|aramayı kapat|kapat|geri|iptal)$/iu;
  const marks = new Set<HTMLElement>(), panels = new Set<HTMLElement>();
  let side: HTMLElement | null = null, globalInput: HTMLElement | null = null, covered = false, opening = false;
  function clear(): void {
    for (const node of marks) for (const attr of ["part", "path", "surface", "static"]) node.removeAttribute("data-perde-search-" + attr);
    marks.clear();
  }
  function surface(node: HTMLElement): void {
    if (getComputedStyle(node).position === "static") node.setAttribute("data-perde-search-static", "true");
    node.setAttribute("data-perde-search-surface", "true"); marks.add(node);
  }
  function restore(node: HTMLElement, kind: string, boundary: HTMLElement): boolean {
    if (node.shadowRoot || node.localName.includes("-") ||
      (kind !== "input" && node.matches("img, video, audio, canvas, iframe, object, embed, input, textarea"))) return false;
    let parent = node.parentElement, depth = 0;
    const path: HTMLElement[] = [];
    while (parent && parent !== boundary) {
      if (++depth > 20 || parent.hasAttribute("title") || parent.shadowRoot || parent.localName.includes("-")) return false;
      path.push(parent); parent = parent.parentElement;
    }
    if (node.hasAttribute("title") && (kind !== "control" || !LABEL.test(node.title))) return false;
    if (!parent && node !== boundary) return false;
    if (getComputedStyle(node).position === "static") node.setAttribute("data-perde-search-static", "true");
    node.setAttribute("data-perde-search-part", kind); marks.add(node);
    for (const ancestor of path) { ancestor.setAttribute("data-perde-search-path", "true"); marks.add(ancestor); }
    return true;
  }
  function inputs(root: HTMLElement): HTMLElement[] {
    return Array.from(root.querySelectorAll<HTMLElement>(INPUT)).filter((n) => !n.closest("#pane-side, footer, " + ROW));
  }
  function hasQuery(node: HTMLElement): boolean {
    return node instanceof HTMLInputElement ? node.value.length > 0 : !!node.textContent?.trim();
  }
  function classify(root: HTMLElement, input: HTMLElement, protect: boolean): DailyDocumentStatus["searchPhase"] {
    if (protect) surface(root);
    if (root.closest("[title]")) return "blocked";
    const field = input.parentElement;
    if (!field || field === root || field.querySelector(RESULTS)) return "blocked";
    surface(field);
    let partial = !restore(input, "input", root);
    // The field label has no user text and sits over the unchanged native input.
    if (!restore(field, "field", root)) partial = true;
    const controls = Array.from((protect ? root : field).querySelectorAll<HTMLElement>(BUTTON));
    if (controls.length > 300) return "partial";
    for (const button of controls) {
      if (button.closest(ROW) || button.contains(input) || input.contains(button)) continue;
      const label = button.getAttribute("aria-label") ?? button.getAttribute("title") ?? "";
      const icon = button.querySelector("[data-icon]")?.getAttribute("data-icon") ?? "";
      if (!LABEL.test(label) && !["x", "x-alt", "x-viewer", "back", "back-alt", "wds-ic-x", "wds-ic-arrow-left"].includes(icon)) continue;
      if (!restore(button, "control", root)) partial = true;
      else {
        button.setAttribute("data-perde-search-part", /back|geri/iu.test(label + icon) ? "back" : "control");
      }
    }
    if (!protect) return partial ? "partial" : "ready";
    const containers = Array.from(root.querySelectorAll<HTMLElement>(RESULTS)).filter((n) => !n.parentElement?.closest(RESULTS));
    if (!containers.length) return "partial";
    for (const container of containers) {
      // A visible scroll surface has fixed styling, never its original text.
      if (!restore(container, "scroll", root)) { partial = true; continue; }
      const rows = Array.from(container.querySelectorAll<HTMLElement>(ROW)).filter((n) => !n.parentElement?.closest(ROW));
      if (rows.length > 250) { partial = true; continue; }
      if (!rows.length && container.children.length && !container.querySelector('[role="status"], [data-testid="no-results"]')) partial = true;
      for (const row of rows) {
        const cells = row.querySelectorAll<HTMLElement>('[data-testid="cell-frame-container"]');
        const target = cells.length === 1 ? cells[0]! : row;
        if (!restore(target, "row", root)) partial = true;
      }
      // Unknown siblings remain covered; do not imply their controls work.
      if (Array.from(container.querySelectorAll('button, [role="button"], a[href]')).some((n) => !n.closest(ROW))) partial = true;
    }
    return partial ? "partial" : "ready";
  }
  function evaluate(active: boolean): DailyDocumentStatus["searchPhase"] {
    clear(); covered = false;
    document.documentElement.dataset.perdeSearchActive = String(active);
    side = document.getElementById("side"); globalInput = null;
    if (!active) { panels.clear(); opening = false; return "off"; }
    // Early global-field failures must not uncover a recycled right panel.
    for (const panel of Array.from(panels)) {
      if (!panel.isConnected || perdeDailyPanels.owns(panel)) panels.delete(panel); else surface(panel);
    }
    if (!side) return !panels.size && !opening && perdeDailyHeader.isWelcome() ? "absent" : "pending";
    const fields = inputs(side);
    if (fields.length !== 1) { surface(side); covered = true; return "blocked"; }
    globalInput = fields[0]!;
    covered = hasQuery(globalInput) || globalInput.contains(document.activeElement) ||
      !!side.querySelector('[data-testid="search-results"], [data-testid="search-history"], [data-testid="recent-searches"]');
    const phases = [classify(side, globalInput, covered)];
    // Retain a known search panel if virtual rendering removes its selectors.
    for (const panel of Array.from(document.querySelectorAll<HTMLElement>(DRAWER))) {
      if (!side.contains(panel) && !perdeDailyPanels.owns(panel) && (opening || inputs(panel).length || panel.matches('[data-testid="search-messages"], [data-testid="conversation-search"]'))) panels.add(panel);
    }
    if (opening && !panels.size) return "pending";
    if (panels.size) opening = false;
    for (const panel of panels) {
      surface(panel);
      const candidates = inputs(panel);
      phases.push(candidates.length === 1 ? classify(panel, candidates[0]!, true) : "blocked");
    }
    return phases.includes("blocked") ? "blocked" : phases.includes("partial") ? "partial" : "ready";
  }
  function onInput(event: Event): boolean {
    const target = event.target;
    if (event.type === "click" && target instanceof Element) {
      const button = target.closest(BUTTON);
      if (!button?.closest("#main > header") || !button.querySelector('[data-icon="search"], [data-icon="wds-ic-search"]')) return false;
      opening = !Array.from(panels).some((p) => p.isConnected);
      return true;
    }
    if (!(target instanceof HTMLElement) || !target.matches(INPUT) || target.closest("footer")) return false;
    if (side?.contains(target)) {
      // Close the surface before native editing or recent-search suggestions.
      if (event.type === "beforeinput" || event.type === "focusin") surface(side);
      return true;
    }
    return !!target.closest(DRAWER) || Array.from(panels).some((p) => p.contains(target));
  }
  function affected(mutations: MutationRecord[]): boolean {
    if (!side?.isConnected || side.id !== "side" || !globalInput?.isConnected) return true;
    return mutations.some((m) => {
      if (side!.contains(m.target) || m.target.contains(side)) return true;
      if (Array.from(panels).some((p) => !p.isConnected || p.contains(m.target) || m.target.contains(p))) return true;
      return Array.from(m.addedNodes).concat(Array.from(m.removedNodes)).some((node) =>
        node instanceof HTMLElement && (node.matches(DRAWER) || !!node.querySelector(DRAWER)));
    });
  }
  return { evaluate, affected, onInput, clear, coversList: () => covered };
})();
