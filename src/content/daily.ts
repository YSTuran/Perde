(() => {
  const KEY = "perde.daily.settings.v1";
  const root = document.documentElement;
  const ROW = '[role="row"], [role="listitem"], [data-testid^="list-item-"], [data-testid="cell-frame-container"]';
  let settings: DailySettings | null = null;
  let revision = -1, generation = 0, scheduled = false, watching = false;
  // Batch only the affected areas: list/header (1), messages/media (2), composer (4), search (8), info panels (16).
  let scheduledAreas = 0;
  let evaluating: DailyEvaluationArea = "coordinator";
  function inspectArea<T>(area: DailyEvaluationArea, run: () => T): T {
    evaluating = area;
    const value = run();
    evaluating = "coordinator";
    return value;
  }
  let pane: HTMLElement | null = null;
  let marks = new Set<HTMLElement>(), rows = new Set<HTMLElement>();
  let listChecks = { checkedListRows: 0, blockedChatRows: 0, missingAvatar: 0, missingTitle: 0, missingPreview: 0, rowTooltips: 0, unknownBranches: 0 };
  let headerPhase: DailyDocumentStatus["headerPhase"] = "pending";
  let messagePhase: DailyDocumentStatus["messagePhase"] = "pending";
  let mediaPhase: DailyDocumentStatus["mediaPhase"] = "pending";
  let composerPhase: DailyDocumentStatus["composerPhase"] = "pending";
  let searchPhase: DailyDocumentStatus["searchPhase"] = "pending";
  let infoPhase: DailyDocumentStatus["infoPhase"] = "pending";
  let status: DailyDocumentStatus = { version: 7, revision: -1, phase: "pending", rows: 0, blockedRows: 0,
    listPhase: "pending", headerPhase, messagePhase, mediaPhase, composerPhase, searchPhase, infoPhase };
  root.dataset.perdeDailyReady = "false";
  root.dataset.perdeDailyBlocked = "true";

  function valid(value: unknown): value is DailySettings {
    if (!value || typeof value !== "object") return false;
    const v = value as Partial<DailySettings>, m = v.masks;
    return v.schemaVersion === 7 && Number.isSafeInteger(v.revision) && v.revision! >= 0 &&
      ["off", "shared", "custom", "intensive"].includes(v.profile ?? "") && !!m &&
      typeof m.names === "boolean" && typeof m.avatars === "boolean" && typeof m.previews === "boolean" &&
      typeof m.headerNames === "boolean" && typeof m.headerAvatars === "boolean" && typeof m.messageText === "boolean" && typeof m.media === "boolean" && typeof m.composer === "boolean" && typeof m.search === "boolean" && typeof m.infoPanels === "boolean";
  }
  function flags(): DailyMasks {
    if (!settings || settings.profile === "off") return { names: false, avatars: false, previews: false, headerNames: false, headerAvatars: false, messageText: false, media: false, composer: false, search: false, infoPanels: false };
    if (settings.profile === "intensive") return { names: true, avatars: true, previews: true, headerNames: true, headerAvatars: true, messageText: true, media: true, composer: true, search: true, infoPanels: true };
    return settings.profile === "shared" ? { names: true, avatars: true, previews: true, headerNames: true, headerAvatars: true, messageText: false, media: true, composer: false, search: false, infoPanels: false } : settings.masks;
  }
  function cleanup(): void {
    for (const node of marks) node.removeAttribute("data-perde-daily-mask");
    for (const row of rows) row.removeAttribute("data-perde-daily-row");
    marks.clear(); rows.clear();
  }
  function publish(listPhase: DailyDocumentStatus["listPhase"], count = 0, blocked = 0): void {
    const phase = listPhase === "pending" ? "pending"
      : listPhase === "blocked" || headerPhase === "pending" || messagePhase === "pending" || mediaPhase === "pending" || composerPhase === "pending" || searchPhase === "pending" || infoPhase === "pending" ? "blocked"
      : [listPhase, headerPhase, messagePhase, mediaPhase, composerPhase, searchPhase, infoPhase].some((p) => p === "partial" || p === "blocked") ? "partial"
      : listPhase === "off" && headerPhase === "off" && messagePhase === "off" && mediaPhase === "off" && composerPhase === "off" && searchPhase === "off" && infoPhase === "off" ? "off" : "ready";
    status = { version: 7, revision, phase, rows: count, blockedRows: blocked, listPhase, headerPhase, messagePhase, mediaPhase, composerPhase, searchPhase, infoPhase };
    if ((messagePhase === "partial" || mediaPhase === "partial") &&
      (messagePhase !== "partial" || perdeDailyMessages.hasMaskedRows()) &&
      (mediaPhase !== "partial" || perdeDailyMedia.partialRowsOnly())) status.partialRowsOnly = true;
    const issue = perdeDailyHeader.issue();
    if ((headerPhase === "blocked" || headerPhase === "pending" || headerPhase === "partial") && issue) status.headerIssue = issue;
    root.dataset.perdeDailyBlocked = String(phase === "blocked" || phase === "pending");
    root.dataset.perdeDailyReady = String(phase !== "pending");
  }
  function avatar(row: HTMLElement, title: HTMLElement): HTMLElement | null {
    const explicit = row.querySelector<HTMLElement>('[data-testid="cell-frame-avatar"]');
    if (explicit) return explicit;
    const left = title.getBoundingClientRect().left;
    // Only the visual avatar slot before the name; never a message thumbnail or emoji.
    for (const candidate of Array.from(row.querySelectorAll<HTMLElement>('img, [data-icon^="default-user"], [data-icon^="default-group"], [data-icon^="default-contact"]'))) {
      const box = candidate.getBoundingClientRect();
      if (box.width >= 20 && box.width <= 100 && box.height >= 20 && box.height <= 100 && box.right <= left + 4)
        return candidate;
    }
    // Initials and generated avatars may have no image or test id. Accept only
    // a distinct square slot immediately before the verified title.
    const titleBox = title.getBoundingClientRect(), rowBox = row.getBoundingClientRect();
    const slots = Array.from(row.querySelectorAll<HTMLElement>("div, span")).filter((node) => {
      if (node.contains(title) || title.contains(node) || node.matches('button, a, [role="button"], [title]') ||
        node.querySelector('button, a, [role="button"], input, [title], [data-testid="cell-frame-title"], ' +
          '[data-testid="cell-frame-secondary"], [data-testid="cell-frame-label"]')) return false;
      const box = node.getBoundingClientRect();
      return box.width >= 32 && box.width <= 80 && box.height >= 32 && box.height <= 80 &&
        Math.abs(box.width - box.height) <= 4 && box.left >= rowBox.left - 1 &&
        box.right <= titleBox.left + 2 && titleBox.left - box.right <= 32 &&
        box.bottom >= titleBox.top && box.top <= titleBox.bottom;
    });
    const outer = slots.filter((node) => !slots.some((other) => other !== node && other.contains(node)));
    return outer.length === 1 ? outer[0]! : null;
  }
  function evaluate(areas = 31): void {
    scheduled = false;
    const mask = flags();
    // Resolve panel ownership before search/media can restore shared controls.
    if (settings && (areas === 31 || (areas & 16))) {
      infoPhase = inspectArea("info", () => perdeDailyPanels.evaluate(mask.infoPanels));
      areas |= 10;
    }
    if (areas !== 31 && settings) {
      if (areas & 2) {
        messagePhase = inspectArea("messages", () => perdeDailyMessages.evaluate(mask.messageText));
        mediaPhase = inspectArea("media", () => perdeDailyMedia.evaluate(mask.media));
      }
      if (areas & 4) composerPhase = inspectArea("composer", () => perdeDailyComposer.evaluate(mask.composer));
      if (areas & 8) {
        searchPhase = inspectArea("search", () => perdeDailySearch.evaluate(mask.search));
        if ((mask.names || mask.avatars || mask.previews) && ((status.listPhase === "covered") !== perdeDailySearch.coversList())) { evaluate(); return; }
      }
      publish(status.listPhase, status.rows, status.blockedRows); return;
    }
    const listActive = mask.names || mask.avatars || mask.previews;
    listChecks = { checkedListRows: 0, blockedChatRows: 0, missingAvatar: 0, missingTitle: 0, missingPreview: 0, rowTooltips: 0, unknownBranches: 0 };
    const active = listActive || mask.headerNames || mask.headerAvatars || mask.messageText || mask.media || mask.composer || mask.search || mask.infoPanels;
    // Existing list CSS must not hide rows when only header masks are selected.
    root.dataset.perdeDailyActive = String(listActive);
    for (const key of ["names", "avatars", "previews"] as const)
      root.setAttribute("data-perde-daily-" + key, String(mask[key]));
    if (!settings) { headerPhase = "pending"; publish("pending"); return; }
    headerPhase = inspectArea("header", () => perdeDailyHeader.evaluate(mask));
    messagePhase = inspectArea("messages", () => perdeDailyMessages.evaluate(mask.messageText));
    mediaPhase = inspectArea("media", () => perdeDailyMedia.evaluate(mask.media));
    composerPhase = inspectArea("composer", () => perdeDailyComposer.evaluate(mask.composer));
    searchPhase = inspectArea("search", () => perdeDailySearch.evaluate(mask.search));
    if (!active) {
      observer.disconnect(); watching = false; pane = null; cleanup(); publish("off"); return;
    }
    if (!watching) {
      observer.observe(root, { childList: true, subtree: true, attributes: true,
        characterData: true,
        attributeFilter: ["id", "role", "data-testid", "data-icon", "src", "class", "title", "style", "contenteditable", "open", "popover", "aria-modal", "aria-label", "disabled", "data-animate-modal-popup", "download", "hidden", "aria-hidden", "aria-disabled"] });
      watching = true;
    }
    evaluating = "list";
    if (!listActive) { pane = null; cleanup(); publish("off"); return; }
    pane = document.getElementById("pane-side");
    if (perdeDailySearch.coversList()) { cleanup(); publish("covered"); return; }
    if (!pane) { cleanup(); publish("blocked"); return; }
    const candidates = Array.from(pane.querySelectorAll<HTMLElement>(ROW));
    const visibleRows = candidates.filter((row) => {
      const parent = row.parentElement?.closest(ROW);
      return !parent || !pane!.contains(parent);
    });
    if (!visibleRows.length || visibleRows.length > 250) { cleanup(); publish("blocked"); return; }
    // Partition the whole list, not just elements still matching ROW. A recycled
    // or newly introduced branch may lose every selector that used to identify it.
    const recognized = new Set(visibleRows), unknownBranches = new Set<HTMLElement>();
    let visited = 0;
    const inspect = (container: HTMLElement, knownFields: Set<HTMLElement> = new Set()): void => {
      if (++visited > 2000) throw new Error("List structure exceeds the verification limit");
      for (const child of Array.from(container.childNodes)) {
        if (child.nodeType === Node.TEXT_NODE && child.textContent?.trim()) unknownBranches.add(container);
        if (!(child instanceof HTMLElement) || recognized.has(child) || child.matches("script, style, template")) continue;
        if (knownFields.has(child)) continue;
        if (!knownFields.size && perdeDailyMessages.isPassiveDivider(child) && !child.querySelector(ROW)) continue;
        if (Array.from(knownFields).some((field) => child.contains(field)) || child.querySelector(ROW)) inspect(child, knownFields);
        else if (child.textContent?.trim() || child.matches("img, svg, canvas, video, iframe, [title]") ||
          child.querySelector("img, svg, canvas, video, iframe, [title]")) unknownBranches.add(child);
      }
    };
    inspect(pane);
    listChecks.unknownBranches = unknownBranches.size;
    if (unknownBranches.has(pane)) { cleanup(); publish("blocked"); return; }
    const nextMarks = new Set<HTMLElement>(), nextRows = new Set<HTMLElement>();
    const fieldsByRow = new Map<HTMLElement, Set<HTMLElement>>();
    let blocked = 0;
    for (const row of visibleRows) {
      const titles = row.querySelectorAll<HTMLElement>('[data-testid="cell-frame-title"]');
      // Some builds expose a titled name inside the cell without the title test id.
      // Ambiguous names remain blocked, and the usual row checks still apply.
      const fallback = titles.length ? [] : Array.from(row.querySelectorAll<HTMLElement>("span[title]"))
        .filter((node) => !!node.textContent?.trim() && !node.closest('button, [role="button"], [data-testid="cell-frame-secondary"]') &&
          !node.querySelector("img, svg, [title]"));
      const title = titles.length === 1 ? titles[0]! : fallback.length === 1 ? fallback[0]! : null;
      const label = row.querySelector<HTMLElement>('[data-testid="cell-frame-label"]');
      const preview = row.querySelector<HTMLElement>('[data-testid="cell-frame-secondary"]');
      const photo = title ? avatar(row, title) : null;
      listChecks.checkedListRows++;
      if (!title) listChecks.missingTitle++;
      if (mask.avatars && !photo) listChecks.missingAvatar++;
      if (mask.previews && !preview) listChecks.missingPreview++;
      if (row.hasAttribute("title")) listChecks.rowTooltips++;
      const unknown = !title || (mask.previews && !preview) || (mask.avatars && !photo) || row.hasAttribute("title");
      const knownFields = new Set([title, label, preview, photo].filter((node): node is HTMLElement => !!node));
      fieldsByRow.set(row, knownFields);
      inspect(row, knownFields);
      const unknownBranch = unknownBranches.has(row);
      nextRows.add(row);
      row.setAttribute("data-perde-daily-row", unknown || unknownBranch ? "blocked" : "ready");
      if (unknown || unknownBranch) { blocked++; listChecks.blockedChatRows++; continue; }
      const targets: Array<[HTMLElement | null, boolean]> = [[title, mask.names], [label, mask.names],
        [preview, mask.previews], [photo, mask.avatars]];
      for (const [node, selected] of targets) if (node && selected) {
        node.setAttribute("data-perde-daily-mask", "true"); nextMarks.add(node);
      }
    }
    let extraBlocked = 0;
    for (const branch of unknownBranches) {
      branch.setAttribute("data-perde-daily-row", "blocked");
      nextRows.add(branch);
      if (recognized.has(branch)) continue;
      let owner = branch.parentElement;
      while (owner && owner !== pane && !recognized.has(owner)) owner = owner.parentElement;
      // Unclassified decorations inside a verified row stay hidden. Count a
      // separate blocked row only when the branch has no verified owner or
      // contains one of that row's required fields.
      const fields = owner ? fieldsByRow.get(owner) : undefined;
      if (!fields || Array.from(fields).some((field) => branch.contains(field))) {
        blocked++; extraBlocked++;
      }
    }
    listChecks.unknownBranches = unknownBranches.size;
    for (const node of marks) if (!nextMarks.has(node)) node.removeAttribute("data-perde-daily-mask");
    for (const row of rows) if (!nextRows.has(row)) row.removeAttribute("data-perde-daily-row");
    marks = nextMarks; rows = nextRows;
    publish(blocked ? "partial" : "ready", visibleRows.length + extraBlocked, blocked);
  }
  function safeEvaluate(areas = 31): void {
    evaluating = "coordinator";
    perdeDailyHeader.resetWelcome();
    try { evaluate(areas); } catch (error) {
      const diagnostic: DailyEvaluationError = error instanceof Error && error.message === "List structure exceeds the verification limit" ? "list-limit" : evaluating;
      perdeDailyHeader.clear(); perdeDailyMessages.clear(); perdeDailyMedia.clear(); perdeDailyComposer.clear(); perdeDailySearch.clear(); perdeDailyPanels.clear();
      headerPhase = "pending"; messagePhase = "pending"; mediaPhase = "pending"; composerPhase = "pending"; searchPhase = "pending"; infoPhase = "pending"; publish("blocked"); scheduled = false;
      status.evaluationError = diagnostic;
    }
  }
  function schedule(areas: number): void {
    if (scheduled) { scheduledAreas |= areas; return; }
    scheduled = true;
    scheduledAreas = areas;
    // MutationObserver + microtask batching completes before the next paint.
    // CSS also covers new/unclassified rows immediately.
    queueMicrotask(() => safeEvaluate(scheduledAreas));
  }
  const observer = new MutationObserver((mutations) => {
    mutations = mutations.filter((m) => !(m.target instanceof Element &&
      m.target.id === "perde-protection-root" && m.target.parentNode === root));
    if (!mutations.length) return;
    const mask = flags();
    const listChanged = (mask.names || mask.avatars || mask.previews) && (!pane?.isConnected || mutations.some((mutation) => {
      if (pane!.contains(mutation.target)) return true;
      return Array.from(mutation.removedNodes).some((node) => node === pane || node.contains(pane));
    }));
    const headerChanged = (mask.headerNames || mask.headerAvatars) && perdeDailyHeader.affected(mutations);
    if (listChanged || headerChanged) { schedule(31); return; }
    const conversation = (mask.messageText && perdeDailyMessages.affected(mutations)) ||
      (mask.media && perdeDailyMedia.affected(mutations));
    const composer = mask.composer && perdeDailyComposer.affected(mutations);
    const search = mask.search && perdeDailySearch.affected(mutations);
    const info = mask.infoPanels && perdeDailyPanels.affected(mutations);
    if (conversation || composer || search || info) schedule((conversation ? 2 : 0) | (composer ? 4 : 0) | (search ? 8 : 0) | (info ? 16 : 0));
  });
  document.addEventListener("pointermove", (event) => {
    if (flags().media) perdeDailyMedia.onPointerMove(event);
  }, { passive: true });
  for (const event of ["beforeinput", "input", "focusin", "focusout", "click"])
    document.addEventListener(event, (e) => { if (flags().search && perdeDailySearch.onInput(e)) schedule(8); }, true);
  document.addEventListener("click", (e) => { if (flags().infoPanels && perdeDailyPanels.onAction(e)) schedule(16); }, true);
  for (const event of ["fullscreenchange", "toggle"])
    document.addEventListener(event, (e) => {
      if (e.target instanceof Element && e.target.id === "perde-protection-root" && e.target.parentNode === root) return;
      const m = flags(); if (m.media || m.infoPanels) schedule((m.media ? 2 : 0) | (m.infoPanels ? 16 : 0));
    }, true);
  function apply(value: unknown): boolean {
    if (!valid(value)) { settings = null; publish("pending"); return false; }
    if (value.revision < revision) return true;
    revision = value.revision;
    settings = { schemaVersion: 7, revision, profile: value.profile,
      masks: { names: value.masks.names, avatars: value.masks.avatars, previews: value.masks.previews,
        headerNames: value.masks.headerNames, headerAvatars: value.masks.headerAvatars, messageText: value.masks.messageText, media: value.masks.media, composer: value.masks.composer, search: value.masks.search, infoPanels: value.masks.infoPanels } };
    safeEvaluate(); return true;
  }
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !(KEY in changes)) return;
    generation++;
    // Missing/corrupt settings do not reveal a previously protected page.
    apply(changes[KEY]?.newValue);
  });
  chrome.runtime.onMessage.addListener((message: unknown, sender, respond) => {
    if (sender.id !== chrome.runtime.id || !message || typeof message !== "object" || !("kind" in message)) return false;
    if (message.kind === "GET_DAILY_STRUCTURE") {
      const selectors: Record<Exclude<keyof DailyStructure, keyof typeof listChecks | keyof ReturnType<typeof perdeDailyMedia.hoverDetails> | "welcomeRecognized" | "blockedRows" | "headerAvatarCandidates">, string> = {
        main: "#main", directHeader: "#main > header", nestedHeader: "#main header",
        headerTitle: '#main header [data-testid="conversation-info-header-chat-title"]',
        alternateTitle: '#main header [data-testid="chat-title"]', titledHeader: "#main header [title]",
        pane: "#pane-side", roleRows: '#pane-side :is([role="row"], [role="listitem"])',
        cellRows: '#pane-side [data-testid="cell-frame-container"]', listRows: '#pane-side [data-testid^="list-item-"]',
        cellTitles: '#pane-side [data-testid="cell-frame-title"]', previews: '#pane-side [data-testid="cell-frame-secondary"]',
        maskedMessageRows: '#main [data-perde-message="row"]',
        maskedMediaRows: '#main [data-perde-media="masked"]', plainMediaRows: '#main [data-perde-media="text"]',
        messageRegion: '#main [data-testid="conversation-panel-messages"]',
        messageRows: "#main :is(.message-in, .message-out)", footer: "#main footer",
        messageContainers: '#main [data-testid="msg-container"]',
        messageRoleRows: '#main [role="application"] [role="row"]',
        messageTextFields: '#main :is([data-testid="msg-text"], .selectable-text)',
        sendIcons: '#main footer :is([data-icon="send"], [data-icon="wds-ic-send-filled"], [data-testid="send"])',
        micIcons: '#main footer :is([data-icon="ptt"], [data-icon="microphone"], [data-icon="wds-ic-mic-filled"])',
        infoDrawers: ':is([data-testid="drawer-right"], [data-testid="chat-info-drawer"], [data-testid="contact-info-drawer"], [data-testid="group-info-drawer"])',
        editors: '#main :is([contenteditable="true"], [contenteditable="plaintext-only"])',
        dialogs: ':is([role="dialog"], dialog[open], [aria-modal="true"]):not(#perde-protection-root)',
      };
      const dailyStructure = { ...Object.fromEntries(Object.entries(selectors).map(([key, selector]) =>
        [key, Math.min(99, document.querySelectorAll(selector).length)])),
        ...Object.fromEntries(Object.entries(listChecks).map(([key, count]) => [key, Math.min(99, count)])),
        ...perdeDailyMedia.hoverDetails(),
        headerAvatarCandidates: Math.min(99, perdeDailyHeader.avatarCandidates()),
        welcomeRecognized: Number(perdeDailyWelcome()), blockedRows: Math.min(99, status.blockedRows),
      } as DailyStructure;
      respond({ ok: true, dailyStructure } satisfies RuntimeReply);
      return false;
    }
    if (message.kind === "APPLY_DAILY_SETTINGS") {
      generation++;
      if (!apply("settings" in message ? message.settings : undefined)) {
        respond({ ok: false, error: "Günlük ayarlar doğrulanamadı." }); return false;
      }
    } else if (message.kind !== "GET_DAILY_DOCUMENT") return false;
    else if (status.phase !== "pending") safeEvaluate();
    respond({ ok: true, dailyDocument: { ...status } } satisfies RuntimeReply);
    return false;
  });
  const started = generation;
  void (async () => {
    // A current local profile can be validated without waking the worker.
    // Legacy or missing values still go through the worker's migration path.
    try {
      const stored: unknown = (await chrome.storage.local.get(KEY))[KEY];
      if (started !== generation) return;
      if (valid(stored)) { apply(stored); return; }
    } catch { /* Storage may be restricted. */ }
    const reply: RuntimeReply = await chrome.runtime.sendMessage({ kind: "GET_DAILY_SETTINGS" } satisfies RuntimeRequest);
    if (started === generation && reply?.ok && "dailySettings" in reply) apply(reply.dailySettings);
  })().catch(() => { /* Keep the bootstrap curtain until settings can be verified. */ });
})();
