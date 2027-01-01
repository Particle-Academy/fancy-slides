import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { Slide } from "../Slide";
import type { Slide as SlideData } from "../../../types";

let root: Root | undefined;
let container: HTMLDivElement | undefined;
(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

afterEach(() => {
    if (root) act(() => root!.unmount());
    container?.remove();
    root = undefined;
    container = undefined;
});

function draw(href: unknown, editing = false) {
    const slide: SlideData = {
        id: "links", elements: [{
            id: "label", type: "text", x: 0.1, y: 0.1, w: 0.8, h: 0.2,
            content: "Visible words", href: href as string,
        }],
    };
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    act(() => root!.render(<Slide slide={slide} width={960} editing={editing} />));
    return container;
}

describe("whole-element viewer links", () => {
    it.each([
        "javascript:alert(1)", "JaVaScRiPt:alert(1)", " javascript:alert(1)",
        `java${String.fromCharCode(10)}script:alert(1)`,
        `java${String.fromCharCode(9)}script:alert(1)`,
        `${String.fromCharCode(1)}javascript:alert(1)`,
        "data:text/html,x", "vbscript:x", "file:///private/example",
        "ftp://example.com/file", "blob:https://example.com/id", " /page",
        `/a${String.fromCharCode(127)}`, "", null, 7,
    ])("renders refused address %j as ordinary content", (href) => {
        const box = draw(href);
        expect(box.querySelector("a[data-fancy-slides-href]")).toBeNull();
        expect(box.textContent).toContain("Visible words");
        expect(box.querySelector('[data-fancy-slides-element="label"]')).not.toBeNull();
    });

    it.each([
        "https://example.com/a?b=1#c", "HTTP://example.com/", "mailto:a@example.com",
        "tel:+15550100", "docs/page.html#top", "/a:b", "?next=a:b", "#part",
        "//example.com/x",
    ])("keeps the existing link %j", (href) => {
        const box = draw(href);
        const link = box.querySelector("a[data-fancy-slides-href]");
        expect(link?.getAttribute("href")).toBe(href);
        expect(link?.getAttribute("target")).toBe("_blank");
        expect(link?.getAttribute("rel")).toBe("noreferrer");
        expect(link?.textContent).toContain("Visible words");
    });

    it("keeps editing selection independent of safe links", () => {
        expect(draw("https://example.com/", true).querySelector("a[data-fancy-slides-href]")).toBeNull();
    });
});
