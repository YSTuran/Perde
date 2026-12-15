// Shared no-chat recognition. Only fixed application copy is compared locally;
// no DOM text or URLs are retained, reported or sent to the worker.
const perdeDailyWelcome = (() => {
  const INTRO = '[data-icon="intro-md-beta-logo-dark"], [data-icon="intro-md-beta-logo-light"], ' +
    '[data-testid="intro-md-beta-logo-dark"], [data-testid="intro-md-beta-logo-light"], ' +
    '[data-asset-intro-image-light="true"], [data-asset-intro-image-dark="true"]';
  // Some versions keep the conversation shell mounted on the welcome screen.
  const CHAT_CONTENT = '.message-in, .message-out, [data-testid="msg-container"], ' +
    '[data-testid="conversation-compose-box-input"], #main [contenteditable="true"], ' +
    '#main [contenteditable="plaintext-only"], footer [contenteditable="true"], footer [contenteditable="plaintext-only"]';
  const EXCLUDE = '#side, #pane-side, header, footer, nav, aside, dialog, [role="dialog"], ' +
    '[role="menu"], [contenteditable="true"], script, style, template, svg';
  const HEADING = /^(?:Windows için WhatsApp['’]ı indirin|Download WhatsApp for Windows)$/iu;
  const DOWNLOAD = /^(?:İndir|Download)$/iu;
  const text = (node: Element): string => (node.textContent ?? "").replace(/\s+/g, " ").trim();
  function present(node: Element): boolean {
    const rect = node.getBoundingClientRect();
    // Our bootstrap curtain hides the body with visibility:hidden. Waiting for
    // visible pixels here would deadlock it; layout and native hidden flags work.
    return rect.width > 0 && rect.height > 0 && !node.closest('[hidden], [aria-hidden="true"]') &&
      getComputedStyle(node).display !== "none";
  }
  return function isWelcome(): boolean {
    if (!document.body || Array.from(document.querySelectorAll(CHAT_CONTENT)).some(present)) return false;
    const main = document.getElementById("main");
    if (!main && Array.from(document.querySelectorAll('[data-testid="conversation-info-header-chat-title"], ' +
      '[data-testid="conversation-panel-messages"], [data-testid="chat-title"]')).some(present)) return false;
    // A mounted shell is acceptable only with its expected boundaries.
    if (main && (!main.querySelector("header") || !main.querySelector("footer") ||
      !main.querySelector('[data-testid="conversation-panel-messages"]'))) return false;
    if (Array.from(document.body.querySelectorAll('dialog[open], [role="dialog"][aria-modal="true"]')).some(present)) return false;
    for (const intro of Array.from(document.querySelectorAll(INTRO))) {
      if (!intro.closest('#side, #pane-side, dialog, [role="dialog"]') && present(intro)) return true;
    }
    // The new desktop-download card no longer needs the legacy intro logo.
    // Require its exact heading AND a nearby download control outside the list.
    const side = document.getElementById("side") ?? document.getElementById("pane-side");
    if (!side || !present(side)) return false;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT, {
      acceptNode(node) {
        const element = node as Element;
        return element.matches(EXCLUDE + ', [hidden], [aria-hidden="true"]') ?
          NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
      },
    });
    let visited = 0;
    while (walker.nextNode()) {
      if (++visited > 2000) return false;
      const title = walker.currentNode as Element;
      if (title.contains(side) || !title.matches('div, span, h1, h2, h3, p, [role="heading"]') ||
        title.childElementCount > 6 || !HEADING.test(text(title)) || !present(title)) continue;
      let card = title.parentElement;
      for (let depth = 0; card && card !== document.body && !card.contains(side) && depth < 4; depth++, card = card.parentElement) {
        if (card.querySelectorAll("*").length > 120) break;
        if (card.querySelector('[contenteditable="true"], input, textarea, iframe')) break;
        for (const button of Array.from(card.querySelectorAll('button, a, [role="button"]'))) {
          if (!button.contains(title) && !button.closest(EXCLUDE) && DOWNLOAD.test(text(button)) && present(button)) return true;
        }
      }
    }
    return false;
  };
})();
