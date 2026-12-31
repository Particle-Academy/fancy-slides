// @vitest-environment jsdom
import { StrictMode, act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useDeckSync, type DeckSyncApi, type UseDeckSyncOptions } from "./use-deck-sync";
import type { Deck, DeckOp } from "../types";


Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

function doc(title: string): Deck { return { id: "example", title, theme: { name: "default" }, slides: [] }; }
function valueOf(value: Deck): string { return value.title; }
function localOp(title: string): DeckOp { return { op: "deck.setTitle", title }; }

function deferred() {
  let resolve!: () => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<void>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

describe.each([false, true])("serialized saves (StrictMode=%s)", (strict) => {
  let root: Root;
  let host: HTMLDivElement;
  let api: DeckSyncApi;
  let mounted: boolean;
  let requests: ReturnType<typeof deferred>[];

  beforeEach(() => {
    vi.useFakeTimers();
    requests = [];
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    mounted = true;
  });

  async function mount(options: Partial<UseDeckSyncOptions> = {}) {
    function Probe() {
      api = useDeckSync({ initial: doc("initial"), ...options });
      return <output>{api.status}</output>;
    }
    await act(async () => {
      root.render(strict ? <StrictMode><Probe /></StrictMode> : <Probe />);
    });
  }

  async function tick(ms = 600) {
    await act(async () => { vi.advanceTimersByTime(ms); });
  }

  async function change(value: string) {
    await act(async () => { api.setDeck(doc(value)); });
  }

  async function unmount() {
    await act(async () => { root.unmount(); });
    mounted = false;
  }

  function pendingPersist() {
    return vi.fn((_value: Deck) => {
      const request = deferred();
      requests.push(request);
      return request.promise;
    });
  }

  async function finish(index: number, error = false) {
    await act(async () => {
      if (error) requests[index].reject(new Error("synthetic transport failure"));
      else requests[index].resolve();
    });
  }

  afterEach(async () => {
    if (mounted) await unmount();
    await act(async () => {
      // Cleanup may enqueue one last request. Resolve only test-owned promises.
      for (const request of requests) request.resolve();
      await Promise.resolve();
      for (const request of requests) request.resolve();
    });
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    host.remove();
  });

  it("does not save a mount or an unchanged unmount", async () => {
    const persist = vi.fn(async () => {});
    await mount({ transport: { persist } });
    expect(api.status).toBe("idle");
    await unmount();
    expect(persist).not.toHaveBeenCalled();
  });

  it("keeps the default 600ms debounce and saves only the latest snapshot", async () => {
    const persist = vi.fn(async (_value: Deck) => {});
    await mount({ transport: { persist } });
    await change("first");
    await tick(300);
    await change("latest");
    await tick(599);
    expect(persist).not.toHaveBeenCalled();
    expect(api.status).toBe("saving");
    await tick(1);
    expect(persist).toHaveBeenCalledOnce();
    expect(valueOf(persist.mock.calls[0][0])).toBe("latest");
    expect(api.status).toBe("idle");
  });

  it("never overlaps a slow first save and coalesces later edits", async () => {
    const persist = pendingPersist();
    await mount({ transport: { persist } });
    await change("first");
    await tick();
    await change("middle");
    await tick();
    await change("latest");
    await tick();
    expect(persist).toHaveBeenCalledTimes(1);
    expect(valueOf(persist.mock.calls[0][0])).toBe("first");
    expect(api.status).toBe("saving");
    await finish(0);
    expect(persist).toHaveBeenCalledTimes(2);
    expect(valueOf(persist.mock.calls[1][0])).toBe("latest");
    expect(api.status).toBe("saving");
    await finish(1);
    expect(api.status).toBe("idle");
    await tick(5000);
    expect(persist).toHaveBeenCalledTimes(2);
  });

  it("leaves the latest snapshot on the server when the first write is delayed", async () => {
    const first = deferred();
    requests.push(first);
    let calls = 0;
    let serverValue = "initial";
    const persist = vi.fn(async (value: Deck) => {
      if (++calls === 1) await first.promise;
      serverValue = valueOf(value);
    });
    await mount({ transport: { persist } });
    await change("first");
    await tick();
    await change("latest");
    await tick();
    await finish(0);
    // Observe the server before cleanup: cleanup must not mask an old write.
    expect(serverValue).toBe("latest");
    expect(persist).toHaveBeenCalledTimes(2);
    expect(api.status).toBe("idle");
  });

  it("cannot show idle when a newer debounce is still waiting", async () => {
    const persist = pendingPersist();
    await mount({ transport: { persist } });
    await change("first");
    await tick();
    await change("latest");
    await tick(100);
    await finish(0);
    expect(api.status).toBe("saving");
    expect(persist).toHaveBeenCalledTimes(1);
    await tick(500);
    expect(valueOf(persist.mock.calls[1][0])).toBe("latest");
    await finish(1);
    expect(api.status).toBe("idle");
  });

  it.each([false, true])("keeps a failed save in error while mounted and retries once on unmount (retry fails=%s)", async (retryFails) => {
    const persist = pendingPersist();
    await mount({ transport: { persist } });
    await change("first");
    await tick();
    await finish(0, true);
    expect(api.status).toBe("error");
    await tick(5000);
    expect(persist).toHaveBeenCalledTimes(1);
    await unmount();
    expect(persist).toHaveBeenCalledTimes(2);
    expect(valueOf(persist.mock.calls[1][0])).toBe("first");
    await finish(1, retryFails);
    await tick(5000);
    expect(persist).toHaveBeenCalledTimes(2);
  });

  it("still saves a newer queued edit after the in-flight save fails", async () => {
    const persist = pendingPersist();
    await mount({ transport: { persist } });
    await change("first");
    await tick();
    await change("latest");
    await tick();
    expect(persist).toHaveBeenCalledTimes(1);
    await finish(0, true);
    expect(persist).toHaveBeenCalledTimes(2);
    expect(valueOf(persist.mock.calls[1][0])).toBe("latest");
    await finish(1);
    expect(api.status).toBe("idle");
    await tick(5000);
    expect(persist).toHaveBeenCalledTimes(2);
  });

  it("queues a flush during a save and does not leave a debounce behind", async () => {
    const persist = pendingPersist();
    await mount({ transport: { persist } });
    await act(async () => { api.flush(); });
    await change("middle");
    await act(async () => { api.setDeck(doc("latest")); api.flush(); api.flush(); });
    expect(persist).toHaveBeenCalledTimes(1);
    await finish(0);
    expect(persist).toHaveBeenCalledTimes(2);
    expect(valueOf(persist.mock.calls[1][0])).toBe("latest");
    await finish(1);
    await tick(5000);
    expect(persist).toHaveBeenCalledTimes(2);
  });

  it("lets an explicit flush save again when nothing is waiting", async () => {
    const persist = vi.fn(async (_value: Deck) => {});
    await mount({ transport: { persist } });
    await act(async () => { api.flush(); });
    await act(async () => { api.flush(); });
    expect(persist).toHaveBeenCalledTimes(2);
    expect(valueOf(persist.mock.calls[0][0])).toBe("initial");
    expect(api.status).toBe("idle");
    await unmount();
    expect(persist).toHaveBeenCalledTimes(2);
  });

  it("flushes one waiting edit on unmount", async () => {
    const persist = vi.fn(async (_value: Deck) => {});
    await mount({ transport: { persist } });
    await change("latest");
    await unmount();
    expect(persist).toHaveBeenCalledOnce();
    expect(valueOf(persist.mock.calls[0][0])).toBe("latest");
    await tick(5000);
    expect(persist).toHaveBeenCalledOnce();
  });

  it("flushes a waiting edit after an in-flight save even after unmount", async () => {
    const persist = pendingPersist();
    await mount({ transport: { persist } });
    await change("first");
    await tick();
    await change("latest");
    await unmount();
    expect(persist).toHaveBeenCalledTimes(1);
    await finish(0);
    expect(persist).toHaveBeenCalledTimes(2);
    expect(valueOf(persist.mock.calls[1][0])).toBe("latest");
    await finish(1);
    await tick(5000);
    expect(persist).toHaveBeenCalledTimes(2);
  });

  it("does not duplicate an in-flight save on unmount when nothing newer is waiting", async () => {
    const persist = pendingPersist();
    await mount({ transport: { persist } });
    await change("latest");
    await tick();
    await unmount();
    expect(persist).toHaveBeenCalledTimes(1);
    await finish(0);
    await tick(5000);
    expect(persist).toHaveBeenCalledTimes(1);
  });

  it("does not save a completed debounce again on unmount", async () => {
    const persist = vi.fn(async (_value: Deck) => {});
    await mount({ transport: { persist } });
    await change("latest");
    await tick();
    expect(persist).toHaveBeenCalledOnce();
    await unmount();
    expect(persist).toHaveBeenCalledOnce();
  });

  it("does not save a completed flush again on unmount", async () => {
    const persist = vi.fn(async (_value: Deck) => {});
    await mount({ transport: { persist } });
    await change("latest");
    await act(async () => { api.flush(); });
    await unmount();
    expect(persist).toHaveBeenCalledOnce();
  });

  it("reads a local op synchronously when that same event flushes", async () => {
    const persist = vi.fn(async (_value: Deck) => {});
    await mount({ transport: { persist } });
    await act(async () => { api.applyOp(localOp("latest")); api.flush(); });
    expect(valueOf(persist.mock.calls[0][0])).toBe("latest");
  });

  it("keeps pending status when agent activity expires during a save", async () => {
    const persist = pendingPersist();
    let remote!: (op: DeckOp) => void;
    await mount({ transport: { persist, subscribe: (callback) => { remote = callback; return () => {}; } } });
    await change("first");
    await tick();
    await act(async () => { remote(localOp("remote")); });
    expect(api.status).toBe("agent-active");
    await tick(1500);
    expect(api.status).toBe("saving");
    await finish(0);
    expect(api.status).toBe("idle");
  });

  it("serializes built-in fetch saves too", async () => {
    const fetcher = vi.fn((_url: string, _options: RequestInit) => {
      const request = deferred();
      requests.push(request);
      return request.promise.then(() => ({ ok: true }));
    });
    vi.stubGlobal("fetch", fetcher);
    await mount({ persistUrl: "/documents/example", csrfToken: "synthetic-csrf" });
    await change("first");
    await tick();
    await change("latest");
    await tick();
    expect(fetcher).toHaveBeenCalledTimes(1);
    await finish(0);
    expect(fetcher).toHaveBeenCalledTimes(2);
    const options = fetcher.mock.calls[1][1];
    expect(valueOf(JSON.parse(String(options.body)).deck)).toBe("latest");
    expect(options.headers).toMatchObject({ "X-XSRF-TOKEN": "synthetic-csrf" });
    await finish(1);
    expect(api.status).toBe("idle");
  });
});
