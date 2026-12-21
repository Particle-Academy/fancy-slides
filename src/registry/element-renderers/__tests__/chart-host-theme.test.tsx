// @vitest-environment jsdom
/**
 * A slide's chart is deck content: which theme it draws with comes from the
 * slide, never from the page around it. fancy-echarts follows the machine's dark
 * mode, and from 6.4 the host's `--fancy-*` tokens, whenever `theme` is omitted,
 * so on a dark page a light slide's chart got light labels on a light ground.
 */
import { afterEach, expect, it, vi } from "vitest";
import { act, cleanup, render } from "../../../test-dom";
import { Slide } from "../../../components/Slide/Slide";
import { defaultElementRegistry } from "../../index";
import { darkTheme, defaultTheme } from "../../../theme/default-theme";
import type { Slide as SlideData, Theme } from "../../../types";

const seen: unknown[] = [];
vi.mock("@particle-academy/fancy-echarts", () => ({
    EChart: ({ theme }: { theme?: unknown }) => {
        seen.push(theme);
        return null;
    },
    registerAll: () => {},
    registerBuiltinThemes: () => {},
}));

afterEach(() => {
    cleanup();
    seen.length = 0;
});

async function themeFor(theme: Theme, extra: object = {}) {
    const slide = {
        id: "s",
        elements: [{ id: "c", type: "chart", x: 0, y: 0, w: 1, h: 1, option: { series: [{ type: "bar", data: [1] }] }, ...extra }],
    } as unknown as SlideData;
    render(<Slide slide={slide} theme={theme} width={960} renderElement={defaultElementRegistry} />);
    // Two lazy layers: the host, then the peer.
    for (let i = 0; i < 20 && seen.length === 0; i++) {
        await act(async () => {
            await vi.dynamicImportSettled();
        });
    }
    expect(seen, "the chart rendered").not.toHaveLength(0);
    const last = seen[seen.length - 1];
    seen.length = 0;
    return last;
}

it("pins the theme from the slide, and an element's own chartTheme wins", async () => {
    expect(await themeFor(defaultTheme)).toBe("default");
    expect(await themeFor(darkTheme)).toBe("dark");
    expect(await themeFor(defaultTheme, { chartTheme: "vintage" })).toBe("vintage");
});
