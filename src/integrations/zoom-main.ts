(() => {
  const marker = "__perdeZoomCaptureObserverV1";
  const page = window as Window & { [marker]?: MediaDevices["getDisplayMedia"] };
  const origin = window.location.origin;
  function post(data: object): void {
    try { window.postMessage({ source: "perde-zoom-main", version: 1, platform: "zoom", ...data }, origin); }
    catch { /* Observation must not change Zoom's native capture behavior. */ }
  }
  const ready = (probeId?: string): void => post({ type: "bridge-ready",
    ...(probeId ? { probeId } : {}),
    ready: typeof page[marker] === "function" && navigator.mediaDevices?.getDisplayMedia === page[marker] });
  window.addEventListener("message", (event) => {
    if (event.source === window && event.origin === origin &&
      event.data?.source === "perde-zoom-isolated" && event.data?.type === "probe" &&
      typeof event.data?.probeId === "string" && /^[a-zA-Z0-9-]{8,64}$/.test(event.data.probeId)) ready(event.data.probeId);
  });
  if (page[marker]) { ready(); return; }
  const devices = navigator.mediaDevices;
  let owner: object | null = devices ?? null;
  while (owner && !Object.prototype.hasOwnProperty.call(owner, "getDisplayMedia")) owner = Object.getPrototypeOf(owner) as object | null;
  const descriptor = owner ? Object.getOwnPropertyDescriptor(owner, "getDisplayMedia") : undefined;
  if (!owner || !descriptor || typeof descriptor.value !== "function" || descriptor.configurable === false) { ready(); return; }
  const original = descriptor.value as MediaDevices["getDisplayMedia"];
  function emit(type: MeetingSignalType, attemptId: string): void {
    post({ type, attemptId, occurredAt: Date.now() });
  }
  const wrapped = function (this: MediaDevices, ...args: Parameters<MediaDevices["getDisplayMedia"]>) {
    // The app shell is patched early, but only meeting routes emit capture signals.
    if (!/^\/wc(?:\/|$)/.test(window.location.pathname)) return Reflect.apply(original, this, args) as Promise<MediaStream>;
    let attemptId: string;
    try { attemptId = crypto.randomUUID(); }
    catch { return Reflect.apply(original, this, args) as Promise<MediaStream>; }
    emit("capture-requested", attemptId);
    let promise: Promise<MediaStream>;
    try { promise = Reflect.apply(original, this, args) as Promise<MediaStream>; }
    catch (error) { emit("capture-error", attemptId); throw error; }
    // Do not await the worker before native capture; preserve the original promise.
    void promise.then((stream) => {
      emit("capture-started", attemptId);
      let ended = false;
      const reportEnded = (): void => {
        if (!ended) { ended = true; emit("capture-ended", attemptId); }
      };
      for (const track of stream.getVideoTracks()) track.addEventListener("ended", reportEnded, { once: true });
      stream.addEventListener("inactive", reportEnded, { once: true });
    }, () => emit("capture-error", attemptId)).catch(() => undefined);
    return promise;
  };
  try {
    Object.defineProperty(wrapped, "name", { value: original.name, configurable: true });
    Object.defineProperty(owner, "getDisplayMedia", { ...descriptor, value: wrapped });
    Object.defineProperty(page, marker, { value: wrapped, enumerable: false });
  } catch { /* Readiness stays false when this browser cannot install the hook. */ }
  ready();
})();
