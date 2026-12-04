export interface LockDelivery {
  verification: VerificationResult;
  timing: Pick<MeetTimingRecord,
    "dispatchStartedAt" | "verificationFinishedAt" | "firstDomAppliedAt" |
    "lastDomAppliedAt" | "firstAckMs" | "lastAckMs" | "deliveryMs">;
}

function isAcknowledgement(value: unknown, state: ProtectionState, approvedMessage?: ApprovedMessage): value is StateAppliedReply {
  if (typeof value !== "object" || value === null) return false;
  const reply = value as Partial<StateAppliedReply>;
  return reply.applied === true && reply.revision === state.revision && reply.mode === state.mode &&
    (approvedMessage ? reply.approvedMessageId === approvedMessage.id && reply.documentToken === approvedMessage.documentToken
      : !reply.approvedMessageId) &&
    typeof reply.documentToken === "string" && reply.documentToken.length > 0 &&
    typeof reply.appliedAt === "number" && Number.isFinite(reply.appliedAt) && reply.appliedAt > 0;
}

async function withDeadline<T>(work: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("Acknowledgement timed out")), timeoutMs);
  });
  try {
    return await Promise.race([work, deadline]);
  } finally {
    clearTimeout(timer);
  }
}

export async function deliverProtectionState(state: ProtectionState, timeoutMs = 1500, approvedMessage?: ApprovedMessage): Promise<LockDelivery> {
  const dispatchStartedAt = Date.now();
  const start = performance.now();
  const tabs = await chrome.tabs.query({ url: "https://web.whatsapp.com/*" });
  const results = await Promise.all(tabs.map(async (tab) => {
    try {
      if (tab.id === undefined || tab.discarded) throw new Error("Unavailable tab");
      const targetMessage = approvedMessage?.targetTabId === tab.id ? approvedMessage : undefined;
      const reply: unknown = await withDeadline(chrome.tabs.sendMessage(tab.id, {
        kind: "APPLY_STATE", state, ...(targetMessage ? { approvedMessage: targetMessage } : {}),
      } satisfies RuntimeRequest, { frameId: 0 }), timeoutMs);
      if (!isAcknowledgement(reply, state, targetMessage)) throw new Error("Unverified document");
      return { tabId: tab.id, verified: true, ackMs: performance.now() - start, appliedAt: reply.appliedAt };
    } catch {
      return { tabId: tab.id, verified: false, ackMs: undefined, appliedAt: undefined };
    }
  }));
  const verified = results.filter((result) => result.verified);
  const timing: LockDelivery["timing"] = {
    dispatchStartedAt, verificationFinishedAt: Date.now(), deliveryMs: performance.now() - start,
  };
  const acks = verified.flatMap((result) => result.ackMs === undefined ? [] : [result.ackMs]);
  const applications = verified.flatMap((result) => result.appliedAt === undefined ? [] : [result.appliedAt]);
  if (acks.length) {
    timing.firstAckMs = Math.min(...acks);
    timing.lastAckMs = Math.max(...acks);
    timing.firstDomAppliedAt = Math.min(...applications);
    timing.lastDomAppliedAt = Math.max(...applications);
  }
  return {
    verification: {
      totalTabs: tabs.length, verifiedTabs: verified.length,
      failedTabIds: results.flatMap((result) => !result.verified && result.tabId !== undefined ? [result.tabId] : []),
    },
    timing,
  };
}
