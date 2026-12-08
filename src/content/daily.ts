(() => {
  const KEY = "perde.daily.settings.v1";
  const root = document.documentElement;
  const ROW = '[role="row"], [role="listitem"], [data-testid^="list-item-"]';
  let settings: DailySettings | null = null;
  let revision = -1, generation = 0, scheduled = false, watching = false;
  let pane: HTMLElement | null = null;
  let marks = new Set<HTMLElement>(), rows = new Set<HTMLElement>();
  let status: DailyDocumentStatus = { version: 1, revision: -1, phase: "pending", rows: 0, blockedRows: 0 };
  root.dataset.perdeDailyReady = "false";
  root.dataset.perdeDailyBlocked = "true";

  function valid(value: unknown): value is DailySettings {
    if (!value || typeof value !== "object") return false;
    const v = value as Partial<DailySettings>, m = v.masks;
    return v.schemaVersion === 1 && Number.isSafeInteger(v.revision) && v.revision! >= 0 &&
      ["off", "shared", "custom"].includes(v.profile ?? "") && !!m &&
      typeof m.names === "boolean" && typeof m.avatars === "boolean" && typeof m.previews === "boolean";
  }
  function flags(): DailyMasks {
    if (!settings || settings.profile === "off") return { names: false, avatars: false, previews: false };
    return settings.profile === "shared" ? { names: true, avatars: true, previews: true } : settings.masks;
  }
  function cleanup(): void {
    for (const node of marks) node.removeAttribute("data-perde-daily-mask");
    for (const row of rows) row.removeAttribute("data-perde-daily-row");
    marks.clear(); rows.clear();
  }
  function publish(phase: DailyDocumentStatus["phase"], count = 0, blocked = 0): void {
    status = { version: 1, revision, phase, rows: count, blockedRows: blocked };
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
    return null;
  }
  function evaluate(): void {
    scheduled = false;
    const mask = flags();
    const active = mask.names || mask.avatars || mask.previews;
    root.dataset.perdeDailyActive = String(active);
    for (const key of ["names", "avatars", "previews"] as const)
      root.setAttribute("data-perde-daily-" + key, String(mask[key]));
    if (!settings) { publish("pending"); return; }
    if (!active) {
      observer.disconnect(); watching = false; pane = null; cleanup(); publish("off"); return;
    }
    if (!watching) {
      observer.observe(root, { childList: true, subtree: true, attributes: true,
        attributeFilter: ["id", "role", "data-testid", "src", "class", "title"] });
      watching = true;
    }
    pane = document.getElementById("pane-side");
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
    const inspect = (container: HTMLElement): void => {
      if (++visited > 2000) throw new Error("List structure exceeds the verification limit");
      for (const child of Array.from(container.childNodes)) {
        if (child.nodeType === Node.TEXT_NODE && child.textContent?.trim()) unknownBranches.add(container);
        if (!(child instanceof HTMLElement) || recognized.has(child) || child.matches("script, style, template")) continue;
        if (child.querySelector(ROW)) inspect(child);
        else if (child.textContent?.trim() || child.matches("img, svg, canvas, video, iframe, [title]") ||
          child.querySelector("img, svg, canvas, video, iframe, [title]")) unknownBranches.add(child);
      }
    };
    inspect(pane);
    if (unknownBranches.has(pane)) { cleanup(); publish("blocked"); return; }
    const nextMarks = new Set<HTMLElement>(), nextRows = new Set<HTMLElement>();
    let blocked = 0;
    for (const row of visibleRows) {
      const titles = row.querySelectorAll<HTMLElement>('[data-testid="cell-frame-title"]');
      const title = titles.length === 1 ? titles[0]! : null;
      const preview = row.querySelector<HTMLElement>('[data-testid="cell-frame-secondary"]');
      const photo = title && mask.avatars ? avatar(row, title) : null;
      const unknown = !title || (mask.previews && !preview) || (mask.avatars && !photo) || row.hasAttribute("title");
      nextRows.add(row);
      row.setAttribute("data-perde-daily-row", unknown ? "blocked" : "ready");
      if (unknown) { blocked++; continue; }
      const label = row.querySelector<HTMLElement>('[data-testid="cell-frame-label"]');
      const targets: Array<[HTMLElement | null, boolean]> = [[title, mask.names], [label, mask.names],
        [preview, mask.previews], [photo, mask.avatars]];
      for (const [node, selected] of targets) if (node && selected) {
        node.setAttribute("data-perde-daily-mask", "true"); nextMarks.add(node);
      }
    }
    for (const branch of unknownBranches) {
      branch.setAttribute("data-perde-daily-row", "blocked");
      nextRows.add(branch); blocked++;
    }
    for (const node of marks) if (!nextMarks.has(node)) node.removeAttribute("data-perde-daily-mask");
    for (const row of rows) if (!nextRows.has(row)) row.removeAttribute("data-perde-daily-row");
    marks = nextMarks; rows = nextRows;
    publish(blocked ? "partial" : "ready", visibleRows.length + unknownBranches.size, blocked);
  }
  function safeEvaluate(): void {
    try { evaluate(); } catch { publish("blocked"); scheduled = false; }
  }
  function schedule(): void {
    if (scheduled) return;
    scheduled = true;
    // MutationObserver + microtask batching completes before the next paint.
    // CSS also covers new/unclassified rows immediately.
    queueMicrotask(safeEvaluate);
  }
  const observer = new MutationObserver((mutations) => {
    if (!pane?.isConnected || mutations.some((mutation) => {
      if (pane!.contains(mutation.target)) return true;
      return Array.from(mutation.removedNodes).some((node) => node === pane || node.contains(pane));
    })) schedule();
  });
  function apply(value: unknown): boolean {
    if (!valid(value)) { settings = null; publish("pending"); return false; }
    if (value.revision < revision) return true;
    revision = value.revision;
    settings = { schemaVersion: 1, revision, profile: value.profile,
      masks: { names: value.masks.names, avatars: value.masks.avatars, previews: value.masks.previews } };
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
  void chrome.runtime.sendMessage({ kind: "GET_DAILY_SETTINGS" } satisfies RuntimeRequest).then((reply: RuntimeReply) => {
    if (started !== generation) return;
    if (reply?.ok && "dailySettings" in reply) apply(reply.dailySettings);
  }).catch(() => { /* Keep the bootstrap curtain until settings can be verified. */ });
})();
