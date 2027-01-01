const SCHEMES = ["http", "https", "mailto", "tel"];

/** Keep the main-line policy for links supplied by a deck, including React 18. */
export function safeHref(href: unknown): string | undefined {
    if (typeof href !== "string" || href === "" || href.startsWith(" ")) return undefined;
    for (let i = 0; i < href.length; i++) {
        const c = href.charCodeAt(i);
        if (c < 0x20 || c === 0x7f) return undefined;
    }
    const scheme = /^([^:/?#]*):/.exec(href);
    return scheme && !SCHEMES.includes(scheme[1]!.toLowerCase()) ? undefined : href;
}
