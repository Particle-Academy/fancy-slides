import type { TableColumn, TableElement, Theme } from "../types";

/**
 * A table cell's look, resolved the way dark-slide's `TableResolver` resolves it,
 * so a deck draws here as it prints:
 *
 *     cell > row > column > band (header | stripe | body) > table > theme > default
 *
 * An ABSENT key falls through to the next layer; `false` stops the chain and
 * means off (no fill, no borders). Lengths are design pixels on the deck canvas
 * (`theme.slideWidth`, 1920 by default) and are scaled by the caller.
 *
 * Every key that model has is drawn: fill, text colour, weight, slant,
 * underline, alignment, vertical anchor, size, letter spacing, capitals, face,
 * padding, spans and a rule per side.
 */
export interface CellLook {
    text: string;
    fill: string | null;
    color: string;
    bold: boolean;
    italic: boolean;
    underline: boolean;
    align: "left" | "center" | "right" | "justify";
    anchor: "top" | "middle" | "bottom";
    fontSize: number;
    fontFamily: string | null;
    letterSpacing: number;
    caps: "none" | "small" | "all";
    /** The stated insets, design px; a side nothing states is left out. */
    padding: Partial<Record<Side, number>>;
    /** The rule on each side, or null for none. Widths are design px. */
    borders: Record<Side, CellRule | null>;
}

export type Side = "left" | "right" | "top" | "bottom";

export interface CellRule {
    color: string;
    width: number;
    style: "solid" | "dash" | "dot";
}

/** Which of the table's own edges a cell touches. `outer` rules lie there, `inner` ones elsewhere. */
export type TableEdges = Record<Side, boolean>;

const SIDES: Side[] = ["left", "right", "top", "bottom"];

const STYLE_KEYS = ["fill", "color", "bold", "italic", "underline", "align", "anchor", "fontSize", "letterSpacing", "caps", "fontFamily", "padding", "borders"] as const;

export const DEFAULT_FONT_SIZE = 28;
const DEFAULT_BODY_COLOR = "#0F172A";
const DEFAULT_HEADER_COLOR = "#FFFFFF";
const DEFAULT_ACCENT = "#8B5CF6";
const DEFAULT_STRIPE_FILL = "#F8FAFC";
const DEFAULT_BORDER_COLOR = "#D9DEE4";
/** 0.75pt on a 720pt slide, in design px on the 1920 canvas. */
const DEFAULT_BORDER_PX = 2;

type Layer = Record<string, unknown>;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

function styleKeys(source: unknown): Layer {
    const out: Layer = {};
    if (!isObject(source)) return out;
    for (const k of STYLE_KEYS) {
        if (k in source && source[k] !== null && source[k] !== undefined) out[k] = source[k];
    }
    return out;
}

function themeColor(theme: Theme | undefined, key: "text" | "accent" | "surface" | "background", fallback: string): string {
    const v = theme?.colors?.[key];
    return typeof v === "string" && v !== "" ? v : fallback;
}

function hex6(color: string): string | null {
    const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color.trim());
    if (!m) return null;
    const h = m[1]!;
    return (h.length === 3 ? h.split("").map((c) => c + c).join("") : h).toUpperCase();
}

/** The stripe band dark-slide draws: theme surface; on a dark theme, background 8% toward text; else light. */
function stripeDefault(theme: Theme | undefined): string {
    const surface = theme?.colors?.surface;
    if (typeof surface === "string" && surface !== "") return surface;
    const bg = hex6(themeColor(theme, "background", "#FFFFFF")) ?? "FFFFFF";
    const lum = (299 * parseInt(bg.slice(0, 2), 16) + 587 * parseInt(bg.slice(2, 4), 16) + 114 * parseInt(bg.slice(4, 6), 16)) / 255000;
    if (lum >= 0.5) return DEFAULT_STRIPE_FILL;
    const text = hex6(themeColor(theme, "text", "#F9FAFB")) ?? "F9FAFB";
    let out = "#";
    for (const i of [0, 2, 4]) {
        const x = parseInt(bg.slice(i, i + 2), 16);
        const y = parseInt(text.slice(i, i + 2), 16);
        out += (x + Math.trunc(((y - x) * 8) / 100)).toString(16).toUpperCase().padStart(2, "0");
    }
    return out;
}

function rule(value: unknown): CellRule | null {
    if (!isObject(value)) return null;
    const width = typeof value.width === "number" ? value.width : DEFAULT_BORDER_PX;
    if (width <= 0) return null;
    return {
        color: typeof value.color === "string" ? value.color : DEFAULT_BORDER_COLOR,
        width,
        style: value.style === "dash" || value.style === "dashed" ? "dash" : value.style === "dot" || value.style === "dotted" ? "dot" : "solid",
    };
}

/**
 * One rule per side, as dark-slide's `resolveBorders` picks it: a later layer
 * replaces the rule whole, and within a layer the more exact place wins (one
 * rule for all, `all`, `outer` / `inner`, the side itself).
 */
function cellBorders(layers: Layer[], edges: TableEdges): Record<Side, CellRule | null> {
    const out = {} as Record<Side, CellRule | null>;
    for (const side of SIDES) {
        let value: unknown = {};
        for (const layer of layers) {
            if (!("borders" in layer)) continue;
            const spec = layer.borders;
            if (spec === false || spec === "none") value = null;
            if (!isObject(spec)) continue;
            if (spec.width !== undefined || spec.color !== undefined || spec.style !== undefined) value = spec;
            const band = edges[side] ? "outer" : "inner";
            for (const place of ["all", band, side]) if (place in spec) value = spec[place];
        }
        out[side] = rule(value);
    }
    return out;
}

