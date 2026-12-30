import { lazy, Suspense, useId, type ComponentType } from "react";
import type { CodeElement } from "../../types";
import { useSlideContext } from "../../components/Slide/slide-context";
import { PeerMissing } from "./peer-missing";

/**
 * fancy-code is an OPTIONAL peer. As with chart-host, a static
 * `import { CodeEditor } from "@particle-academy/fancy-code"` would make
 * Rollup statically resolve the peer at CONSUMER build time and fail with
 * MISSING_EXPORT when it isn't installed. We load it via a DYNAMIC import and
 * read `CodeEditor` off the resolved module at RUNTIME, guarding the stub case.
 */
interface InnerProps {
    code: string;
    language: string;
    codeTheme: string;
    lineNumbers: boolean;
    /** Type size in screen px, when the element states one. */
    fontPx?: number;
}

const CodeInner: ComponentType<InnerProps> = lazy(async () => {
    try {
        const mod: Record<string, unknown> = await import("@particle-academy/fancy-code");
        // CodeEditor is a component with a static `.Panel` sub-component.
        const CodeEditor = mod.CodeEditor as
            | (ComponentType<{
                  value: string;
                  language: string;
                  theme: string;
                  readOnly?: boolean;
                  lineNumbers?: boolean;
                  children?: React.ReactNode;
              }> & { Panel: ComponentType })
            | undefined;
        if (!CodeEditor) {
            return { default: () => <PeerMissing label="Code" install="npm i @particle-academy/fancy-code" /> };
        }
        return {
            default: ({ code, language, codeTheme, lineNumbers, fontPx }: InnerProps) => (
                <CodeSize fontPx={fontPx}>
                <div style={{ width: "100%", height: "100%", overflow: "hidden", borderRadius: 8 }}>
                    <CodeEditor value={code} language={language} theme={codeTheme} readOnly lineNumbers={lineNumbers}>
                        <CodeEditor.Panel />
                    </CodeEditor>
                </div>
                </CodeSize>
            ),
        };
    } catch {
        return { default: () => <PeerMissing label="Code" install="npm i @particle-academy/fancy-code" /> };
    }
});

/** fancy-code has no size prop and fixes 13px in its stylesheet, so a stated size is set over it. */
function CodeSize({ fontPx, children }: { fontPx?: number; children: React.ReactNode }) {
    const scope = useId();
    if (fontPx === undefined) return <>{children}</>;
    const at = `[data-fs-code="${scope}"]`;
    return (
        <div data-fs-code={scope} style={{ width: "100%", height: "100%" }}>
            <style>{`${at} [data-fancy-code-panel] :is(textarea, pre, code, div) { font-size: ${fontPx}px !important; line-height: 1.5 !important; }`}</style>
            {children}
        </div>
    );
}

export default function CodeHost({ element }: { element: CodeElement }) {
    const context = useSlideContext();
    const scale = context ? context.slideWidthPx / (context.theme.slideWidth ?? 1920) : 1;
    const size = element.style?.fontSize;
    return (
        <Suspense fallback={null}>
            <CodeInner
                code={element.code}
                language={element.language ?? "javascript"}
                codeTheme={element.codeTheme ?? "dark"}
                lineNumbers={element.lineNumbers ?? true}
                fontPx={typeof size === "number" && size > 0 ? size * scale : undefined}
            />
        </Suspense>
    );
}
