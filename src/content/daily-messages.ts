// Visual-only message masking. Never copy/store message text or media URLs.
const perdeDailyMessages = (() => {
  const REGION = '[data-testid="conversation-panel-messages"]';
  const ROW = '.message-in, .message-out, [data-testid="msg-container"], [role="application"] [role="row"]';
  let main: HTMLElement | null = null, region: HTMLElement | null = null;
  let maskedRows = 0;
  let marks = new Set<HTMLElement>();
  function clear(): void {
    for (const node of marks) node.removeAttribute("data-perde-message");
    marks.clear();
    maskedRows = 0;
  }
  function mark(node: HTMLElement, kind: string): void {
    node.setAttribute("data-perde-message", kind); marks.add(node);
  }
  // These noninteractive dividers stay under the existing CSS cover.
  function isPassiveDivider(node: HTMLElement): boolean {
    return node.matches("div, span, time") && node.matches('[role="separator"], [data-testid="date-divider"]') &&
      !node.matches(ROW + ", [contenteditable]") && !node.querySelector(ROW) &&
      !node.hasAttribute("title") && !node.hasAttribute("tabindex") &&
      Array.from(node.querySelectorAll("*")).every((child) =>
        child.matches("span, time, div") && !child.matches("[role], [title], [tabindex], [contenteditable], [data-testid]"));
  }
  function evaluate(active: boolean): DailyDocumentStatus["messagePhase"] {
    clear();
    document.documentElement.dataset.perdeMessages = String(active);
    main = document.getElementById("main"); region = null;
    if (!active) return "off";
    if (perdeDailyHeader.isWelcome()) return "absent";
    if (!main) return perdeDailyHeader.isWelcome() ? "absent" : "pending";
    region = findRegion(main);
    if (!region) return "pending";
    mark(region, "blocked");
    if (region.closest("[title]")) return "blocked";
    // A visible scroll surface must never contain unclassified direct text.
    if (Array.from(region.childNodes).some((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim())) return "blocked";
    const rows = Array.from(region.querySelectorAll<HTMLElement>(ROW)).filter((node) =>
      !node.parentElement?.closest(ROW) || !region!.contains(node.parentElement.closest(ROW)));
    if (rows.length > 500) return "blocked";
    const recognized = new Set(rows);
    let visited = 0, partial = false;
    // Unclassified branches stay hidden. Inspect structure/text presence only;
    // the CSS masks every descendant, including quotes, senders and link cards.
    function inspect(container: HTMLElement): void {
      if (++visited > 5000) throw new Error("Message structure limit");
      for (const child of Array.from(container.childNodes)) {
        if (child.nodeType === Node.TEXT_NODE && child.textContent?.trim()) partial = true;
        if (!(child instanceof HTMLElement) || recognized.has(child) || child.matches("script, style, template")) continue;
        if (isPassiveDivider(child)) continue;
        if (child.hasAttribute("title")) { partial = true; continue; }
        if (child.querySelector(ROW)) inspect(child);
        else if (child.textContent?.trim() || child.matches("img, svg, video, canvas, iframe") ||
          child.querySelector("img, svg, video, canvas, iframe")) partial = true;
      }
    }
    try { inspect(region); } catch { return "blocked"; }
    for (const row of rows) {
      // Native title tooltips on a wrapper cannot safely be separated.
      let parent = row.parentElement, unsafe = row.hasAttribute("title");
      while (parent && parent !== region) { unsafe ||= parent.hasAttribute("title"); parent = parent.parentElement; }
      if (unsafe) { partial = true; continue; }
      mark(row, "row");
      maskedRows++;
      // Only recognized media leaves are restored; text, emoji images, buttons,
      // captions and tooltips stay hidden. Media opening is intentionally disabled.
      for (const media of Array.from(row.querySelectorAll<HTMLElement>('[data-testid="image-thumb"] img, video'))) mark(media, "media");
    }
    mark(region, "region");
    return partial ? "partial" : "ready";
  }
  function affected(mutations: MutationRecord[]): boolean {
    if (!main?.isConnected || main.id !== "main" || !region?.isConnected) return true;
    return mutations.some((mutation) => region!.contains(mutation.target) || mutation.target.contains(region) ||
      Array.from(mutation.addedNodes).concat(Array.from(mutation.removedNodes))
        .some((node) => node === region || node.contains(region) || node === main || node.contains(main)));
  }
  function findRegion(container: HTMLElement): HTMLElement | null {
    let candidates = container.querySelectorAll<HTMLElement>(REGION);
    if (!candidates.length) candidates = container.querySelectorAll<HTMLElement>('[role="application"]');
    const candidate = candidates.length === 1 ? candidates[0]! : null;
    return candidate && !candidate.closest("header, footer") &&
      !candidate.querySelector("header, footer, [contenteditable=true]") ? candidate : null;
  }
  return { evaluate, affected, clear, findRegion, isPassiveDivider, rowSelector: ROW, hasMaskedRows: () => maskedRows > 0 };
})();
