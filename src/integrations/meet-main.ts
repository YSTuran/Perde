(() => {
  const PATCH_MARKER = "__perdeMeetCaptureObserverV1";
  const MESSAGE_SOURCE = "perde-meet-main";

  type PatchedWindow = Window & { [PATCH_MARKER]?: MediaDevices["getDisplayMedia"] };

  const pageWindow = window as PatchedWindow;
  const origin = window.location.origin;
  if (origin !== "https://meet.google.com") return;
  function post(data: object): void {
    try { window.postMessage({ source: MESSAGE_SOURCE, version: 1, platform: "meet", ...data }, origin); }
    catch { /* Observation must not alter the native capture operation. */ }
  }
  window.addEventListener("message", (event: MessageEvent<unknown>) => {
    if (event.source !== window || event.origin !== origin || !event.data || typeof event.data !== "object") return;
    const data = event.data as { source?: unknown; type?: unknown; probeId?: unknown };
    if (data.source !== "perde-meet-isolated" || data.type !== "probe" ||
      typeof data.probeId !== "string" || !/^[a-zA-Z0-9-]{8,64}$/.test(data.probeId)) return;
    post({ type: "bridge-ready", probeId: data.probeId, ready: typeof pageWindow[PATCH_MARKER] === "function" &&
      navigator.mediaDevices?.getDisplayMedia === pageWindow[PATCH_MARKER] });
  });
  // The isolated world may have loaded first; invite it to run a fresh probe.
  post({ type: "bridge-installed" });
  if (pageWindow[PATCH_MARKER]) {
    return;
  }

  function makeAttemptId(): string {
    if (typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }

    const values = new Uint32Array(4);
    crypto.getRandomValues(values);
    return [...values].map((value) => value.toString(16).padStart(8, "0")).join("-");
  }

  function emit(type: MeetingSignalType, attemptId: string): void {
    post({ type, attemptId, occurredAt: Date.now() });
  }

  function findMethodOwner(target: object, methodName: string): object | null {
    let current: object | null = target;

    while (current) {
      if (Object.prototype.hasOwnProperty.call(current, methodName)) {
        return current;
      }
      current = Object.getPrototypeOf(current) as object | null;
    }

    return null;
  }

  const mediaDevices = navigator.mediaDevices;
  if (!mediaDevices || typeof mediaDevices.getDisplayMedia !== "function") {
    return;
  }

  const methodOwner = findMethodOwner(mediaDevices, "getDisplayMedia");
  if (!methodOwner) {
    return;
  }

  const descriptor = Object.getOwnPropertyDescriptor(methodOwner, "getDisplayMedia");
  if (!descriptor || typeof descriptor.value !== "function" || descriptor.configurable === false) {
    return;
  }

  const originalGetDisplayMedia = descriptor.value as MediaDevices["getDisplayMedia"];

  const wrappedGetDisplayMedia = function (
    this: MediaDevices,
    ...args: Parameters<MediaDevices["getDisplayMedia"]>
  ): ReturnType<MediaDevices["getDisplayMedia"]> {
    let attemptId: string;
    try { attemptId = makeAttemptId(); }
    catch { return Reflect.apply(originalGetDisplayMedia, this, args) as Promise<MediaStream>; }
    emit("capture-requested", attemptId);

    let capturePromise: ReturnType<MediaDevices["getDisplayMedia"]>;
    try {
      capturePromise = Reflect.apply(originalGetDisplayMedia, this, args) as ReturnType<
        MediaDevices["getDisplayMedia"]
      >;
    } catch (error) {
      emit("capture-error", attemptId);
      throw error;
    }

    void capturePromise.then(
      (stream) => {
        emit("capture-started", attemptId);

        let endedReported = false;
        const reportEnded = (): void => {
          if (!endedReported) {
            endedReported = true;
            emit("capture-ended", attemptId);
          }
        };

        for (const track of stream.getVideoTracks()) {
          track.addEventListener("ended", reportEnded, { once: true });
        }
        stream.addEventListener("inactive", reportEnded, { once: true });

        return stream;
      },
      () => {
        emit("capture-error", attemptId);
      },
    ).catch(() => undefined);
    return capturePromise;
  };

  try {
    Object.defineProperty(wrappedGetDisplayMedia, "name", {
      value: originalGetDisplayMedia.name, configurable: true,
    });
    Object.defineProperty(methodOwner, "getDisplayMedia", { ...descriptor, value: wrappedGetDisplayMedia });
    Object.defineProperty(pageWindow, PATCH_MARKER, {
      value: wrappedGetDisplayMedia, configurable: false, enumerable: false, writable: false,
    });
  } catch { /* The probe reports false if installation could not complete. */ }
})();

