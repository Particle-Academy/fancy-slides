// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { render } from "../../../test-dom";
import css from "../../../styles.css?raw";
import { Slide } from "../Slide";
import { TextElementRenderer } from "../../elements/TextElement";
import { BUILD_KEYFRAMES } from "../builds-style";
import { SlideContext } from "../slide-context";
import TableHost from "../../../registry/element-renderers/table-host";
import { tableRowsAsRecords } from "../../../utils/table-rows";
import { lineMarkers } from "../../../utils/text-box";
import type { SlideElement, TableElement, TextElement, TextStyle } from "../../../types";

/**
 * What dark-slide's `read()` returns, this package draws. Each of these fields
 * was in the deck and ignored on the slide.
 *
 * Drawn 960px wide on the 1920 canvas: scale 0.5, and 960 / 720 px to a point.
 */
const text = (style: TextStyle, extra: Partial<TextElement> = {}): TextElement => ({
    id: "t", type: "text", x: 0, y: 0, w: 0.5, h: 0.5, content: "one\ntwo", format: "plain", style, ...extra,
});
const draw = (element: SlideElement) => render(<Slide slide={{ id: "s", elements: [element] }} width={960} />).container;
const box = (style: TextStyle, extra?: Partial<TextElement>) =>
    draw(text(style, extra)).querySelector<HTMLElement>("[data-fancy-slides-element]")!.firstElementChild as HTMLElement;

describe("a text box", () => {
    it("states nothing new when the element states nothing new", () => {
        const { style } = box({ fontSize: 40, color: "#111111" });
        expect(style.padding).toBe("0px");
        expect(style.background).toBe("transparent");
        expect(style.outline).toBe("none");
        expect([style.borderRadius, style.letterSpacing, style.textTransform, style.boxSizing]).toEqual(["", "", "", ""]);
    });

    it("draws fill, radius and an outline that lies on the edge", () => {
        const { style } = box({ fill: "#fee2e2", radius: 24, border: { width: 8, color: "#dc2626", style: "dash" } });
        expect(style.background).toBe("rgb(254, 226, 226)");
        expect(style.borderRadius).toBe("12px");
        expect(style.outline).toBe("4px dashed #dc2626");
        expect(style.outlineOffset).toBe("-2px");
    });

    it.each([["dotted", "dotted"], ["dot", "dotted"], ["sysDot", "dotted"], ["dashed", "dashed"], ["dash", "dashed"], ["solid", "solid"]])("draws an outline that says %s as %s", (word, drawn) => {
        expect(box({ border: { width: 8, color: "#dc2626", style: word } }).style.outline).toBe(`4px ${drawn} #dc2626`);
    });

    it.each([["none"], [false as const]])("draws no fill for %j", (fill) => {
        expect(box({ fill }).style.background).toBe("transparent");
    });

    it("draws an accent bar and keeps the words clear of it", () => {
        const { style } = box({ accentBar: { color: "#0f766e", width: 16 }, fill: "#ecfdf5" });
        expect(style.background).toContain("linear-gradient(to right, rgb(15, 118, 110) 8px, rgb(236, 253, 245) 8px)");
        expect(parseFloat(style.paddingLeft)).toBeCloseTo(8 + (8 * 960) / 720, 6);
        expect(box({ accentBar: { side: "right" } }).style.background).toContain("to left");
    });

    it("draws padding, letter spacing and capitals", () => {
        const { style } = box({ padding: { left: 40, top: 20 }, letterSpacing: 6, caps: "all" });
        expect([style.paddingLeft, style.paddingTop]).toEqual(["20px", "10px"]);
        expect(style.letterSpacing).toBe("3px");
        expect(style.textTransform).toBe("uppercase");
        expect(box({ caps: "small" }).style.fontVariantCaps).toBe("small-caps");
    });

    it.each(["plain", "markdown"] as const)("spaces %s paragraphs, but not above the first", (format) => {
        const paragraphs = [...box({ spaceBefore: 16, spaceAfter: 8 }, { format }).children].filter((c) => c.tagName === "DIV") as HTMLElement[];
        expect(paragraphs.map((p) => [p.style.marginTop, p.style.marginBottom])).toEqual([["0px", "4px"], ["8px", "4px"]]);
    });

    it("hands a stated line height on to markdown, which sets its own", () => {
        const rendered = (style: TextStyle) => box(style, { format: "markdown" }).querySelector<HTMLElement>("[data-react-fancy-content-renderer]")!.style.lineHeight;
        expect(rendered({ lineHeight: 2 })).toBe("2");
        expect(rendered({})).toBe("1.6");
    });

    it("counts numbered lines, starting again after any other line", () => {
        expect(lineMarkers(["- a", "- b", "c", "- d"], "number")).toEqual(['"1. "', '"2. "', null, '"1. "']);
        expect(lineMarkers(["- a"], "none")).toEqual(["none"]);
        expect(lineMarkers(["- a"], '"')).toEqual(['"\\" "']);
        expect(lineMarkers(["- a"], undefined)).toBeNull();
        const paragraphs = box({ bullet: "number" }, { format: "markdown", content: "- a\n- b" }).querySelectorAll<HTMLElement>("[data-fancy-slides-paragraph]");
        expect(paragraphs[1]!.style.getPropertyValue("--fs-marker")).toBe('"2. "');
    });
});

