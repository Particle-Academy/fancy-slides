import { useCallback, useEffect, useRef, useState } from "react";
import type { Deck, DeckOp } from "../types";
import { reduce } from "./use-deck-state";

/** Where the sync loop currently is. Render a save-status pill straight from this. */
export type DeckSyncStatus = "idle" | "saving" | "agent-active" | "error";

/**
 * Transport seam — supply your own persist + op channel for non-Laravel/Echo
 * stacks. When omitted, {@link useDeckSync} uses a built-in `fetch` PUT to
 * `persistUrl` (no live channel).
 */
export interface DeckSyncTransport {
    /**
     * Persist the full deck. Reject to surface the `"error"` status.
     * Must resolve or reject when the write finishes: an unsettled promise blocks
     * later saves. Give your request its own time limit. **Optional**
     * — omit it (provide only `subscribe`) and the built-in `persistUrl` PUT is
     * used instead, so a Laravel/Echo consumer drops to a one-line `subscribe`.
     */
    persist?: (deck: Deck) => Promise<void>;
    /**
     * Subscribe to a remote op channel. Invoke `onOp` for each incoming op;
     * return an unsubscribe function. Omit to skip live updates.
     */
    subscribe?: (onOp: (op: DeckOp) => void) => () => void;
}

export interface UseDeckSyncOptions {
    /** Initial deck (e.g. the Inertia/loader-provided document). */
    initial: Deck;
    /** Debounce window for the full-deck persist after edits. Default 600ms. */
    debounceMs?: number;
    /**
     * A transport seam. Provide `persist` to override saving and/or `subscribe`
     * for live ops. Omit `persist` (subscribe-only) to keep the built-in
     * `persistUrl` save — so `transport.subscribe` and `persistUrl` coexist.
     */
    transport?: DeckSyncTransport;
    /** Laravel/Inertia convenience — PUT `{ deck }` as JSON here. Used whenever `transport.persist` is omitted (so it can pair with a subscribe-only transport). */
    persistUrl?: string;
    /** Header carrying the CSRF token for `persistUrl`. Default `"X-XSRF-TOKEN"`. */
    csrfHeader?: string;
    /** CSRF token value. When omitted, read from the `XSRF-TOKEN` cookie. */
    csrfToken?: string;
    /** Notified whenever an op is applied — `source` distinguishes local edits from remote ops. */
    onOp?: (op: DeckOp, source: "local" | "remote") => void;
}

export interface DeckSyncApi {
    /** The live deck — feed to `<DeckEditor value={deck} onChange={setDeck} onOp={applyOp} />`. */
    deck: Deck;
    /** Apply a single op locally and debounce a save. Wire to `DeckEditor`'s `onOp`. */
    applyOp: (op: DeckOp) => void;
    /** Replace the whole deck and debounce a save. Wire to `DeckEditor`'s `onChange`. */
    setDeck: (deck: Deck) => void;
    /** `idle` | `saving` | `agent-active` | `error`. */
    status: DeckSyncStatus;
    /** Persist now, cancelling the pending debounce (e.g. on `Cmd+S` or before navigating away). */
    flush: () => void;
}

function readCookie(name: string): string | undefined {
    if (typeof document === "undefined") return undefined;
    const match = document.cookie.split("; ").find((c) => c.startsWith(name + "="));
    return match ? decodeURIComponent(match.slice(name.length + 1)) : undefined;
}

/**
 * The integration glue every live fancy-slides consumer otherwise hand-writes:
 * controlled deck state, debounced full-deck persist after direct edits, optional
 * remote op-channel subscription with replay, and a save-status indicator —
 * behind one hook.
 *
 * ```tsx
 * const { deck, applyOp, setDeck, status, flush } = useDeckSync({
 *   initial: document.deck,
 *   persistUrl: `/documents/${id}/deck`,            // built-in Laravel PUT
 *   transport: { subscribe: (onOp) => echo.private(`deck.${id}`).listen('.deck.op', (e) => onOp(e.op)) },
 * });
 * <DeckEditor value={deck} onChange={setDeck} onOp={applyOp} />
 * ```
 */
