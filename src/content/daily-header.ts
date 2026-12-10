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
  let issue: HeaderIssue | undefined;
  function fail(code: HeaderIssue): "blocked" { issue = code; return "blocked"; }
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
    if (buttons.some((button) => !button.matches("svg, [data-icon]") && !button.querySelector("svg, [data-icon]"))) return false;
    // Reject stray text outside actual icon buttons, without keeping its value.
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      if (walker.currentNode.textContent?.trim() &&
        !buttons.some((button) => button.contains(walker.currentNode))) return false;
    }
    return true;
  }
  function findTitles(container: HTMLElement): HTMLElement[] {
    const exact = Array.from(container.querySelectorAll<HTMLElement>(TITLE));
    if (exact.length) return exact;
    // Some builds omit test IDs. Require an actual titled text span, never a
    // button label or an arbitrary first span. Ambiguity still fails closed.
    return Array.from(container.querySelectorAll<HTMLElement>("span[title]")).filter((node) => {
      if (!node.textContent?.trim() || node.closest("svg") || node.querySelector("svg, [data-icon]")) return false;
      const button = node.closest<HTMLElement>('button, [role="button"]');
      return !button || !controls(button);
    }).filter((node, _index, all) => !all.some((other) => other !== node && node.contains(other)));
  }
  function commonParent(a: HTMLElement, b: HTMLElement, boundary: HTMLElement): HTMLElement | null {
    let parent = a.parentElement;
    while (parent && boundary.contains(parent)) {
      if (parent.contains(b)) return parent;
      parent = parent.parentElement;
    }
    return null;
  }
  function evaluate(mask: DailyMasks): DailyDocumentStatus["headerPhase"] {
    clear();
    issue = undefined;
    const active = mask.headerNames || mask.headerAvatars;
    const root = document.documentElement;
    root.dataset.perdeHeaderActive = String(active);
    root.dataset.perdeHeaderNames = String(mask.headerNames);
    root.dataset.perdeHeaderAvatars = String(mask.headerAvatars);
    main = document.getElementById("main"); header = null;
    if (!active) return "off";
    if (!main) {
      // Only an explicit, visible welcome marker proves there is no open chat.
      // Perde's own bootstrap curtain sets visibility:hidden on the whole body.
      // Layout presence is still measurable; never wait for our curtain to open
      // before acknowledging the welcome state that permits it to open.
      const absent = isWelcome();
      if (!absent) issue = "root";
      return absent ? "absent" : "pending";
    }
    const headers = main.querySelectorAll<HTMLElement>(":scope > header");
    if (headers.length !== 1) { issue = "root"; return "pending"; }
    header = headers[0]!;
    if (main.hasAttribute("title") || header.hasAttribute("title")) return fail("tooltip");
    if (header.querySelectorAll("*").length > 320 || header.children.length > 12) return fail("limit");
    const titles = findTitles(header);
    if (titles.length !== 1) return fail("title");
    const title = titles[0]!;
    const titleBox = title.getBoundingClientRect();
    const photos = Array.from(header.querySelectorAll<HTMLElement>(PHOTO)).filter((photo) => {
      const rect = photo.getBoundingClientRect();
      return !title.contains(photo) && !photo.contains(title) && rect.width >= 20 && rect.width <= 100 &&
        rect.height >= 20 && rect.height <= 100 && rect.right <= titleBox.left + 4;
    });
    const anchors = photos.filter((node) => !photos.some((other) => other !== node && other.contains(node)));
    if (anchors.length !== 1) return fail("avatar");
    const anchor = anchors[0]!, boundary = commonParent(title, anchor, header);
    if (!boundary) return fail("layout");
    const identity = branch(title, boundary), photo = branch(anchor, boundary);
    if (!identity || !photo || photo === identity || identity.querySelector("video, canvas, iframe")) return fail("layout");
    // Contact-info buttons may wrap the title. Reject only unrelated controls
    // inside that branch, not the button containing the identity itself.
    if (Array.from(identity.querySelectorAll<HTMLElement>('button, [role="button"]'))
      .some((button) => !button.contains(title) && controls(button))) return fail("layout");
    // A name outside the identity branch is an unknown layout. A tooltip on an
    // unmasked photo can also disclose the contact name.
    const photoText = document.createTreeWalker(photo, NodeFilter.SHOW_TEXT);
    while (photoText.nextNode()) {
      if (photoText.currentNode.textContent?.trim() && !photoText.currentNode.parentElement?.closest("svg")) return fail("layout");
    }
    if (mask.headerNames && !mask.headerAvatars &&
      (photo.hasAttribute("title") || photo.querySelector("[title]"))) return fail("tooltip");
    const next = new Map<HTMLElement, string>([[identity, "identity"], [photo, "avatar"]]);
    // Verify leaves independently. A new auxiliary control must not discard
    // already identified identity/avatar masks, nor reveal an unknown sibling.
    let partial = false;
    const blockExtra = (node: HTMLElement): void => {
      next.set(node, "blocked"); partial = true;
    };
    function partition(container: HTMLElement, depth = 0): HeaderIssue | undefined {
      if (depth > 12) return "limit";
      for (const node of Array.from(container.childNodes)) {
        // Text outside verified leaves inherits the hidden wrapper visibility.
        if (node.nodeType === Node.TEXT_NODE && node.textContent?.trim()) partial = true;
        if (!(node instanceof HTMLElement)) {
          if (node instanceof Element) partial = true; // e.g. a standalone SVG
          continue;
        }
        if (next.has(node)) continue;
        if (node.matches("script, style, template")) continue;
        if (node.contains(identity) || node.contains(photo)) {
          if (node.hasAttribute("title")) return "tooltip";
          const error = partition(node, depth + 1);
          if (error) return error;
        } else if (node.matches('button, [role="button"]')) {
          if (controls(node)) next.set(node, "controls");
          else blockExtra(node);
        } else if (node.matches("img, video, canvas, iframe, object, embed, [title]") ||
          node.shadowRoot || node.localName.includes("-")) blockExtra(node);
        else {
          const error = partition(node, depth + 1);
          if (error) return error;
        }
      }
      return undefined;
    }
    const partitionIssue = partition(header);
    if (partitionIssue) return fail(partitionIssue);
    for (const [node, kind] of next) {
      node.setAttribute("data-perde-header-part", kind); parts.add(node);
    }
    header.setAttribute("data-perde-header-ready", "true");
    if (partial) { issue = "controls"; return "partial"; }
    return "ready";
  }
  function affected(mutations: MutationRecord[]): boolean {
    if (!main?.isConnected || main.id !== "main" || !header?.isConnected) return true;
    return mutations.some((mutation) => header!.contains(mutation.target) || mutation.target === main ||
      Array.from(mutation.addedNodes).concat(Array.from(mutation.removedNodes))
        .some((node) => node === main || node.contains(main) || node === header || node.contains(header)));
  }
  function isWelcome(): boolean {
    const intro = document.querySelector<HTMLElement>(INTRO);
    return !document.getElementById("main") && !!intro && intro.getBoundingClientRect().width > 0 &&
      !intro.closest('[hidden], [aria-hidden="true"]') && getComputedStyle(intro).display !== "none" &&
      !document.querySelector(TITLE);
  }
  return { evaluate, affected, clear, isWelcome, issue: () => issue };
})();
