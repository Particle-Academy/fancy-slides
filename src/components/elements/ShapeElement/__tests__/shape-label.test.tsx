// @vitest-environment jsdom
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "../../../../test-dom";
import { ShapeElementRenderer, labelInsets } from "../ShapeElement";
import { DeckEditor, useDeckEditor } from "../../../DeckEditor";
import { reduce } from "../../../../hooks/use-deck-state";
import { darkTheme } from "../../../../theme/default-theme";
import { parseDeck, serializeDeck } from "../../../../utils/serialize";
import type { Deck, DeckOp, ShapeElement } from "../../../../types";

/**
 * Words inside a shape.
 *
 * dark-slide has written `content`, `format` and `style` on a shape since 0.12
 * and reads them back, and this package drew the shape without them.
 *
 * Drawn 960px wide on the 1920 canvas: scale 0.5, and 960 / 720 px to a point.
 */
const PT = 960 / 720;
const shape = (extra: Partial<ShapeElement> = {}): ShapeElement => ({
    id: "s1",
    type: "shape",
    shape: "rect",
    x: 0.1,
    y: 0.1,
    w: 0.4,
    h: 0.4,
    ...extra,
});
const draw = (element: ShapeElement, theme = undefined as Deck["theme"] | undefined) =>
    render(<ShapeElementRenderer element={element} theme={theme} slideWidthPx={960} slideHeightPx={540} />).container;
const label = (container: HTMLElement) => container.querySelector<HTMLElement>("[data-fancy-slides-shape-label]");
const words = (container: HTMLElement) => label(container)!.firstElementChild as HTMLElement;

describe("a shape without words", () => {
    it.each([[undefined], [""]])("is drawn exactly as before (content %j)", (content) => {
        const { container } = render(<ShapeElementRenderer element={shape({ content, style: { fontSize: 40 } })} slideWidthPx={960} slideHeightPx={540} />);
        expect(container.children).toHaveLength(1);
        expect(container.firstElementChild!.tagName).toBe("svg");
        expect(label(container)).toBeNull();
    });
});

describe("a shape with words", () => {
    it("draws them over the shape, centred both ways, plain unless it says otherwise", () => {
        const box = words(draw(shape({ content: "Step **1**" })));
        expect(box.textContent).toBe("Step **1**");
        expect(box.style.textAlign).toBe("center");
        expect(box.style.justifyContent).toBe("center");
        expect(box.style.fontSize).toBe("14px");
    });

    it("draws markdown when the format says so", () => {
        const box = words(draw(shape({ content: "# Head\n- **one**", format: "markdown" })));
        expect(box.querySelector("h1")!.textContent).toBe("Head");
        expect(box.querySelector("li strong")!.textContent).toBe("one");
        // The file's heading size, not the text element's 1.6.
        expect(box.querySelector("style")!.textContent).toContain("h1 { font-size: 1.8em");
    });

    it("takes PowerPoint's insets, and stated padding over them", () => {
        const inset = (el: HTMLElement) => [el.style.paddingTop, el.style.paddingLeft].map(parseFloat);
        const plain = inset(words(draw(shape({ content: "a" }))));
        expect(plain[0]).toBeCloseTo(3.6 * PT, 6);
        expect(plain[1]).toBeCloseTo(7.2 * PT, 6);
        expect(inset(words(draw(shape({ content: "a", style: { padding: 40 } }))))).toEqual([20, 20]);
    });

    it("gives each markdown line its own height, so that the words can stand top, middle or bottom", () => {
        const box = words(draw(shape({ content: "one\n- two", format: "markdown" })));
        const lines = [...box.querySelectorAll<HTMLElement>("[data-fancy-slides-paragraph]")];
        // `height: 100%` from the prose rules spread the lines over the whole box.
        expect(lines.map((l) => [l.style.height, l.style.flexShrink])).toEqual([["auto", "0"], ["auto", "0"]]);
    });

    it("draws no script link from its markdown", () => {
        const box = words(draw(shape({ content: "[a](javascript:alert(1)) [b](https://example.com/)", format: "markdown" })));
        expect([...box.querySelectorAll("a")].map((x) => x.getAttribute("href")).filter(Boolean)).toEqual(["https://example.com/"]);
    });

    it("uses its own style, and the theme's text colour when it has none", () => {
        const styled = words(draw(shape({ content: "a", style: { align: "right", verticalAlign: "bottom", color: "#ff0000", fontSize: 60, weight: "bold" } })));
        expect(styled.style.textAlign).toBe("right");
        expect(styled.style.justifyContent).toBe("flex-end");
        expect(styled.style.color).toBe("rgb(255, 0, 0)");
        expect(styled.style.fontSize).toBe("30px");
        expect(words(draw(shape({ content: "a" }), darkTheme)).style.color).toBe("rgb(248, 250, 252)");
    });

    it("draws no second box: the shape has the fill and the outline", () => {
        const box = words(draw(shape({ content: "a", style: { fill: "#00ff00", radius: 20, border: { width: 4 } } })));
        expect(box.style.background).toBe("transparent");
        expect(box.style.outline).toBe("none");
        expect(box.style.borderRadius).toBe("");
    });

    it("keeps the words in the part of the shape PowerPoint keeps for text", () => {
        expect(labelInsets(shape(), 0.5, 200, 100)).toEqual({ left: 0, right: 0, top: 0, bottom: 0 });
        expect(labelInsets(shape({ shape: "triangle" }), 0.5, 200, 100)).toEqual({ left: 50, right: 50, top: 50, bottom: 0 });
        expect(labelInsets(shape({ shape: "arrow" }), 0.5, 200, 100)).toEqual({ left: 0, right: 25, top: 25, bottom: 25 });
        expect(labelInsets(shape({ shape: "ellipse" }), 0.5, 200, 100).left).toBeCloseTo(29.289, 3);
        expect(labelInsets(shape({ shape: "rounded-rect", radius: 40 }), 0.5, 200, 100).top).toBeCloseTo(5.858, 3);
    });
});

