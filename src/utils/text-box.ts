import type { CSSProperties } from "react";
import type { TextStyle } from "../types";

/** The four distances between a box's edge and its text, in screen pixels. */
export interface Insets {
    left: number;
    right: number;
    top: number;
    bottom: number;
}

/** How long a design pixel and a point are on the rendered slide. */
export interface Units {
    /** Screen px per design px. */
    scale: number;
    /** Screen px per point; a slide is 720pt wide. */
    pt: number;
}

const isNumber = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** The accent bar's width: a stated one is design px, the default is 4pt. */
function barWidth(style: TextStyle, u: Units): number {
    return isNumber(style.accentBar?.width) ? style.accentBar.width * u.scale : 4 * u.pt;
}

/** PowerPoint's own insets, which a box gets in the file when it states none. */
export function defaultInsets(u: Units): Insets {
    return { left: 7.2 * u.pt, right: 7.2 * u.pt, top: 3.6 * u.pt, bottom: 3.6 * u.pt };
}

/**
 * The insets a box STATES, as dark-slide writes them, or null when it states
 * neither padding nor an accent bar (which needs room beside it).
 */
export function statedInsets(style: TextStyle, u: Units): Insets | null {
    const { padding, accentBar } = style;
    if (padding == null && !accentBar) return null;
    const out = defaultInsets(u);
    if (accentBar) out[accentBar.side === "right" ? "right" : "left"] = barWidth(style, u) + 8 * u.pt;
    for (const side of ["left", "right", "top", "bottom"] as const) {
        const stated = isNumber(padding) ? padding : padding?.[side];
        if (isNumber(stated)) out[side] = stated * u.scale;
    }
    return out;
}

/** The CSS border style nearest to a DrawingML dash name. */
export function dashStyle(name: string | undefined): "solid" | "dashed" | "dotted" {
    if (name === undefined || name === "solid") return "solid";
    return name === "dot" || name === "sysDot" || name === "dotted" ? "dotted" : "dashed";
}

/**
 * A text box's fill, accent bar, outline and corners. Empty when it states none.
 *
 * The outline is a CSS `outline` pulled in by half its width, so that it lies ON
 * the edge as PowerPoint draws it and takes no room from the text.
 */
export function boxDecoration(style: TextStyle, u: Units): CSSProperties {
    const css: CSSProperties = {};
    const fill = style.fill && style.fill !== "none" ? String(style.fill) : null;
    if (style.accentBar) {
        const w = barWidth(style, u);
        const bar = style.accentBar.color ?? "#8B5CF6";
        const rest = fill ?? "#FFFFFF";
        css.background = `linear-gradient(to ${style.accentBar.side === "right" ? "left" : "right"}, ${bar} ${w}px, ${rest} ${w}px)`;
    } else if (fill) {
        css.background = fill;
    }
    if (isNumber(style.radius) && style.radius > 0) css.borderRadius = style.radius * u.scale;
    if (style.border && typeof style.border === "object") {
        const w = isNumber(style.border.width) ? style.border.width * u.scale : u.pt;
        if (w > 0) {
            css.outline = `${w}px ${dashStyle(style.border.style)} ${style.border.color ?? "#CBD5E1"}`;
            css.outlineOffset = -w / 2;
        }
    }
    return css;
}

/** Letter spacing and capitals. Empty when the text states neither. */
export function letterCss(style: { letterSpacing?: number; caps?: string }, scale: number): CSSProperties {
    const css: CSSProperties = {};
    if (isNumber(style.letterSpacing) && style.letterSpacing !== 0) css.letterSpacing = `${style.letterSpacing * scale}px`;
    if (style.caps === "small") css.fontVariantCaps = "small-caps";
    if (style.caps === "all" || style.caps === "upper") css.textTransform = "uppercase";
    return css;
}

/**
 * The list marker of each line, as a CSS `list-style-type`, or null for a line
 * that is no list item. Null as a whole when the box states no marker.
 *
 * `number` counts a run of items and starts again after any other line, as
 * PowerPoint does. Every line is its own list in the page, so the count cannot
 * be left to the browser.
 */
export function lineMarkers(lines: string[], bullet: TextStyle["bullet"]): (string | null)[] | null {
    if (bullet === undefined || bullet === null || bullet === true) return null;
    let n = 0;
    return lines.map((line) => {
        if (!/^[-*] /.test(line)) {
            n = 0;
            return null;
        }
        n++;
        if (bullet === false || bullet === "none") return "none";
        const marker = bullet === "number" ? `${n}.` : String(bullet);
        return `"${marker.replace(/["\\\n]/g, (c) => (c === "\n" ? " " : `\\${c}`))} "`;
    });
}
