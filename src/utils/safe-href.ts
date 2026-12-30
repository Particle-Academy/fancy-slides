const SCHEMES = ["http", "https", "mailto", "tel"];

/**
 * An element's `href` when it is safe to put in a link, or undefined.
 *
 * A deck is often written by an agent or read from somebody's file, so a link in
 * it is not trusted: `javascript:alert(1)` in an `<a>` runs in the host's page.
 * Allowed are `http`, `https`, `mailto`, `tel` and an address without a scheme.
 * A space in front or a control character anywhere refuses the whole address,
 * because a browser drops those BEFORE it looks for the scheme, and
 * `java\nscript:` is `javascript:` to it. The same rule dark-slide reads with.
 */
export function safeHref(href: unknown): string | undefined {
    if (typeof href !== "string" || href === "" || href.startsWith(" ")) return undefined;
    for (let i = 0; i < href.length; i++) {
        const c = href.charCodeAt(i);
        if (c < 0x20 || c === 0x7f) return undefined;
    }
    // What stands before the first colon is a scheme unless a path began.
    const scheme = /^([^:/?#]*):/.exec(href);
    return scheme && !SCHEMES.includes(scheme[1]!.toLowerCase()) ? undefined : href;
}
