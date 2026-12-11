// Visual-only draft masking: never read/write the draft or replace editor handlers.
const perdeDailyComposer = (() => {
  const EDITOR = '[contenteditable="true"], [contenteditable="plaintext-only"]';
  const BUTTON = 'button, [role="button"]';
  const SEND = '[data-icon="send"], [data-icon="wds-ic-send-filled"], [data-testid="send"]';
  const SEND_LABEL = /^(send|send message|gönder|mesaj gönder)$/iu;
  let main: HTMLElement | null = null, footer: HTMLElement | null = null, editor: HTMLElement | null = null;
  const marks = new Set<HTMLElement>();
  function clear(): void {
    for (const node of marks) node.removeAttribute("data-perde-composer");
    marks.clear();
  }
  function mark(node: HTMLElement, kind: string): void {
    node.setAttribute("data-perde-composer", kind); marks.add(node);
  }
  function evaluate(active: boolean): DailyDocumentStatus["composerPhase"] {
    clear();
    document.documentElement.dataset.perdeComposer = String(active);
    main = document.getElementById("main"); footer = editor = null;
    if (!active) return "off";
    if (!main) return perdeDailyHeader.isWelcome() ? "absent" : "pending";
    const footers = main.querySelectorAll<HTMLElement>("footer");
    if (footers.length !== 1) return "pending";
    footer = footers[0]!;
    mark(footer, "region");
    if (footer.closest("[title]")) return "blocked";
    const editors = footer.querySelectorAll<HTMLElement>(EDITOR);
    if (editors.length !== 1) return "blocked";
    editor = editors[0]!;
    // A native tooltip on an interactive ancestor can reveal the draft.
    if (editor.closest("[title]")) return "blocked";
    mark(editor, "editor");
    const buttons = Array.from(footer.querySelectorAll<HTMLElement>(BUTTON));
    if (buttons.length > 40) return "partial";
    const sends = buttons.filter((button) => !button.parentElement?.closest(BUTTON) &&
      (button.matches(SEND) || button.querySelector(SEND) || SEND_LABEL.test(button.getAttribute("aria-label") ?? "")));
    if (sends.length > 1) return "partial";
    const send = sends[0];
    // Empty drafts normally show the microphone instead of a send button.
    if (!send) return !buttons.length || buttons.some((button) =>
      button.querySelector('[data-icon="ptt"], [data-icon="microphone"], [data-icon="wds-ic-mic-filled"]')) ? "ready" : "partial";
    if (send.contains(editor) || editor.contains(send) || send.parentElement?.closest("[title]") ||
      send.querySelector("[title]") || (send.hasAttribute("title") && !SEND_LABEL.test(send.title))) return "partial";
    mark(send, "send");
    return "ready";
  }
  function affected(mutations: MutationRecord[]): boolean {
    if (!main?.isConnected || main.id !== "main" || !footer?.isConnected) return true;
    return mutations.some((mutation) => {
      // Opacity covers all inserted text/emoji and selection continuously.
      // Typing must not trigger classification of the conversation history.
      if (editor?.contains(mutation.target) && mutation.type !== "attributes") return false;
      return footer!.contains(mutation.target) || mutation.target.contains(footer) ||
        Array.from(mutation.addedNodes).concat(Array.from(mutation.removedNodes))
          .some((node) => node === footer || node.contains(footer));
    });
  }
  return { evaluate, affected, clear };
})();