const deck = (element: ShapeElement): Deck => ({ id: "d", title: "T", theme: { name: "default" }, slides: [{ id: "s", elements: [element] }] });
const full = shape({ content: "Go\nnow", format: "markdown", style: { fontSize: 40, caps: "all", letterSpacing: 4, padding: { left: 8 } } });

describe("a label through the editor", () => {
    it("survives serialize and parse", () => {
        expect(parseDeck(serializeDeck(deck(full))).slides[0]!.elements[0]).toEqual(full);
    });

    it("survives every edit of the shape, and a host's undo gives it back", () => {
        const ops: DeckOp[] = [
            { op: "element.move", slideId: "s", elementId: "s1", x: 0.2, y: 0.3 },
            { op: "element.resize", slideId: "s", elementId: "s1", w: 0.3, h: 0.3 },
            { op: "element.update", slideId: "s", elementId: "s1", patch: { shape: "ellipse", fill: "#fff" } as Partial<ShapeElement> },
            { op: "element.setAnimation", slideId: "s", elementId: "s1", animation: { effect: "fade" } },
            { op: "slide.setNotes", slideId: "s", notes: "n" },
            { op: "deck.setTheme", theme: darkTheme },
        ];
        let now = deck(full);
        for (const op of ops) now = reduce(now, op);
        expect(now.slides[0]!.elements[0]).toMatchObject({ content: full.content, format: full.format, style: full.style });

        const cleared = reduce(now, { op: "element.update", slideId: "s", elementId: "s1", patch: { content: "" } as Partial<ShapeElement> });
        expect(cleared.slides[0]!.elements[0]).toMatchObject({ content: "" });
        // Undo is the deck from before: `reduce` never changes its input.
        expect(now.slides[0]!.elements[0]).toMatchObject({ content: full.content });
    });

    function Select() {
        const { setSelectedElementId, ops, slide } = useDeckEditor();
        return (
            <>
                <button data-testid="select" onClick={() => setSelectedElementId("s1")} />
                <button data-testid="duplicate" onClick={() => ops.duplicateSlide(slide!.id)} />
            </>
        );
    }
    function Host({ initial, seen }: { initial: Deck; seen: (d: Deck) => void }) {
        const [value, setValue] = useState(initial);
        seen(value);
        return (
            <DeckEditor.Provider value={value} onChange={setValue}>
                <Select />
                <DeckEditor.Canvas />
                <DeckEditor.Inspector />
            </DeckEditor.Provider>
        );
    }

    it("is edited in the inspector, without losing the style keys that have no field", () => {
        let now = deck(full);
        const { container } = render(<Host initial={now} seen={(d) => (now = d)} />);
        fireEvent.click(screen.getByTestId("select"));
        fireEvent.change(screen.getByLabelText("Label"), { target: { value: "Stop" } });
        fireEvent.change(screen.getByLabelText("Font size"), { target: { value: "60" } });
        expect(now.slides[0]!.elements[0]).toEqual({ ...full, content: "Stop", style: { ...full.style, fontSize: 60 } });
        expect(label(container)!.textContent).toContain("Stop");

        fireEvent.click(screen.getByTestId("duplicate"));
        expect(now.slides[1]!.elements[0]).toMatchObject({ content: "Stop", style: { fontSize: 60, caps: "all" } });
    });

    it("can be added to a shape that had none", () => {
        let now = deck(shape());
        const { container } = render(<Host initial={now} seen={(d) => (now = d)} />);
        fireEvent.click(screen.getByTestId("select"));
        expect(label(container)).toBeNull();
        fireEvent.change(screen.getByLabelText("Label"), { target: { value: "New" } });
        expect(now.slides[0]!.elements[0]).toEqual(shape({ content: "New" }));
        expect(label(container)!.textContent).toBe("New");
    });
});
