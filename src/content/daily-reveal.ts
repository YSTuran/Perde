// A user-held, local preview. The original WhatsApp nodes stay masked.
(() => {
  const ct = (source: string): string => globalThis.perdeLanguage?.text(source) ?? source;
  const root = document.documentElement;
  const host = document.createElement("div");
  host.id = "perde-reveal-root";
  host.style.cssText = "all:initial;position:fixed;inset:0;pointer-events:none;z-index:2147483645";
  const shadow = host.attachShadow({ mode: "closed" });
  const style = document.createElement("style");
  style.textContent = `
      :host { all: initial; }
      * { box-sizing: border-box; }
      button { font: 600 13px system-ui; cursor: pointer; border: 1px solid #829e91;
        border-radius: 8px; padding: 8px 11px; background: #23463c; color: #fff; }
      button:focus-visible { outline: 3px solid #79dfac; outline-offset: 2px; }
      button:disabled { opacity: .55; cursor: default; }
      #launcher, #panel { position: fixed; right: 14px; bottom: 14px; z-index: 2147483645; pointer-events: auto;
        font: 13px/1.45 system-ui; color: #fffcf6; }
      #panel { width: min(330px, calc(100vw - 28px)); background: #18322d;
        border: 1px solid #829e91; border-radius: 12px; padding: 12px;
        box-shadow: 0 4px 20px #0005; }
      #panel[hidden], #preview[hidden], #mark[hidden], #launcher[hidden] { display: none; }
      #actions { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 8px; }
      #hint { margin: 5px 0; color: #d1e3d9; }
      #preview { margin-top: 9px; padding: 8px; background: #23463c; border-radius: 7px;
        max-height: 32vh; overflow: auto; white-space: pre-wrap; overflow-wrap: anywhere; }
      canvas { display: block; max-width: 100%; max-height: 22vh; margin: auto; }
      #mark { position: fixed; pointer-events: none; z-index: 2147483644;
        border: 2px solid #79dfac; border-radius: 5px; }
  `;
  shadow.append(style);
  const captions = new Map<HTMLElement, string>();
  function make(tag: string, id: string, text = "", hidden = false): HTMLElement {
    const node = document.createElement(tag);
    if (text) captions.set(node, text);
    node.id = id; node.textContent = ct(text); node.hidden = hidden;
    if (node instanceof HTMLButtonElement) node.type = "button";
    return node;
  }
  const panelNode = make("section", "panel", "", true);
  panelNode.setAttribute("aria-label", ct("Geçici gösterim"));
  const actions = make("div", "actions");
  actions.append(make("button", "prev", "Önceki"), make("button", "next", "Sonraki"),
    make("button", "hold", "Basılı tut"), make("button", "close", "Kapat"));
  panelNode.append(make("strong", "label", "Öğe seçin"),
    make("p", "hint", "İşaretli alanın üzerine gelin veya önceki ve sonraki düğmelerini kullanın."),
    actions, make("div", "preview", "", true));
  shadow.append(make("button", "launcher", "Geçici göster"), make("div", "mark", "", true), panelNode);
  const get = <T extends HTMLElement>(id: string): T => shadow.getElementById(id) as T;
  const launcher = get<HTMLButtonElement>("launcher"), panel = get("panel");
  const label = get("label"), hint = get("hint"), mark = get("mark"), preview = get("preview");
  const hold = get<HTMLButtonElement>("hold"), prev = get<HTMLButtonElement>("prev"), next = get<HTMLButtonElement>("next");
  type Item = { node: HTMLElement; label: string; picture: boolean };
  const selectors = '[data-perde-daily-mask="true"], [data-perde-header-part="identity"], ' +
    '[data-perde-header-part="avatar"], [data-perde-message="row"], [data-perde-media="masked"], ' +
    '[data-perde-composer="editor"], [data-perde-search-part="input"], ' +
    '[data-perde-search-part="row"], [data-perde-info-surface="true"] span, [data-perde-info-surface="true"] img';
  let open = false, hoverEnabled = false, selected: Item | null = null, showing = false;
  let timer: ReturnType<typeof setTimeout> | undefined, dwell: ReturnType<typeof setTimeout> | undefined;
  let hoverItem: Item | null = null, frame = 0, pointerX = 0, pointerY = 0;

  function allowed(): boolean {
    const d = root.dataset;
    const active = [d.perdeDailyActive, d.perdeHeaderActive, d.perdeMessages, d.perdeMediaActive,
      d.perdeComposer, d.perdeSearchActive, d.perdeInfoActive].includes("true");
    return active && d.perdeState === "unlocked" && d.perdeDailyReady === "true" &&
      root.dataset.perdeDailyBlocked !== "true";
  }
  function availability(): void {
    const value = String(allowed());
    if (root.dataset.perdeRevealAvailable !== value) root.dataset.perdeRevealAvailable = value;
  }
  function describe(node: HTMLElement): Item | null {
    const d = root.dataset;
    if (node.dataset.perdeDailyMask === "true" && d.perdeDailyActive === "true" &&
      node.closest('[data-perde-daily-row="ready"]')) {
      const avatar = !node.matches('[data-testid="cell-frame-title"], [data-testid="cell-frame-label"], [data-testid="cell-frame-secondary"]');
      return { node, label: avatar ? "Liste fotoğrafı" : "Liste bilgisi", picture: avatar };
    }
    if (node.closest('#main header[data-perde-header-ready="true"]')) {
      if (node.dataset.perdeHeaderPart === "identity" && d.perdeHeaderNames === "true")
        return { node, label: "Konuşma başlığı", picture: false };
      if (node.dataset.perdeHeaderPart === "avatar" && d.perdeHeaderAvatars === "true")
        return { node, label: "Konuşma fotoğrafı", picture: true };
    }
    if (node.dataset.perdeMedia === "masked" && d.perdeMediaActive === "true")
      return { node, label: "Medya veya dosya", picture: true };
    if (node.dataset.perdeMessage === "row" && d.perdeMessages === "true")
      return { node, label: "Mesaj", picture: false };
    if (node.dataset.perdeComposer === "editor" && d.perdeComposer === "true")
      return { node, label: "Yazma taslağı", picture: false };
    if (d.perdeSearchActive === "true" && ["input", "row"].includes(node.dataset.perdeSearchPart ?? ""))
      return { node, label: "Arama bilgisi", picture: false };
    if (d.perdeInfoActive === "true" && node.closest('[data-perde-info-surface="true"]') &&
      !node.children.length && node.matches("span, img"))
      return { node, label: "Bilgi paneli öğesi", picture: node instanceof HTMLImageElement };
    return null;
  }
  function rect(item: Item): DOMRect | null {
    if (!item.node.isConnected || !describe(item.node)) return null;
    const r = item.node.getBoundingClientRect();
    const left = Math.max(0, r.left), top = Math.max(0, r.top);
    const right = Math.min(innerWidth, r.right), bottom = Math.min(innerHeight, r.bottom);
    if (right <= left || bottom <= top) return null;
    const hit = document.elementFromPoint((left + right) / 2, (top + bottom) / 2);
    if (!hit || !(item.node.contains(hit) || (hit !== document.body && hit !== root && hit.contains(item.node)))) return null;
    return new DOMRect(left, top, right - left, bottom - top);
  }
  function items(): Item[] {
    if (!allowed()) return [];
    return Array.from(document.querySelectorAll<HTMLElement>(selectors)).slice(0, 1500)
      .map(describe).filter((item): item is Item => !!item && !!rect(item));
  }
  function hide(): void {
    clearTimeout(timer); timer = undefined; showing = false;
    preview.hidden = true; preview.replaceChildren();
  }
  function highlight(): void {
    const r = selected && allowed() ? rect(selected) : null;
    mark.hidden = !r || !open;
    if (r) Object.assign(mark.style, { left: r.left + "px", top: r.top + "px",
      width: r.width + "px", height: r.height + "px" });
  }
  function select(item: Item | null): void {
    if (selected?.node !== item?.node) hide();
    selected = item;
    label.textContent = ct(item?.label ?? "Öğe seçin");
    hold.disabled = !item;
    highlight();
  }
  function show(item: Item, duration: number): void {
    if (!allowed() || !rect(item)) return;
    hide();
    // Read only the explicitly selected item, and only during the gesture.
    const node = item.node;
    let value = node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement
      ? node.value : node.textContent ?? "";
    if (node.dataset.perdeMedia === "masked" && root.dataset.perdeMediaActive === "true") {
      const card = node.querySelector('[data-testid="document-message"], [data-testid="document-thumb"], ' +
        '[data-testid="image-thumb"], [data-testid="video-thumb"], [data-testid="sticker-container"], [data-testid="audio-player"]');
      value = card?.textContent ?? "";
    } else if (node.dataset.perdeMessage === "row") {
      const fields = Array.from(node.querySelectorAll<HTMLElement>('.selectable-text, [data-testid="msg-text"]'))
        .filter((field) => !field.closest('blockquote, [data-testid*="quote" i]'));
      value = fields.filter((field) => !fields.some((other) => other !== field && other.contains(field)))
        .map((field) => field.textContent ?? "").join("\n");
    }
    const text = document.createElement("div");
    text.textContent = value.slice(0, 4000);
    if (text.textContent) preview.append(text);
    if (item.picture) {
      const image = node.matches("img, video") ? node :
        node.querySelector('[data-testid="image-thumb"] img, [data-testid="video-thumb"] img, video') ??
        node.querySelector("img:not(.emoji):not([data-testid='emoji'])");
      if (image instanceof HTMLImageElement || image instanceof HTMLVideoElement) {
        const canvas = document.createElement("canvas");
        const w = image instanceof HTMLImageElement ? image.naturalWidth : image.videoWidth;
        const h = image instanceof HTMLImageElement ? image.naturalHeight : image.videoHeight;
        if (w && h) {
          const scale = Math.min(1, 480 / w, 320 / h);
          canvas.width = Math.max(1, Math.round(w * scale)); canvas.height = Math.max(1, Math.round(h * scale));
          try { canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height); preview.append(canvas); }
          catch { /* Unavailable media remains hidden. */ }
        }
      }
    }
    if (!preview.childNodes.length) preview.textContent = ct("Bu öğe için önizleme kullanılamıyor.");
    showing = true; preview.hidden = false;
    timer = setTimeout(() => {
      hide();
      if (!open) { panel.hidden = true; launcher.hidden = false; select(null); }
    }, duration);
  }
  function close(): void {
    clearTimeout(dwell); hoverItem = null; hide(); open = false; select(null);
    panel.hidden = true; launcher.hidden = false; mark.hidden = true;
  }
  function moveSelection(step: number): void {
    const list = items();
    const index = list.findIndex((item) => item.node === selected?.node);
    select(list.length ? list[(index + step + list.length) % list.length] ?? null : null);
  }
  function hitAt(x: number, y: number): Item | null {
    return Array.from(document.querySelectorAll<HTMLElement>(selectors)).slice(0, 1500)
      .filter((node) => {
        const r = node.getBoundingClientRect();
        return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
      }).map(describe).filter((item): item is Item => !!item).filter((item) => {
      const r = rect(item);
      return r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    }).sort((a, b) => {
      const x = a.node.getBoundingClientRect(), y = b.node.getBoundingClientRect();
      return x.width * x.height - y.width * y.height;
    })[0] ?? null;
  }
  launcher.addEventListener("click", () => {
    if (!allowed()) return;
    clearTimeout(dwell); hide(); hoverItem = null; open = true;
    launcher.hidden = true; panel.hidden = false; moveSelection(1); next.focus();
  });
  get("close").addEventListener("click", () => { close(); launcher.focus(); });
  prev.addEventListener("click", () => moveSelection(-1));
  next.addEventListener("click", () => moveSelection(1));
  hold.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || !selected) return;
    event.preventDefault(); hold.setPointerCapture(event.pointerId); show(selected, 8000);
  });
  hold.addEventListener("pointermove", (event) => {
    const r = hold.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) hide();
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture", "pointerleave", "blur"])
    hold.addEventListener(type, hide);
  hold.addEventListener("keydown", (event) => {
    if (event.key !== " " && event.key !== "Enter") return;
    event.preventDefault(); if (!event.repeat && selected) show(selected, 8000);
  });
  hold.addEventListener("keyup", hide);
  shadow.addEventListener("keydown", (event) => { if ((event as KeyboardEvent).key === "Escape") { close(); launcher.focus(); } });
  document.addEventListener("pointermove", (event) => {
    if (!allowed() || (!open && !hoverEnabled) || event.composedPath().includes(host)) return;
    pointerX = event.clientX; pointerY = event.clientY;
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      const item = hitAt(pointerX, pointerY);
      if (open) { if (item && !showing) select(item); return; }
      if (item?.node === hoverItem?.node) return;
      clearTimeout(dwell); hide(); hoverItem = item;
      if (item) dwell = setTimeout(() => {
        if (!open && hoverEnabled && hoverItem?.node === item.node && allowed() && rect(item)) {
          selected = item; label.textContent = ct(item.label); panel.hidden = false; launcher.hidden = true;
          open = false; show(item, 3000);
        }
      }, 700);
      if (!item) { panel.hidden = true; launcher.hidden = false; }
    });
  }, { passive: true });
  document.addEventListener("pointerout", (event) => {
    if (!event.relatedTarget) close();
  });
  document.addEventListener("pointerdown", (event) => {
    if (!event.composedPath().includes(host) && !open) close();
  }, true);
  host.addEventListener("pointerenter", () => { if (!open) close(); });
  window.addEventListener("blur", close);
  window.addEventListener("pagehide", close);
  document.addEventListener("visibilitychange", () => { if (document.hidden) close(); });
  window.addEventListener("scroll", () => { if (showing) hide(); highlight(); }, true);
  window.addEventListener("resize", () => { if (showing) hide(); highlight(); });
  document.addEventListener("input", () => { if (showing) close(); }, true);
  new MutationObserver((records) => {
    availability();
    if (!allowed()) { if (open || showing || hoverItem) close(); return; }
    const node = selected?.node;
    if (showing && node && records.some((record) => {
      const target = record.target;
      return node.contains(target) || (target instanceof Element && target.contains(node));
    })) close();
    else if (selected && !describe(selected.node)) close();
  }).observe(root, { subtree: true, childList: true, characterData: true, attributes: true,
    attributeFilter: ["data-perde-state", "data-perde-daily-ready", "data-perde-daily-blocked",
      "data-perde-daily-active", "data-perde-header-active", "data-perde-messages", "data-perde-media-active",
      "data-perde-composer", "data-perde-search-active", "data-perde-info-active",
      "data-perde-daily-mask", "data-perde-header-part", "data-perde-message", "data-perde-media",
      "data-perde-composer", "data-perde-search-part", "data-perde-info-surface", "src"] });
  void chrome.storage.local.get("perdeRevealHover").then((v) => { hoverEnabled = v.perdeRevealHover === true; }).catch(() => undefined);
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.perdeRevealHover) {
      hoverEnabled = changes.perdeRevealHover.newValue === true; close();
    }
  });
  availability();
  globalThis.perdeLanguage?.onChange(() => {
    for (const [node, source] of captions) node.textContent = ct(source);
    panel.setAttribute("aria-label", ct("Geçici gösterim"));
    label.textContent = ct(selected?.label ?? "Öğe seçin");
  });
  root.append(host);
})();