describe("where markdown lines stand in their box", () => {
    const lines = (content: string, style: TextStyle, extra: Partial<TextElement> = {}, paraReveal?: { revealed: number; firingParaIndex: number }) =>
        [...render(<TextElementRenderer element={text(style, { format: "markdown", content, ...extra })} slideWidthPx={960} paraReveal={paraReveal as never} />).container.querySelectorAll<HTMLElement>("[data-fancy-slides-paragraph]")];

    it("gives each line its own height, so that verticalAlign has something to place", () => {
        const drawn = lines("one\n- two\nthree", { verticalAlign: "bottom" });
        expect(drawn).toHaveLength(3);
        // They had 100% each, shrank to an equal share, and filled the box.
        for (const line of drawn) expect(getComputedStyle(line).height).not.toBe("100%");
    });

    it("keeps a blank line as tall as a line", () => {
        const [, blank, last] = lines("one\n\nthree", {});
        expect(blank!.style.minHeight).toBe("1.6em");
        expect(last!.style.minHeight).toBe("");
        expect(lines("one\n\nthree", { lineHeight: 2 })[1]!.style.minHeight).toBe("2em");
    });

    it("holds the place of the lines still to come, unless the text starts at the top", () => {
        const reveal = { revealed: 1, firingParaIndex: 0 };
        const { container } = render(<TextElementRenderer element={text({ verticalAlign: "middle" }, { format: "markdown", content: "one\ntwo" })} slideWidthPx={960} paraReveal={reveal as never} />);
        const waiting = container.querySelector<HTMLElement>("[data-fancy-slides-waiting]")!;
        expect([waiting.textContent!.trim(), waiting.style.visibility]).toEqual(["two", "hidden"]);
        expect(lines("one\ntwo", { verticalAlign: "middle" }, {}, reveal)).toHaveLength(1);
        const top = render(<TextElementRenderer element={text({}, { format: "markdown", content: "one\ntwo" })} slideWidthPx={960} paraReveal={reveal as never} />);
        expect(top.container.textContent).not.toContain("two");
    });
});

describe("a link on an element", () => {
    const link = (href: string) => draw(text({}, { href })).querySelector("a");
    it("is drawn for a web address", () => expect(link("https://example.com/")!.getAttribute("href")).toBe("https://example.com/"));
    it.each(["javascript:alert(1)", `java${String.fromCharCode(10)}script:alert(1)`, " javascript:alert(1)"])("is not drawn for %j, and the words stay", (href) => {
        expect(link(href)).toBeNull();
        expect(draw(text({}, { href })).textContent).toContain("one");
    });
});

describe("a build on a rotated element", () => {
    it("moves without `transform`, which holds the angle", () => {
        expect(BUILD_KEYFRAMES).not.toMatch(/transform\s*:/);
        expect(BUILD_KEYFRAMES).toContain("translate: -24% 0");
        expect(BUILD_KEYFRAMES).toContain("scale: 0.8");
        const element = text({}, { rotation: 30, animation: { effect: "zoom" } });
        const { container } = render(<Slide slide={{ id: "s", elements: [element] }} width={960} buildStep={1} />);
        expect(container.querySelector<HTMLElement>("[data-fancy-slides-element]")!.style.transform).toBe("rotate(30deg)");
    });
});

