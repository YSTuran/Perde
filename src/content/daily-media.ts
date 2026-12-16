// Visual-only protection. No media bytes, filenames, URLs or message text leave the page.
const perdeDailyMedia = (() => {
  const ROW = perdeDailyMessages.rowSelector;
  // Keep the synchronous CSS guard in media.css in sync with this selector.
  const MEDIA = 'img:not(.emoji):not([data-testid="emoji"]), video, audio, canvas, object, embed, iframe, svg image, ' +
    '[data-testid="image-thumb"], [data-testid="video-thumb"], [data-testid="sticker-container"], ' +
    '[data-testid="animated-sticker"], [data-testid="document-thumb"], [data-testid="document-message"], ' +
    '[data-testid="audio-player"], [data-icon^="document"], [data-icon="audio-play"], [data-icon="ptt"], ' +
    '[data-icon="gif"], [download], [style*="url(" i]';
  const VIEW = '[data-testid="media-viewer-container"], [data-testid="media-viewer"], [data-testid="media-modal"], ' +
    '[role="dialog"], [aria-modal="true"], dialog[open], [data-animate-modal-popup], :popover-open, :fullscreen';
  // CSS gradients describe colours, while URL/image functions can contain media.
  // Every top-level layer must be a gradient before a background is considered decorative.
  function isDecorativeGradient(value: string): boolean {
    if (!value || value === "none" || /\b(?:url|image|image-set|cross-fade|element|paint)\s*\(/i.test(value)) return false;
    let depth = 0, start = 0;
    const layers: string[] = [];
    for (let index = 0; index < value.length; index++) {
      const char = value[index];
      if (char === "(") depth++;
      else if (char === ")") { if (--depth < 0) return false; }
      else if (char === "," && depth === 0) { layers.push(value.slice(start, index).trim()); start = index + 1; }
    }
    layers.push(value.slice(start).trim());
    return depth === 0 && layers.every((layer) =>
      /^(?:repeating-)?(?:linear|radial|conic)-gradient\(/i.test(layer));
  }
  function hasMediaBackground(node: Element): boolean {
    const background = getComputedStyle(node).backgroundImage;
    return background !== "none" && !isDecorativeGradient(background);
  }
  let region: HTMLElement | null = null;
  let hoveredRow: HTMLElement | null = null;
  let hoverDetails = { hoverSamples: 0, hoverImages: 0, hoverImagesInButtons: 0,
    hoverImageThumbs: 0, hoverOtherMedia: 0, hoverBackgrounds: 0, hoverGradientBackgrounds: 0, hoverMediaBackgrounds: 0,
    hoverInlineUrls: 0, hoverTitles: 0, hoverRowsMarkedMedia: 0 };
  function sampleHoveredRow(row: HTMLElement): void {
    const all = [row, ...Array.from(row.querySelectorAll<HTMLElement>("*"))];
    if (all.length > 5000) return;
    const images = all.filter((node) => node.matches('img:not(.emoji):not([data-testid="emoji"])'));
    const counts = {
      hoverImages: images.length,
      hoverImagesInButtons: images.filter((node) => !!node.closest('button, [role="button"]')).length,
      hoverImageThumbs: all.filter((node) => node.matches('[data-testid="image-thumb"], [data-testid="video-thumb"]')).length,
      hoverOtherMedia: all.filter((node) => node.matches('video, audio, canvas, object, embed, iframe, svg image, [data-testid="sticker-container"], [data-testid="animated-sticker"], [data-testid="document-thumb"], [data-testid="document-message"], [data-testid="audio-player"], [data-icon^="document"], [data-icon="audio-play"], [data-icon="ptt"], [data-icon="gif"], [download]')).length,
      hoverBackgrounds: all.filter((node) => getComputedStyle(node).backgroundImage !== "none").length,
      hoverGradientBackgrounds: all.filter((node) => isDecorativeGradient(getComputedStyle(node).backgroundImage)).length,
      hoverMediaBackgrounds: all.filter(hasMediaBackground).length,
      hoverInlineUrls: all.filter((node) => node.matches('[style*="url(" i]')).length,
      hoverTitles: all.filter((node) => node.hasAttribute("title")).length + Number(!!row.parentElement?.closest("[title]")),
      hoverRowsMarkedMedia: Number(row.dataset.perdeMedia === "masked"),
    };
    hoverDetails.hoverSamples = Math.min(99, hoverDetails.hoverSamples + 1);
    for (const key of Object.keys(counts) as Array<keyof typeof counts>)
      hoverDetails[key] = Math.min(99, Math.max(hoverDetails[key], counts[key]));
  }
  function onPointerMove(event: PointerEvent): void {
    if (!region?.isConnected || document.documentElement.dataset.perdeMediaActive !== "true") return;
    let target = event.target instanceof Element ? event.target.closest<HTMLElement>(ROW) : null;
    if (!target || !region.contains(target)) return;
    for (let parent = target.parentElement?.closest<HTMLElement>(ROW);
      parent && region.contains(parent); parent = target.parentElement?.closest<HTMLElement>(ROW)) target = parent;
    if (target === hoveredRow) return;
    hoveredRow = target;
    hoverDetails = { hoverSamples: 0, hoverImages: 0, hoverImagesInButtons: 0, hoverImageThumbs: 0,
      hoverOtherMedia: 0, hoverBackgrounds: 0, hoverGradientBackgrounds: 0, hoverMediaBackgrounds: 0,
      hoverInlineUrls: 0, hoverTitles: 0, hoverRowsMarkedMedia: 0 };
    sampleHoveredRow(target);
  }
  const marks = new Set<HTMLElement>(), closes = new Set<HTMLElement>();
  let partialRowsOnly = false;
  const protectedViewers = new Set<HTMLElement>();
  function clear(): void {
    for (const node of marks) node.removeAttribute("data-perde-media");
    for (const node of closes) node.removeAttribute("data-perde-media-close");
    marks.clear(); closes.clear();
    partialRowsOnly = false;
  }
  function mark(node: HTMLElement, kind: string): void {
    node.setAttribute("data-perde-media", kind); marks.add(node);
  }
  function viewers(): { count: number; partial: boolean } {
    let partial = false;
    for (const view of protectedViewers) if (!view.isConnected || perdeDailyPanels.owns(view) || !view.getClientRects().length ||
      getComputedStyle(view).display === "none") protectedViewers.delete(view);
    const candidates = [...new Set([...protectedViewers, ...Array.from(document.body?.querySelectorAll<HTMLElement>(VIEW) ?? [])])];
    const outer = candidates.filter((view) => {
      if (perdeDailyPanels.owns(view) || candidates.some((other) => other !== view && other.contains(view)) ||
        view.closest('[hidden], [aria-hidden="true"]') || getComputedStyle(view).display === "none") return false;
      const r = view.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && r.right > 0 && r.bottom > 0 && r.left < innerWidth && r.top < innerHeight;
    });
    // Retain the cover on previously detected viewers while they move offscreen.
    for (const view of protectedViewers) mark(view, "viewer");
    // Retain covers even if a recycled viewer lost its selectors and the limit is reached.
    for (const view of outer) { mark(view, "viewer"); protectedViewers.add(view); }
    if (outer.length > 20) return { count: outer.length, partial: true };
    for (const view of outer) {
      if (!view.matches(VIEW)) partial = true;
      // Only restore a known dismissal control, as a blank button with our own ×.
      const buttons = Array.from(view.querySelectorAll<HTMLElement>('button, [role="button"]')).filter((button) =>
        button.querySelector('[data-icon="x"], [data-icon="x-viewer"]') ||
        ["close", "kapat"].includes((button.getAttribute("aria-label") ?? "").trim().toLowerCase()));
      const close = buttons.length === 1 ? buttons[0]! : null;
      const tooltip = close?.closest("[title]")?.getAttribute("title")?.trim().toLowerCase();
      if (!close || (tooltip && !["close", "kapat"].includes(tooltip)) ||
        close.matches("[disabled], [aria-disabled=true]") || close.querySelector("img, video, [download]")) {
        partial = true; continue;
      }
      close.setAttribute("data-perde-media-close", "true"); closes.add(close);
    }
    return { count: outer.length, partial };
  }
  function evaluate(active: boolean): DailyDocumentStatus["mediaPhase"] {
    clear(); region = null;
    document.documentElement.dataset.perdeMediaActive = String(active);
    if (!active) { protectedViewers.clear(); return "off"; }
    const viewer = viewers(), main = document.getElementById("main");
    if (!viewer.count && perdeDailyHeader.isWelcome()) return "absent";
    if (!main) return viewer.count ? (viewer.partial ? "partial" : "ready")
      : perdeDailyHeader.isWelcome() ? "absent" : "pending";
    region = perdeDailyMessages.findRegion(main);
    if (!region) return "pending";
    mark(region, "blocked");
    if (region.closest("[title]") || Array.from(region.childNodes).some((n) =>
      n.nodeType === Node.TEXT_NODE && n.textContent?.trim())) return "blocked";
    const rows = Array.from(region.querySelectorAll<HTMLElement>(ROW)).filter((row) =>
      !perdeDailyPanels.owns(row) && !Array.from(protectedViewers).some((view) => view.contains(row)) &&
      (!row.parentElement?.closest(ROW) || !region!.contains(row.parentElement.closest(ROW))));
    if (rows.length > 500) return "blocked";
    const recognized = new Set(rows);
    let partial = viewer.partial, visited = 0;
    function inspect(node: HTMLElement): void {
      if (++visited > 5000) throw new Error("Media structure limit");
      for (const child of Array.from(node.childNodes)) {
        if (child.nodeType === Node.TEXT_NODE && child.textContent?.trim()) partial = true;
        if (!(child instanceof HTMLElement) || recognized.has(child) || protectedViewers.has(child) || perdeDailyPanels.owns(child) ||
          child.matches("script, style, template")) continue;
        if (perdeDailyMessages.isPassiveDivider(child)) continue;
        if (child.querySelector(ROW)) inspect(child);
        else if (child.textContent?.trim() || child.matches(MEDIA) || child.querySelector(MEDIA)) partial = true;
      }
    }
    try {
      inspect(region);
      for (const row of rows) {
        const nodes = [row, ...Array.from(row.querySelectorAll<HTMLElement>("*"))];
        visited += nodes.length;
        if (visited > 5000) return "blocked";
        // Background media can be class-based. Only inspect the bounded conversation.
        const media = row.matches(MEDIA) || !!row.querySelector(MEDIA) ||
          nodes.some(hasMediaBackground);
        const tooltip = !!row.closest("[title]") || !!row.querySelector("[title]");
        if (media) mark(row, "masked");
        else if (!tooltip && row.querySelector('.selectable-text, [data-testid="msg-text"]')) mark(row, "text");
        else partial = true; // An unknown row never becomes visible by default.
        if (row === hoveredRow) sampleHoveredRow(row);
      }
    } catch { return "blocked"; }
    partialRowsOnly = partial && !viewer.partial && rows.some((row) => marks.has(row));
    mark(region, "region");
    return partial ? "partial" : "ready";
  }
  function affected(mutations: MutationRecord[]): boolean {
    if (!region?.isConnected) return true;
    return mutations.some((m) => {
      if (region!.contains(m.target)) return true;
      if (Array.from(protectedViewers).some((view) => view.contains(m.target) || m.target.contains(view))) return true;
      if (m.target instanceof Element && (m.target.contains(region) || m.target.closest(VIEW))) return true;
      return Array.from(m.addedNodes).concat(Array.from(m.removedNodes)).some((node) => node instanceof Element &&
        (node === region || node.contains(region) || node.matches(VIEW) || !!node.querySelector(VIEW)));
    });
  }
  return { evaluate, affected, clear, onPointerMove, hoverDetails: () => ({ ...hoverDetails }), partialRowsOnly: () => partialRowsOnly };
})();
