// @vitest-environment jsdom
/**
 * The editor, viewer and presenter interface reads the kit's `--fancy-*` tokens,
 * so a theme pack restyles it, and every fallback is the colour it painted before.
 *
 * The DECK is the other half: its theme and elements are document data, saved,
 * exported and read as hex, so no token may appear in them.
 */
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, render } from "../../test-dom";
import { Badge } from "@particle-academy/react-fancy";
import { DeckEditorProvider, useDeckEditor } from "../../components/DeckEditor";
import { EditorToolbar } from "../../components/EditorToolbar";
import { PresenterView } from "../../components/PresenterView/PresenterView";
import { SlideThumbnail } from "../../components/SlideThumbnail/SlideThumbnail";
import { SlideViewer } from "../../components/SlideViewer/SlideViewer";
import { STAGE_SURFACE } from "../../utils/zoom";
import { resolveCell } from "../../utils/table-style";
import * as themes from "../default-theme";
import type { Deck } from "../../types";

afterEach(cleanup);

/** What CSS computes for `value` when only `tokens` are set. jsdom does not substitute var(). */
function resolve(value: string, tokens: Record<string, string> = {}): string {
    let out = value;
    const inner = /var\(\s*(--[\w-]+)\s*(?:,((?:[^()]|\([^()]*\))*))?\)/;
    for (let m = inner.exec(out); m; m = inner.exec(out)) {
        out = out.slice(0, m.index) + (tokens[m[1]!] ?? (m[2] ?? "").trim()) + out.slice(m.index + m[0].length);
    }
    return out.replace(/,\s+/g, ",");
}

const deck = { id: "d", title: "T", slides: [{ id: "s0", elements: [] }] } as unknown as Deck;
const styleOf = (el: Element | null | undefined) => el!.getAttribute("style")!;

