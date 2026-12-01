(() => {
  const PATCH_MARKER = "__perdeMeetCaptureObserverV1";
  const MESSAGE_SOURCE = "perde-meet-main";

  type PatchedWindow = Window & { [PATCH_MARKER]?: boolean };

  const pageWindow = window as PatchedWindow;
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
    window.postMessage(
      {
        source: MESSAGE_SOURCE,
        version: 1,
        platform: "meet",
        type,
        attemptId,
        occurredAt: Date.now(),
      } satisfies MeetingSignal & { source: string },
      window.location.origin,
    );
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
    const attemptId = makeAttemptId();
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

    return capturePromise.then(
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

        return stream;
      },
      (error: unknown) => {
        emit("capture-error", attemptId);
        throw error;
      },
    );
  };

  Object.defineProperty(wrappedGetDisplayMedia, "name", {
    value: originalGetDisplayMedia.name,
    configurable: true,
  });

  Object.defineProperty(methodOwner, "getDisplayMedia", {
    ...descriptor,
    value: wrappedGetDisplayMedia,
  });

  Object.defineProperty(pageWindow, PATCH_MARKER, {
    value: true,
    configurable: false,
    enumerable: false,
    writable: false,
  });
})();