function cellPadding(value: unknown): Partial<Record<Side, number>> {
    if (typeof value === "number") return { left: value, right: value, top: value, bottom: value };
    const out: Partial<Record<Side, number>> = {};
    if (isObject(value)) for (const side of SIDES) if (typeof value[side] === "number") out[side] = value[side] as number;
    return out;
}

/** A row's stated least height in design px, or undefined. */
export function rowHeight(element: TableElement, row: unknown, header: boolean): number | undefined {
    const style: Layer = isObject((element as { style?: unknown }).style) ? ((element as { style?: unknown }).style as Layer) : {};
    const band = header ? style.header : style.body;
    for (const v of [isObject(row) ? row.height : undefined, isObject(band) ? band.height : undefined]) {
        if (typeof v === "number") return v;
    }
    return undefined;
}

/** Where a cell stands in the grid once the spans are laid out; null when another cell covers it. */
export interface CellSpan {
    colSpan: number;
    rowSpan: number;
}

/**
 * Lay out the spans of the body rows, clamped to the table, as dark-slide does.
 * A covered cell is null and is not drawn: the page would push the rest of the
 * row to the right.
 */
export function cellSpans(rows: Record<string, unknown>[], columns: TableColumn[]): (CellSpan | null)[][] {
    const clamp = (v: unknown, room: number) => Math.max(1, Math.min(typeof v === "number" && Number.isFinite(v) ? Math.trunc(v) : 1, room));
    const out: (CellSpan | null)[][] = rows.map(() => columns.map(() => ({ colSpan: 1, rowSpan: 1 })));
    rows.forEach((row, r) => {
        columns.forEach((column, c) => {
            if (out[r]![c] === null) return;
            const value = row[column.key];
            if (!isObject(value)) return;
            const colSpan = clamp(value.colSpan, columns.length - c);
            const rowSpan = clamp(value.rowSpan, rows.length - r);
            for (let dr = 0; dr < rowSpan; dr++) for (let dc = 0; dc < colSpan; dc++) out[r + dr]![c + dc] = null;
            out[r]![c] = { colSpan, rowSpan };
        });
    });
    return out;
}

/** A cell value: a string/number, or an object carrying `text` and its own style keys. */
export function cellSpec(value: unknown): Layer & { text: string } {
    if (isObject(value) && ("text" in value || "colSpan" in value || "rowSpan" in value || STYLE_KEYS.some((k) => k in value))) {
        return { ...styleKeys(value), text: value.text == null ? "" : String(value.text) };
    }
    if (value == null) return { text: "" };
    if (typeof value === "object") return { text: JSON.stringify(value) };
    return { text: String(value) };
}

/**
 * Resolve one cell. `bodyIndex` counts body rows from 0 (the header is not one);
 * striping applies to odd body rows, as dark-slide stripes them.
 */
export function resolveCell(
    element: TableElement,
    theme: Theme | undefined,
    column: TableColumn,
    value: unknown,
    position: { header: true } | { header: false; bodyIndex: number; row?: unknown },
    edges: TableEdges = { left: true, right: true, top: true, bottom: true },
): CellLook {
    const style: Layer = isObject((element as { style?: unknown }).style) ? ((element as { style?: unknown }).style as Layer) : {};

    const defaults: Layer = { color: themeColor(theme, "text", DEFAULT_BODY_COLOR), align: "left", anchor: "middle", fontSize: DEFAULT_FONT_SIZE };
    let band: Layer = {};
    if (position.header) {
        band = { fill: themeColor(theme, "accent", DEFAULT_ACCENT), color: DEFAULT_HEADER_COLOR, bold: true, ...(isObject(style.header) ? styleKeys(style.header) : {}) };
    } else {
        band = isObject(style.body) ? styleKeys(style.body) : {};
        if (style.stripe !== false && position.bodyIndex % 2 === 1) {
            band = { ...band, fill: stripeDefault(theme), ...(isObject(style.stripe) ? styleKeys(style.stripe) : {}) };
        }
    }
    const spec = position.header ? { text: column.label ?? column.key } : cellSpec(value);
    const rowLayer = position.header ? {} : styleKeys(position.row);
    const layers: Layer[] = [defaults, styleKeys(style), band, styleKeys(column), rowLayer, spec];

    const r: Layer = {};
    for (const layer of layers) {
        for (const [k, v] of Object.entries(layer)) if (k !== "text" && k !== "borders") r[k] = v;
    }

    const fill = r.fill;
    const align = r.align === "center" || r.align === "centre" ? "center" : r.align === "right" ? "right" : r.align === "justify" ? "justify" : "left";
    const anchor = r.anchor === "top" ? "top" : r.anchor === "bottom" ? "bottom" : "middle";
    return {
        text: spec.text,
        fill: fill === false || fill === "none" || fill == null ? null : String(fill),
        color: String(r.color),
        bold: r.bold === true,
        italic: r.italic === true,
        underline: r.underline === true,
        align,
        anchor,
        fontSize: typeof r.fontSize === "number" ? r.fontSize : Number(r.fontSize) || DEFAULT_FONT_SIZE,
        fontFamily: typeof r.fontFamily === "string" ? r.fontFamily : null,
        letterSpacing: typeof r.letterSpacing === "number" ? r.letterSpacing : 0,
        caps: r.caps === "small" ? "small" : r.caps === "all" || r.caps === "upper" ? "all" : "none",
        padding: cellPadding(r.padding),
        borders: cellBorders(layers, edges),
    };
}