describe("interface", () => {
    it("presenter: released colours with no token, the token when set", () => {
        const { container } = render(<PresenterView deck={deck} />);
        const notes = styleOf(container.querySelector("pre"));
        const button = styleOf([...container.querySelectorAll("button")].find((b) => b.textContent!.includes("Next")));
        expect(resolve(notes)).toContain("color: rgba(248,250,252,0.92)");
        expect(resolve(notes)).toContain("background: rgba(255,255,255,0.04)");
        expect(resolve(notes)).toContain("1px solid rgba(255,255,255,0.08)");
        expect(resolve(button)).toContain("background: rgba(255,255,255,0.08)");

        const themed = { "--fancy-text-dark": "TEXT", "--fancy-border-dark": "BORDER", "--fancy-surface-muted-dark": "MUTED" };
        for (const css of [notes, button]) {
            expect(resolve(css, themed)).toContain("color: TEXT");
            expect(resolve(css, themed)).toContain("1px solid BORDER");
            expect(resolve(css, themed)).toContain("background: MUTED");
        }
    });

    it("viewer: the counter and arrows keep their contrast pair when a pack changes the surface", () => {
        const { container } = render(<SlideViewer deck={{ ...deck, slides: [...deck.slides, { id: "s1", elements: [] }] } as Deck} />);
        const counter = styleOf(container.querySelector('[aria-label="Slide counter"]'));
        const nav = styleOf(container.querySelector(".fs-nav"));
        expect(resolve(counter)).toContain("color-mix(in srgb,#0f172a 60%,transparent)");
        expect(resolve(nav)).toContain("color-mix(in srgb,#0f172a 55%,transparent)");
        const themed = { "--fancy-surface-dark": "SURFACE", "--fancy-text-dark": "TEXT" };
        expect(resolve(counter, themed)).toContain("SURFACE 60%");
        expect(resolve(counter, themed)).toContain("color: TEXT");
    });

    it("thumbnail: the active ring is the accent", () => {
        const { container } = render(<SlideThumbnail slide={deck.slides[0]!} active />);
        const css = styleOf(container.querySelector(".fs-thumbnail"));
        expect(resolve(css)).toContain("2px solid #8b5cf6");
        expect(resolve(css)).toContain("color-mix(in srgb,#8b5cf6 20%,transparent)");
        expect(resolve(css, { "--fancy-p-accent-500": "ACCENT" })).toContain("2px solid ACCENT");
    });

    it("theme picker badge: the released zinc badge with no token, and every colour has a token", () => {
        const { container } = render(<EditorToolbar themeName="midnight" />);
        const badge = [...container.querySelectorAll("[data-react-fancy-badge]")].find((b) => b.textContent === "midnight")!;
        const released = render(<Badge size="sm" color="zinc" />).container.querySelector("[data-react-fancy-badge]")!;
        // A class's colour as the page resolves it: "bg-zinc-100" and an unset token over zinc-100 are the same.
        const paint = (el: Element, tokens?: Record<string, string>) =>
            [...el.classList]
                .map((c) => c.replace("[color:", "").replace("]", ""))
                .map((c) => (c.includes("var(") ? resolve(c, { ...ZINC, ...tokens }) : c))
                .sort();
        const ZINC = Object.fromEntries([100, 300, 700, 900].map((n) => ["--color-zinc-" + n, "zinc-" + n]));
        expect(paint(released)).toContain("bg-zinc-100");
        expect(paint(badge)).toEqual(paint(released));

        const themed = paint(badge, {
            "--fancy-surface-muted": "A",
            "--fancy-text-soft": "B",
            "--fancy-surface-dark": "C",
            "--fancy-text-soft-dark": "D",
        });
        expect(themed).toEqual(expect.arrayContaining(["bg-A", "text-B", "dark:bg-C/30", "dark:text-D"]));
        expect(themed.join(" ")).not.toContain("zinc");
    });

    it("stage surround: a token beats Tailwind's palette, and --fs-stage-surface beats both", () => {
        const tailwind = { "--color-secondary-100": "ZINC" };
        expect(resolve(STAGE_SURFACE)).toBe("#f4f4f5");
        expect(resolve(STAGE_SURFACE, tailwind)).toBe("ZINC");
        expect(resolve(STAGE_SURFACE, { ...tailwind, "--fancy-surface-muted": "TOKEN" })).toBe("TOKEN");
        expect(resolve(STAGE_SURFACE, { "--fancy-surface-muted": "TOKEN", "--fs-stage-surface": "HOST" })).toBe("HOST");
    });
});

describe("the deck is document data", () => {
    it("no built-in theme holds a CSS variable", () => {
        expect(JSON.stringify(themes)).not.toContain("var(");
    });

    it("a table on a dark built-in theme gets a dark stripe, not the light default", () => {
        const { surface: _surface, ...colors } = themes.darkTheme.colors!;
        const look = resolveCell(
            { type: "table" } as never,
            { ...themes.darkTheme, colors },
            { key: "a" } as never,
            "x",
            { header: false, bodyIndex: 1 },
        );
        expect(look.fill).not.toBe("#F8FAFC");
    });

    it("an inserted shape is saved with a plain colour", () => {
        let next: Deck | undefined;
        let insert: (shape: "rect") => void = () => {};
        function Grab() {
            insert = useDeckEditor().insert.shape as typeof insert;
            return null;
        }
        render(
            <DeckEditorProvider value={{ ...deck, theme: themes.defaultTheme }} onChange={(d) => void (next = d)}>
                <Grab />
            </DeckEditorProvider>,
        );
        act(() => insert("rect"));
        expect(JSON.stringify(next!.slides[0]!.elements)).toContain('"stroke":"#8b5cf6"');
        expect(JSON.stringify(next)).not.toContain("var(");
    });
});

/** Whole files that hold document data, and why. */
const DATA_FILES: Record<string, string> = {
    "theme/default-theme.ts": "deck themes: saved and exported",
    "utils/chart-presets.ts": "series colours written into the deck",
    "utils/table-style.ts": "table defaults, matched to dark-slide's export",
    "utils/text-box.ts": "text box defaults, matched to dark-slide's export",
};

