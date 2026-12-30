import { fontStack } from "../../../utils/font-stack";
import { useId, type CSSProperties } from "react";
import { ContentRenderer, Editor } from "@particle-academy/react-fancy";
import type { TextElement, Theme } from "../../../types";
import { resolveTheme } from "../../../theme/theme-utils";
import { splitParagraphs, textBlocks, type ParaReveal } from "../../../utils/builds";
import { boxDecoration, defaultInsets, letterCss, lineMarkers, statedInsets } from "../../../utils/text-box";
import { buildEnterStyle } from "../../Slide/builds-style";
import { PRESENTATION_EDITOR_ACTIONS, normalizeSlideMarkdown } from "./editor-preset";

export interface TextElementRendererProps {
    element: TextElement;
    theme?: Theme;
    /** Rendered slide width in px (for font-size scaling). */
    slideWidthPx: number;
    /**
     * Edit mode — when true, the element is potentially editable.
     * The textarea actually becomes pointer-interactive only when both
     * `editing` and `selected` are true, so the first click on an
     * unselected text element selects it (handled by the parent Slide)
     * rather than landing on the textarea.
     */
    editing?: boolean;
    /** Element is selected — gates whether the textarea grabs pointer events. */
    selected?: boolean;
    /** Called when the user edits the content (only fires when the textarea is focusable). */
    onContentChange?: (content: string) => void;
    /**
     * By-paragraph reveal state, set by `<Slide>` in viewer mode when this text
     * element has a `byParagraph` animation. When present, the renderer splits
     * `content` on `"\n"` and shows only the first `revealed` paragraphs,
     * animating the one at `firingParaIndex`. Ignored in editing mode (the full
     * text always renders so authors can position/edit it).
     */
    paraReveal?: ParaReveal;
    /**
     * Drawn as the words inside a shape, the way the pptx file has them:
     * PowerPoint's insets, no gap between paragraphs, the file's heading sizes,
     * and no box of its own. Set by `ShapeElementRenderer`.
     */
    label?: boolean;
}

/** Heading sizes against the text around them, `#` to `###`. */
const HEADINGS = [1.6, 1.35, 1.15];
const LABEL_HEADINGS = [1.8, 1.45, 1.2];

/**
 * Renderer for `text` elements. Three formats:
 *
 *   - `"markdown"` (default) — parsed via react-fancy's ContentRenderer.
 *     Bullets, bold/italic, code spans, links, headings.
 *   - `"html"` — parsed sanitized HTML via ContentRenderer's html path.
 *   - `"plain"` — raw text rendered into a single block; preserves newlines
 *     via `white-space: pre-wrap`.
 *
 * In editing mode + when the element is selected, the renderer swaps to a
 * textarea showing the raw source. Edits flow back via `onContentChange`.
 */
