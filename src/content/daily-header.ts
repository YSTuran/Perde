// Classic content-script dependency, loaded before daily.ts. Only text presence
// is inspected; no names, text or image URLs are retained and no internal
// WhatsApp stores are accessed.
const perdeDailyHeader = (() => {
  const TITLE = '[data-testid="conversation-info-header-chat-title"]';
  const PHOTO = 'img, [data-icon^="default-user"], [data-icon^="default-group"], [data-icon^="default-contact"]';
  const INTRO = '[data-icon="intro-md-beta-logo-dark"], [data-icon="intro-md-beta-logo-light"], ' +
    '[data-testid="intro-md-beta-logo-dark"], [data-testid="intro-md-beta-logo-light"], ' +
    '[data-asset-intro-image-light="true"], [data-asset-intro-image-dark="true"]';
  let main: HTMLElement | null = null, header: HTMLElement | null = null;
  let parts = new Set<HTMLElement>();
  function clear(): void {
    header?.removeAttribute("data-perde-header-ready");
    for (const node of parts) node.removeAttribute("data-perde-header-part");
    parts.clear();
  }
  function branch(node: HTMLElement, boundary: HTMLElement): HTMLElement | null {
    let current = node;
    while (current.parentElement && current.parentElement !== boundary) current = current.parentElement;
    return current.parentElement === boundary ? current : null;
  }
  function controls(node: HTMLElement): boolean {
    const buttons = node.matches('button, [role="button"]') ? [node] :
      Array.from(node.querySelectorAll<HTMLElement>('button, [role="button"]'));
    if (!buttons.length || node.querySelector("img, video, canvas, iframe, " + TITLE)) return false;
    if (buttons.some((button) => !button.querySelector("svg, [data-icon]"))) return false;
    // Reject stray text outside actual icon buttons, without keeping its value.
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      if (walker.currentNode.textContent?.trim() &&
        !buttons.some((button) => button.contains(walker.currentNode))) return false;
    }
    return true;
  }
  function evaluate(mask: DailyMasks): DailyDocumentStatus["headerPhase"] {
    clear();
    const active = mask.headerNames || mask.headerAvatars;
    const root = document.documentElement;
    root.dataset.perdeHeaderActive = String(active);
    root.dataset.perdeHeaderNames = String(mask.headerNames);
    root.dataset.perdeHeaderAvatars = String(mask.headerAvatars);
    main = document.getElementById("main"); header = null;
    if (!active) return "off";
    if (!main) {
      // Only an explicit, visible welcome marker proves there is no open chat.
      const intro = document.querySelector<HTMLElement>(INTRO);
      // Perde's own bootstrap curtain sets visibility:hidden on the whole body.
      // Layout presence is still measurable; never wait for our curtain to open
      // before acknowledging the welcome state that permits it to open.
      return intro && intro.getBoundingClientRect().width > 0 &&
        !intro.closest('[hidden], [aria-hidden="true"]') && getComputedStyle(intro).display !== "none" &&
        !document.querySelector(TITLE) ? "absent" : "pending";
    }
    const headers = main.querySelectorAll<HTMLElement>(":scope > header");
    if (headers.length !== 1) return "pending";
    header = headers[0]!;
    if (main.hasAttribute("title") || header.hasAttribute("title") ||
      header.querySelectorAll("*").length > 320 || header.children.length > 12) return "blocked";
    const titles = header.querySelectorAll<HTMLElement>(TITLE);
    if (titles.length !== 1) return "blocked";
    const title = titles[0]!, identity = branch(title, header);
    if (!identity || identity.querySelector("button, video, canvas, iframe")) return "blocked";
    const titleBox = title.getBoundingClientRect();
    const photos = Array.from(header.querySelectorAll<HTMLElement>(PHOTO)).filter((photo) => {
      const rect = photo.getBoundingClientRect();
      return !identity.contains(photo) && rect.width >= 20 && rect.width <= 100 &&
        rect.height >= 20 && rect.height <= 100 && rect.right <= titleBox.left + 4;
    });
    const photoBranches = [...new Set(photos.map((photo) => branch(photo, header!)))];
    if (photoBranches.length !== 1 || !photoBranches[0]) return "blocked";
    const photo = photoBranches[0];
    if (photo === identity || photo.querySelector(TITLE)) return "blocked";
    // A name outside the identity branch is an unknown layout. A tooltip on an
    // unmasked photo can also disclose the contact name.
    const photoText = document.createTreeWalker(photo, NodeFilter.SHOW_TEXT);
    while (photoText.nextNode()) {
      if (photoText.currentNode.textContent?.trim() && !photoText.currentNode.parentElement?.closest("svg")) return "blocked";
    }
    if (mask.headerNames && !mask.headerAvatars &&
      (photo.hasAttribute("title") || photo.querySelector("[title]"))) return "blocked";
    const next = new Map<HTMLElement, string>([[identity, "identity"], [photo, "avatar"]]);
    for (const node of Array.from(header.childNodes)) {
      if (node.nodeType === Node.TEXT_NODE && node.textContent?.trim()) return "blocked";
      if (!(node instanceof HTMLElement) || next.has(node)) continue;
      if (!controls(node)) return "blocked";
      next.set(node, "controls");
    }
    for (const [node, kind] of next) {
      node.setAttribute("data-perde-header-part", kind); parts.add(node);
    }
    header.setAttribute("data-perde-header-ready", "true");
    return "ready";
  }
  function affected(mutations: MutationRecord[]): boolean {
    if (!main?.isConnected || main.id !== "main" || !header?.isConnected) return true;
    return mutations.some((mutation) => header!.contains(mutation.target) || mutation.target === main ||
      Array.from(mutation.addedNodes).concat(Array.from(mutation.removedNodes))
        .some((node) => node === main || node.contains(main) || node === header || node.contains(header)));
  }
  return { evaluate, affected, clear };
})();