/** Single literals the interface keeps, and why. Removed before the scan. */
const ALLOWED: Array<[file: string, literal: RegExp, why: string]> = [
    ["components/DeckEditor/DeckEditorProvider.tsx", /(?:"rgba\(139,92,246,0\.15\)"|stroke: "#8b5cf6")/g, "a new shape: deck data"],
    ["components/elements/ShapeElement/ShapeElement.tsx", /element\.fill \?\? "[^"]*"|colors\?\.accent \?\? "[^"]*"/g, "a shape's default: deck data"],
    ["components/Slide/Slide.tsx", /colors\?\.background \?\? "#ffffff"/g, "a slide's default background: deck data"],
    ["components/ElementInspector/ElementInspector.tsx", /\?\? "[^"]*"/g, "the value a control edits: deck data"],
    ["components/SlideViewer/SlideViewer.tsx", /blanked \? "#000000"/g, "a blanked screen is black"],
    ["components/SlideThumbnail/SlideThumbnail.tsx", /1px solid rgba\(0,0,0,0\.08\)/g, "a hairline that works on a light or a dark rail"],
    ["*", /0 [\d.]+px [\d.]+px rgba\(0,0,0,[\d.]+\)/g, "shadows"],
];

/** Colour literals, palette classes and hue props left once comments and tokens are gone. */
function literals(source: string): string[] {
    const code = source
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/^\s*\/\/.*$/gm, "")
        .replace(/var\(--fancy-[\w-]+,\s*(?:var\(--color-[\w-]+(?:,\s*#[0-9a-f]+)?\)|#[0-9a-f]+|[a-z]+\([^()]*\))\s*\)/gi, "TOKEN")
        .replace(/var\(--fancy-focus(?:-dark)?, var\(--color-blue-\d+, TOKEN\)\)/g, "TOKEN");
    return [
        ...(code.match(/#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|oklch)\(\s*\d/gi) ?? []),
        ...(code.match(/\b(?:bg|text|border|ring|divide|fill|stroke|outline)-(?:white|black|(?:zinc|gray|slate|red|blue|violet|emerald|green|amber|rose|sky)-\d+)\b/g) ?? []),
        ...(code.match(/\bcolor=\{?"(?:zinc|gray|slate|red|blue|violet|emerald|green|amber|rose|sky)"/g) ?? []),
    ];
}

describe("no colour literal in the interface", () => {
    const files = Object.entries(import.meta.glob("../../**/*.{ts,tsx,css}", { query: "?raw", import: "default", eager: true }))
        .map(([path, source]) => ({ name: path.replace(/^\.\.\/\.\.\//, "").replace(/^\.\.\//, "theme/"), source }))
        .filter(({ name }) => !/__tests__|\.test\.|test-dom|\.d\.ts$/.test(name) && !(name in DATA_FILES));

    it("reads the source it claims to", () => {
        expect(files.length).toBeGreaterThan(30);
        expect(files.find((f) => f.name === "styles.css")?.source).toContain("--fs-stage-surface");
        expect(files.some((f) => f.name === "components/PresenterView/PresenterView.tsx")).toBe(true);
    });

    it("sees a literal, a palette class and a hue, and accepts tokens and intents", () => {
        expect(literals('a = "#64748b"; b = "bg-white"; <B color="red" />')).toHaveLength(3);
        expect(literals('a = "var(--fancy-text,#64748b)"; <B color="danger" />')).toEqual([]);
    });

    it("outside the listed exceptions", () => {
        const found = files.flatMap(({ name, source }) => {
            const rest = ALLOWED.filter(([file]) => file === "*" || file === name).reduce((s, [, re]) => s.replace(re, ""), source);
            return literals(rest).map((c) => `${name}: ${c}`);
        });
        expect(found).toEqual([]);
    });

    it("and every exception is still used", () => {
        const unused = ALLOWED.filter(([file, re]) => !files.some((f) => (file === "*" || file === f.name) && f.source.search(re) >= 0));
        expect(unused.map(([file, re]) => `${file} ${re}`)).toEqual([]);
    });
});
