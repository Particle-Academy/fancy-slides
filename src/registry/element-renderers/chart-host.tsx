import { lazy, Suspense, type ComponentType } from "react";
import type { ChartElement } from "../../types";
import { useIsDarkSlide } from "../../components/Slide/slide-context";
import { PeerMissing } from "./peer-missing";

/**
 * fancy-echarts is an OPTIONAL peer. A static `import { EChart } from
 * "@particle-academy/fancy-echarts"` would make Rollup statically resolve the
 * peer when a CONSUMER builds — and blow up with MISSING_EXPORT if they never
 * installed it. So instead we load the peer via a DYNAMIC import and read its
 * members off the resolved module at RUNTIME, guarding for the stub case.
 *
 * The dynamic `import().then(m => …)` resolves to the optional-peer stub when
 * the peer is absent (`m.EChart` is `undefined`), which we detect and swap for
 * a placeholder — no build-time named binding to break.
 */
interface InnerProps {
    option: unknown;
    theme: string | undefined;
}

const ChartInner: ComponentType<InnerProps> = lazy(async () => {
    try {
        const mod: Record<string, unknown> = await import("@particle-academy/fancy-echarts");
        const EChart = mod.EChart as
            | ComponentType<{ option: unknown; theme?: string; style?: Record<string, string> }>
            | undefined;
        if (!EChart) {
            return { default: () => <PeerMissing label="Chart" install="npm i @particle-academy/fancy-echarts" /> };
        }
        // fancy-echarts ships its chart types as opt-in tree-shake-friendly
        // modules, so the consumer normally calls `registerAll()` somewhere
        // global. We wire it here, but only once the peer has actually loaded —
        // both calls are idempotent on echarts' side, so re-imports are safe.
        (mod.registerAll as (() => void) | undefined)?.();
        (mod.registerBuiltinThemes as (() => void) | undefined)?.();
        return {
            default: ({ option, theme }: InnerProps) => (
                <div style={{ width: "100%", height: "100%" }}>
                    {/* Fill the frame: fancy-echarts defaults to 400px tall, which ran
                        every chart out of a smaller frame and cut its axis. */}
                    <EChart option={option} theme={theme} style={{ width: "100%", height: "100%" }} />
                </div>
            ),
        };
    } catch {
        return { default: () => <PeerMissing label="Chart" install="npm i @particle-academy/fancy-echarts" /> };
    }
});

export default function ChartHost({ element }: { element: ChartElement; slideWidthPx: number }) {
    // Hooks stay in the OUTER component (Rules of Hooks); resolved values are
    // passed into the lazily-loaded inner. If the slide background reads as dark
    // and the chart doesn't pin a theme, fall back to echarts' built-in "dark".
    const isDarkSlide = useIsDarkSlide();
    // Otherwise pin the default: omitted, fancy-echarts follows the PAGE (its dark
    // mode, its `--fancy-*` tokens), and a slide's chart is the deck's.
    const theme = element.chartTheme ?? (isDarkSlide ? "dark" : "default");
    warnAboutUnplottableOption(element);
    return (
        <Suspense fallback={null}>
            <ChartInner option={slideChartOption(element.option)} theme={theme} />
        </Suspense>
    );
}

/**
 * The option as a slide chart lays out: ECharts' defaults are for a page, not
 * a frame on a slide. Its default grid keeps ~60px above and below the plot, so
 * a 160px frame was left a 40px plot with its axis labels piled up; and its
 * dark theme paints its own background where PowerPoint shows the slide. Both
 * are DEFAULTS only: an option that sets `grid` or `backgroundColor` keeps it.
 */
export function slideChartOption(option: unknown): unknown {
    if (typeof option !== "object" || option === null || Array.isArray(option)) return option;
    const o = option as Record<string, unknown>;
    const legend = o.legend !== undefined && o.legend !== null && (o.legend as { show?: unknown }).show !== false;
    const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

    // Every category label, as PowerPoint shows them; ECharts hides the ones it
    // guesses will collide, which dropped half the depots from a four-bar chart.
    const xAxis = isObj(o.xAxis) && (o.xAxis.type ?? "category") === "category"
        ? { ...o.xAxis, axisLabel: { interval: 0, ...(isObj(o.xAxis.axisLabel) ? o.xAxis.axisLabel : {}) } }
        : o.xAxis;

    // Values printed ABOVE a bar or point, as the deck writes them (outEnd / t);
    // ECharts' default puts a bar's value inside it.
    const series = Array.isArray(o.series)
        ? o.series.map((s) => {
              if (!isObj(s) || !isObj(s.label) || s.label.show !== true || s.label.position !== undefined) return s;
              return s.type === "bar" || s.type === "line" ? { ...s, label: { ...s.label, position: "top" } } : s;
          })
        : o.series;

    return {
        backgroundColor: "transparent",
        ...o,
        ...(xAxis === undefined ? {} : { xAxis }),
        ...(series === undefined ? {} : { series }),
        grid: o.grid ?? { top: o.title ? 32 : 12, right: 12, bottom: legend ? 28 : 8, left: 8, containLabel: true },
    };
}

const warned = new WeakSet<object>();

/**
 * An `option` that declares nothing to plot.
 *
 * ECharts draws an EMPTY CANVAS for an option it cannot make a chart from, at the
 * full size of the element, raising nothing. Same silent shape as a table row
 * matching no column (#14): the surface renders, the data does not, and nothing
 * says which. `dark-slide`'s published schema now describes the option surface so
 * an author can get this right; this is the other half, for one who did not.
 *
 * A `dataset` with no explicit `series` is a legitimate ECharts shape and is NOT
 * warned about -- a warning people learn to ignore is worse than none.
 *
 * Dev-only, and once per element rather than once per render: React renders the
 * same element repeatedly, twice per commit under StrictMode. Read NODE_ENV off
 * globalThis because this package ships to browsers, where `process` may not
 * exist; where it is absent we warn, because the silent blank canvas is the bug.
 */
function warnAboutUnplottableOption(element: ChartElement): void {
    const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
    if (env?.NODE_ENV === "production") return;
    if (warned.has(element)) return;

    const option: unknown = element.option;
    const isObject = typeof option === "object" && option !== null && !Array.isArray(option);
    const o = isObject ? (option as Record<string, unknown>) : null;
    const hasSeries = Array.isArray(o?.series) ? o.series.length > 0 : o?.series != null;
    if (hasSeries || o?.dataset != null) return;

    warned.add(element);
    console.warn(
        `[fancy-slides] chart "${element.id}": the option declares no \`series\`, so ECharts renders an ` +
            `empty canvas at the full size of the element with no error. Give \`series\` a list of points ` +
            `(\`[{ type: "bar", data: [1, 2] }]\`), or a \`dataset\`. The option surface a pptx export can ` +
            `also render is published in dark-slide's deck schema.`,
    );
}