export function TextElementRenderer({
    element,
    theme,
    slideWidthPx,
    editing = false,
    selected = false,
    onContentChange,
    paraReveal,
    label = false,
}: TextElementRendererProps) {
    const t = resolveTheme(theme);
    const style = element.style ?? {};
    const designWidth = t.slideWidth ?? 1920;
    const scale = slideWidthPx / designWidth;
    const format = element.format ?? "markdown";
    const scopeId = useId();

    const units = { scale, pt: slideWidthPx / 720 };
    const insets = statedInsets(style, units) ?? (label ? defaultInsets(units) : null);
    // Set only when the element asks for one of these, so that any other
    // element is drawn exactly as it was before they existed.
    const boxCss: CSSProperties = {
        ...(label ? null : boxDecoration(style, units)),
        ...(insets ? { boxSizing: "border-box", padding: `${insets.top}px ${insets.right}px ${insets.bottom}px ${insets.left}px` } : null),
        ...letterCss(style, scale),
    };

    const css: CSSProperties = {
        fontFamily: fontStack(style.fontFamily ?? t.fonts?.body),
        fontSize: `${(style.fontSize ?? 28) * scale}px`,
        fontWeight: weight(style.weight) ?? 400,
        fontStyle: style.italic ? "italic" : "normal",
        textDecoration: style.underline ? "underline" : "none",
        color: style.color ?? t.colors?.text,
        textAlign: style.align ?? "left",
        // PowerPoint's single spacing (~1.2), which is what dark-slide writes
        // when no lineHeight is set. 1.4 drew every box taller than it prints.
        lineHeight: style.lineHeight ?? 1.2,
        display: "flex",
        flexDirection: "column",
        justifyContent:
            style.verticalAlign === "middle" ? "center" : style.verticalAlign === "bottom" ? "flex-end" : "flex-start",
        width: "100%",
        height: "100%",
        padding: 0,
        margin: 0,
        outline: "none",
        background: "transparent",
        whiteSpace: format === "plain" ? "pre-wrap" : "normal",
        wordBreak: "break-word",
        // Text runs past its box, as it does in PowerPoint and LibreOffice.
        // Clipping it hid lines the exported file shows.
        overflow: "visible",
        ...boxCss,
    };

    // Space between paragraphs, when it is stated. PowerPoint gives the first
    // paragraph of a box none above it.
    const spaced = label || style.spaceBefore !== undefined || style.spaceAfter !== undefined;
    // ContentRenderer's own line height is 1.6 when nothing is stated.
    const lineHeight = style.lineHeight ?? (label || format === "plain" ? 1.2 : 1.6);
    const paragraphCss = (i: number, line: string, marker: string | null | undefined): CSSProperties => ({
        ...(spaced
            ? {
                  marginTop: i === 0 ? 0 : (style.spaceBefore ?? 0) * scale,
                  marginBottom: (style.spaceAfter ?? 0) * scale,
              }
            : null),
        // An empty line has nothing in it to give it a height.
        ...(line.trim() === "" ? { minHeight: `${lineHeight}em` } : null),
        ...(marker ? ({ "--fs-marker": marker } as CSSProperties) : null),
    });

    // Edit mode is gated by selection: an unselected element in the editor
    // still shows the parsed markdown so the user sees the real layout.
    // Clicking selects → the react-fancy Editor appears, a WYSIWYG rich-text
    // surface tuned for presentations (bold / italic / heading / bullets).
    // Edits emit markdown, normalized to the line-based paragraph model the
    // slide content + dark-slide writer commit to. The Editor is keyed by the
    // element id because it loads its value once on mount (it's uncontrolled
    // after that), so selecting a different element remounts it with the right
    // content. Scoped CSS strips the Editor's card chrome and matches the
    // element's scaled typography so editing looks like the live slide.
    if (editing && selected) {
        const fontPx = Math.round((style.fontSize ?? 28) * scale);
        const lh = style.lineHeight ?? 1.2;
        const editScope = scopeId;
        return (
            <div
                data-fs-edit-scope={editScope}
                style={{
                    width: "100%",
                    height: "100%",
                    pointerEvents: "auto",
                    cursor: "text",
                    textAlign: style.align ?? "left",
                    color: style.color ?? t.colors?.text,
                    fontFamily: fontStack(style.fontFamily ?? t.fonts?.body),
                    ...boxCss,
                }}
                // Keep editing interactions (toolbar clicks, text selection) from
                // bubbling to the Slide's element drag / deselect handlers.
                onPointerDown={(e) => e.stopPropagation()}
            >
                <style>{`
                    [data-fs-edit-scope="${editScope}"] [data-react-fancy-editor] {
                        border: none; background: transparent; border-radius: 0;
                        height: 100%; display: flex; flex-direction: column; overflow: hidden;
                    }
                    [data-fs-edit-scope="${editScope}"] [data-react-fancy-editor-toolbar] {
                        background: color-mix(in srgb, var(--fancy-surface-muted,#f4f4f5) 85%, transparent); border-radius: 6px 6px 0 0;
                        padding: 2px 4px;
                    }
                    [data-fs-edit-scope="${editScope}"] [data-react-fancy-editor-content] {
                        flex: 1; min-height: 0; padding: 4px 2px; overflow: auto;
                        font-size: ${fontPx}px; line-height: ${lh};
                    }
                    [data-fs-edit-scope="${editScope}"] [data-react-fancy-editor-content] :is(p, ul, ol, li) { font-size: inherit; margin: 0; }
                    [data-fs-edit-scope="${editScope}"] [data-react-fancy-editor-content] :where(p, li) + :where(p, li, ul, ol) { margin-top: 0.4em; }
                    [data-fs-edit-scope="${editScope}"] [data-react-fancy-editor-content] h1 { font-size: 1.6em; font-weight: 700; margin: 0; }
                    [data-fs-edit-scope="${editScope}"] [data-react-fancy-editor-content] h2 { font-size: 1.35em; font-weight: 700; margin: 0; }
                    [data-fs-edit-scope="${editScope}"] [data-react-fancy-editor-content] h3 { font-size: 1.15em; font-weight: 600; margin: 0; }
                `}</style>
                <Editor
                    key={element.id}
                    value={element.content}
                    onChange={(md) => onContentChange?.(normalizeSlideMarkdown(md))}
                    outputFormat="markdown"
                    lineSpacing={lh}
                >
                    <Editor.Toolbar actions={PRESENTATION_EDITOR_ACTIONS} />
                    <Editor.Content />
                </Editor>
            </div>
        );
    }

    // Scope the ContentRenderer's prose styles so element-level typography
    // (fontSize, weight, align) wins over the global prose CSS. We render a
    // tiny inline style block that targets only this instance via the
    // generated useId scope.
    //
    // CRITICAL: ContentRenderer wraps its content in `text-sm` plus per-tag
    // Tailwind utilities (`[&_h1]:text-2xl`, etc). Those have higher
    // specificity than the inline `fontSize` we set on the wrapper, so
    // without forced overrides the slide text ignores `style.fontSize` AND
    // ignores the slide's resolution scaling — that's why thumbnails were
    // rendering text at ~14px instead of (fontSize × scale)px.
    //
    // We double the attribute-selector to outrank Tailwind's
    // `[&_h2]:text-xl`-style utilities, and re-express heading sizes in
    // `em` so they remain proportional as the slide scales.
    const proseScope = `[data-fs-text-scope="${scopeId}"]`;
    const doubleScope = `${proseScope}${proseScope}`;
    const headings = label ? LABEL_HEADINGS : HEADINGS;
    const markers = lineMarkers(splitParagraphs(element.content), style.bullet);
    const proseStyle = (
        <style>{`
            ${proseScope} > div { width: 100%; font-size: inherit; }
            ${doubleScope} :is(p, ul, ol, li, blockquote, h1, h2, h3, h4, h5, h6, pre, code, strong, em, a) {
                font-size: inherit;
            }
            ${doubleScope} h1 { font-size: ${headings[0]}em; font-weight: 700; }
            ${doubleScope} h2 { font-size: ${headings[1]}em; font-weight: 700; }
            ${doubleScope} h3 { font-size: ${headings[2]}em; font-weight: 600; }
            ${proseScope} :where(p, ul, ol, h1, h2, h3, h4, h5, h6, pre, blockquote) {
                margin: 0;
                padding: 0;
            }
            ${proseScope} :where(p, li) + :where(p, li, ul, ol) { margin-top: 0.4em; }
            ${proseScope} > [data-fancy-slides-paragraph] + :is([data-fancy-slides-paragraph], [data-fancy-slides-waiting]):not(:empty) { margin-top: 0.4em; }
            ${proseScope} :where(ul, ol) { padding-left: 1.4em; }
            ${proseScope} :where(strong) { font-weight: ${Math.max(700, weight(style.weight) ?? 400 + 200)}; }
            ${proseScope} :where(a) { color: inherit; text-decoration: underline; }
            ${proseScope} :where(code) { font-family: ${t.fonts?.mono ?? "monospace"}; }
            ${markers ? `${doubleScope} li { list-style-type: var(--fs-marker, disc); }` : ""}
        `}</style>
    );

    // Render one chunk of content in the element's format. Reused for the whole
    // element and for each paragraph in a by-paragraph build.
    const renderChunk = (content: string) =>
        format === "plain" ? (
            content
        ) : (
            <ContentRenderer
                value={content}
                format={format === "html" ? "html" : "markdown"}
                // It sets its own line height, so a stated one has to be handed on.
                lineSpacing={label ? lineHeight : style.lineHeight}
            />
        );

    // ─── By-paragraph build reveal ──────────────────────────────────────────
    // When `<Slide>` hands us a paraReveal, split the content and show only the
    // first `revealed` paragraphs, animating the one that just fired. We always
    // render the prose scope wrapper so markdown/html paragraphs keep their
    // typography. Each line of markdown renders through the same path, so a
    // bullet line ("- …") renders as its own list item.
    if (paraReveal) {
        const paras = splitParagraphs(element.content);
        // Text that hangs from the middle or the bottom would move with every
        // line that arrives, so the lines still to come hold their place.
        const holds = style.verticalAlign === "middle" || style.verticalAlign === "bottom";
        return (
            <div data-fs-text-scope={scopeId} style={css}>
                {proseStyle}
                {paras.map((para, i) => {
                    if (i >= paraReveal.revealed) {
                        // not yet built
                        return holds ? (
                            <div key={i} style={{ whiteSpace: format === "plain" ? "pre-wrap" : "normal", ...paragraphCss(i, para, markers?.[i]), visibility: "hidden" }} data-fancy-slides-waiting={i}>
                                {renderChunk(para)}
                            </div>
                        ) : null;
                    }
                    const firing = i === paraReveal.firingParaIndex && !!element.animation;
                    const enter = firing
                        ? buildEnterStyle(element.animation!, element.animation!.delay ?? 0)
                        : null;
                    return (
                        <div
                            key={i}
                            className={firing ? "fs-build-enter" : undefined}
                            style={{ whiteSpace: format === "plain" ? "pre-wrap" : "normal", ...paragraphCss(i, para, markers?.[i]), ...enter }}
                            data-fancy-slides-paragraph={i}
                        >
                            {renderChunk(para)}
                        </div>
                    );
                })}
            </div>
        );
    }

    if (format === "plain") {
        if (!spaced) return <div style={css}>{element.content}</div>;
        return (
            <div style={css}>
                {element.content.split("\n").map((line, i) => (
                    <div key={i} style={paragraphCss(i, line, null)}>
                        {line}
                    </div>
                ))}
            </div>
        );
    }

    // ─── Static (non-build) render ──────────────────────────────────────────
    // Render line-by-line, mirroring the by-paragraph path above, so a single
    // `"\n"` is a hard line/paragraph break — the canonical line-based model the
    // rest of the system commits to (`splitParagraphs`, `normalizeSlideMarkdown`,
    // dark-slide's `explode("\n", …)` pptx export). Passing the whole multi-line
    // string to a markdown renderer would instead treat a lone `"\n"` as a
    // CommonMark soft break (a space), collapsing bullet lists and
    // "label + description" blocks onto one wrapped line.
    const lines = textBlocks(element.content, format);
    return (
        <div data-fs-text-scope={scopeId} style={css}>
            {proseStyle}
            {lines.map((line, i) => (
                <div key={i} style={paragraphCss(i, line, markers?.[i])} data-fancy-slides-paragraph={i}>
                    {renderChunk(line)}
                </div>
            ))}
        </div>
    );
}

function weight(w: "normal" | "medium" | "semibold" | "bold" | number | undefined): number | undefined {
    if (typeof w === "number") return w;
    if (w === "normal") return 400;
    if (w === "medium") return 500;
    if (w === "semibold") return 600;
    if (w === "bold") return 700;
    return undefined;
}