describe("a table", () => {
    const table = (extra: Partial<TableElement>) => {
        const element = { id: "t", type: "table", x: 0, y: 0, w: 1, h: 1, columns: [{ key: "a" }, { key: "b" }, { key: "c" }], rows: [], ...extra } as TableElement;
        return render(
            <SlideContext.Provider value={{ theme: { name: "t" }, isDark: false, slideWidthPx: 960 }}>
                <TableHost element={element} />
            </SlideContext.Provider>,
        ).container;
    };
    const cell = (container: HTMLElement, words: string) => [...container.querySelectorAll<HTMLElement>("th, td")].find((c) => c.textContent === words)! as HTMLTableCellElement;

    it("merges cells and does not draw the covered ones", () => {
        const container = table({ rows: [{ a: { text: "wide", colSpan: 2, rowSpan: 2 }, b: "", c: "x" }, { a: "", b: "", c: "y" }, { a: "p", b: "q", c: { text: "z", colSpan: 9 } }] });
        expect([cell(container, "wide").colSpan, cell(container, "wide").rowSpan]).toEqual([2, 2]);
        expect([...container.querySelectorAll("tbody tr")].map((tr) => tr.children.length)).toEqual([2, 1, 3]);
        expect(cell(container, "z").colSpan).toBe(1);
    });

    it("draws a rule per side, `outer` on the table's own edges and `inner` between", () => {
        const container = table({
            style: { header: false, borders: { outer: { width: 8, color: "#ff0000" }, inner: { width: 4, color: "#00ff00", style: "dash" } } },
            rows: [{ a: "tl", b: { text: "tm", borders: { bottom: { width: 6, color: "#0000ff", style: "dot" } } }, c: "tr" }, { a: "bl", b: { text: "bm", borders: false }, c: "br" }],
        });
        const { style } = cell(container, "tl");
        expect([style.borderLeft, style.borderTop]).toEqual(["4px solid rgb(255, 0, 0)", "4px solid rgb(255, 0, 0)"]);
        expect([style.borderRight, style.borderBottom]).toEqual(["2px dashed rgb(0, 255, 0)", "2px dashed rgb(0, 255, 0)"]);
        expect(cell(container, "tm").style.borderBottom).toBe("3px dotted rgb(0, 0, 255)");
        expect(cell(container, "bm").style.borderLeftStyle).toBe("none");
    });

    it.each([["dashed", "dashed"], ["dotted", "dotted"], ["solid", "solid"]])("draws a rule that says %s", (word, drawn) => {
        const container = table({ style: { header: false, borders: { inner: { width: 4, color: "#00ff00", style: word } } }, rows: [{ a: "tl", b: "tm", c: "tr" }] } as Partial<TableElement>);
        expect(cell(container, "tl").style.borderRight).toBe(`2px ${drawn} rgb(0, 255, 0)`);
    });

    it("fills its box, whatever stylesheet the page has", () => {
        for (const extra of [{}, { style: { header: false } }, { rows: [{ a: { text: "wide", colSpan: 2 }, b: "", c: "x" }] }] as Partial<TableElement>[]) {
            const container = table({ rows: [{ a: "x", b: "y", c: "z" }], ...extra });
            const sheet = document.createElement("style");
            sheet.textContent = css;
            container.append(sheet);
            expect(getComputedStyle(container.querySelector("table")!).width).toBe("100%");
        }
    });

    it("keeps the column widths when a merged cell stands on them", () => {
        const container = table({
            columns: [{ key: "a", width: 0.5 }, { key: "b", width: 0.25 }, { key: "c", width: 0.25 }],
            style: { header: false },
            rows: [{ a: { text: "wide", colSpan: 2 }, b: "", c: "x" }],
        });
        expect([...container.querySelectorAll<HTMLElement>("col")].map((c) => c.style.width)).toEqual(["50%", "25%", "25%"]);
        expect(table({ rows: [{ a: "x", b: "y", c: "z" }] }).querySelector("col")).toBeNull();
    });

    it("reads a row's cells from `cells`, keyed or in order, and keeps what the row says beside them", () => {
        const container = table({ style: { header: false }, rows: [{ cells: { a: "k1", b: "k2" }, height: 100 }, { cells: ["p1", "p2", "p3"], fill: "#ff0000" }] });
        expect([...container.querySelectorAll("tr")].map((tr) => [...tr.children].map((c) => c.textContent))).toEqual([["k1", "k2", ""], ["p1", "p2", "p3"]]);
        expect(container.querySelector("tr")!.style.height).toBe("50px");
        expect(cell(container, "p2").style.backgroundColor).toBe("rgb(255, 0, 0)");
        // The editor saves rows in the keyed form, and must not lose the height.
        expect(tableRowsAsRecords([{ cells: { a: "k" }, height: 100 }], [{ key: "a" }] as never)).toEqual([{ a: "k", height: 100 }]);
        // A column of that name is a column.
        expect(table({ columns: [{ key: "cells" }], style: { header: false }, rows: [{ cells: { text: "mine" } }] }).textContent).toContain("mine");
    });

    it("draws padding, letter spacing, capitals and stated row heights", () => {
        const container = table({
            style: { header: { height: 120 }, body: { height: 80 }, padding: 20 },
            rows: [{ a: { text: "k", letterSpacing: 4, caps: "all", padding: { left: 60 } }, b: "", c: "" }, { a: "tall", b: "", c: "", height: 200 }],
        });
        const { style } = cell(container, "k");
        expect([style.letterSpacing, style.textTransform, style.paddingLeft]).toEqual(["2px", "uppercase", "30px"]);
        expect(cell(container, "tall").style.padding).toBe("10px");
        expect([...container.querySelectorAll("tr")].map((tr) => tr.style.height)).toEqual(["60px", "40px", "100px"]);
    });
});
