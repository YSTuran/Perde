import { initializePage } from "../locale/ui.js";

await initializePage();
await import("./popup.js");
await import("./menu.js");
await import("./chat-panel.js");