export function useDeckSync(options: UseDeckSyncOptions): DeckSyncApi {
    const { initial, debounceMs = 600, transport, persistUrl, csrfHeader = "X-XSRF-TOKEN", csrfToken, onOp } = options;
    const [deck, setDocumentState] = useState<Deck>(initial);
    const [status, setStatus] = useState<DeckSyncStatus>("idle");
    const documentRef = useRef(initial);
    const saveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const agentTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const pending = useRef(false);
    const saving = useRef(false);
    const failed = useRef(false);
    const agentActive = useRef(false);
    const mounted = useRef(true);
    const cfg = useRef({ transport, persistUrl, csrfHeader, csrfToken, onOp });
    cfg.current = { transport, persistUrl, csrfHeader, csrfToken, onOp };

    const updateStatus = useCallback(() => {
        if (!mounted.current) return;
        setStatus(failed.current ? "error" : agentActive.current ? "agent-active" : saving.current || pending.current ? "saving" : "idle");
    }, []);

    // One drain owns the transport until it settles. Pending edits coalesce into
    // the latest snapshot; a live debounce still waits for its normal deadline.
    const doPersist = useCallback(async () => {
        if (saving.current || !pending.current || saveTimer.current !== undefined) return;
        saving.current = true;
        try {
            while (pending.current && saveTimer.current === undefined) {
                pending.current = false;
                failed.current = false;
                updateStatus();
                const current = documentRef.current;
                const { transport: t, persistUrl: url, csrfHeader: header, csrfToken: token } = cfg.current;
                try {
                    if (t?.persist) {
                        await t.persist(current);
                    } else if (url) {
                        const xsrf = token ?? readCookie("XSRF-TOKEN");
                        const res = await fetch(url, {
                            method: "PUT",
                            credentials: "same-origin",
                            headers: {
                                "Content-Type": "application/json",
                                Accept: "application/json",
                                ...(xsrf ? { [header]: xsrf } : {}),
                            },
                            body: JSON.stringify({ deck: current }),
                        });
                        if (!res.ok) throw new Error(`persist failed: ${res.status}`);
                    }
                } catch {
                    // No automatic retry while mounted. A later edit, explicit flush or the single
                    // cleanup retry can queue the latest snapshot again.
                    failed.current = true;
                }
                updateStatus();
            }
        } finally {
            saving.current = false;
            updateStatus();
        }
    }, [updateStatus]);

    const schedule = useCallback(() => {
        pending.current = true;
        failed.current = false;
        clearTimeout(saveTimer.current);
        saveTimer.current = setTimeout(() => {
            saveTimer.current = undefined;
            void doPersist();
        }, debounceMs);
        updateStatus();
    }, [debounceMs, doPersist, updateStatus]);

    const flush = useCallback(() => {
        clearTimeout(saveTimer.current);
        saveTimer.current = undefined;
        pending.current = true;
        failed.current = false;
        updateStatus();
        void doPersist();
    }, [doPersist, updateStatus]);

    const applyOp = useCallback((op: DeckOp) => {
        const next = reduce(documentRef.current, op);
        documentRef.current = next;
        setDocumentState(next);
        cfg.current.onOp?.(op, "local");
        schedule();
    }, [schedule]);

    const setDeck = useCallback((next: Deck) => {
        documentRef.current = next;
        setDocumentState(next);
        schedule();
    }, [schedule]);

    useEffect(() => {
        const t = cfg.current.transport;
        if (!t?.subscribe) return;
        const unsub = t.subscribe((op) => {
            const next = reduce(documentRef.current, op);
            documentRef.current = next;
            setDocumentState(next);
            cfg.current.onOp?.(op, "remote");
            agentActive.current = true;
            setStatus("agent-active");
            clearTimeout(agentTimer.current);
            agentTimer.current = setTimeout(() => {
                agentTimer.current = undefined;
                agentActive.current = false;
                updateStatus();
            }, 1500);
        });
        return () => { unsub?.(); };
        // Resubscribe when the transport changes; the callbacks use current options.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [transport, updateStatus]);

    useEffect(() => {
        mounted.current = true;
        updateStatus();
        return () => {
            mounted.current = false;
            clearTimeout(saveTimer.current);
            saveTimer.current = undefined;
            clearTimeout(agentTimer.current);
            agentTimer.current = undefined;
            agentActive.current = false;
            // Retry an already failed last save once when leaving, without creating
            // another snapshot when newer work is already queued.
            if (failed.current && !pending.current) pending.current = true;
            // Pending work survives unmount and waits behind an in-flight request.
            // A completed successful write must not be sent again.
            if (pending.current) void doPersist();
        };
    }, [doPersist, updateStatus]);

    return { deck, applyOp, setDeck, status, flush };
}
