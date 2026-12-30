import { describe, expect, it } from "vitest";
import { safeHref } from "./safe-href";

/** Built from codes, so that no invisible character sits in this file. */
const ch = String.fromCharCode;

describe("safeHref", () => {
    it.each([
        "https://example.com/a?b=1#c",
        "HTTP://example.com",
        "mailto:someone@example.com",
        "tel:+15550100",
        "docs/page.html#top",
        "/a:b",
        "?next=a:b",
        "#part",
        "//example.com/x",
    ])("keeps %s", (href) => expect(safeHref(href)).toBe(href));

    it.each([
        ["a script", "javascript:alert(1)"],
        ["a script in capitals", "JaVaScRiPt:alert(1)"],
        ["a script behind a space", " javascript:alert(1)"],
        ["a script cut by a line break", `java${ch(10)}script:alert(1)`],
        ["a script cut by a tab", `java${ch(9)}script:alert(1)`],
        ["a script behind a control character", `${ch(1)}javascript:alert(1)`],
        ["a tab inside an address without a scheme", `/${ch(9)}/example.com`],
        ["a delete character", `/a${ch(127)}`],
        ["a space in front of an address without a scheme", " /page"],
        ["data", "data:text/html,x"],
        ["vbscript", "vbscript:x"],
        ["a file", "file:///C:/x"],
        ["nothing", ""],
        ["no text", 5],
        ["null", null],
    ])("refuses %s", (_name, href) => expect(safeHref(href)).toBeUndefined());
});
