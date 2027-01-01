import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach } from "vitest";

export { act };
(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const roots = new Map<HTMLElement, { root: Root; mounted: boolean }>();

export function render(element: ReactNode, options: { container?: HTMLElement } = {}) {
  const container = options.container ?? document.createElement("div");
  if (!options.container) document.body.append(container);
  let record = roots.get(container);
  if (!record) {
    record = { root: createRoot(container), mounted: true };
    roots.set(container, record);
  }
  const mounted = record;
  act(() => mounted.root.render(element));
  return {
    container,
    getByText(text: Text) { return unique(screen.getAllByText(text), `text ${String(text)}`); },
    rerender(next: ReactNode) { act(() => mounted.root.render(next)); },
    unmount() {
      if (!mounted.mounted) return;
      act(() => mounted.root.unmount());
      mounted.mounted = false;
    },
  };
}
export function cleanup() {
  for (const [container, record] of roots) {
    if (record.mounted) act(() => record.root.unmount());
    if (container.parentNode === document.body) container.remove();
  }
  roots.clear();
}
afterEach(cleanup);

function dispatch(target: EventTarget, event: Event) {
  let accepted = false;
  act(() => { accepted = target.dispatchEvent(event); });
  return accepted;
}
function pointer(target: EventTarget, type: string, init: PointerEventInit) {
  // Keep the test's own PointerEvent polyfill and pointer-capture setup.
  const Pointer = typeof PointerEvent === "function" ? PointerEvent : MouseEvent;
  const event = new Pointer(type, { bubbles: true, cancelable: true, ...init });
  if (!("pointerId" in event)) Object.defineProperty(event, "pointerId", { value: init.pointerId ?? 0 });
  return dispatch(target, event);
}
export const fireEvent = {
  click(target: EventTarget, init: MouseEventInit = {}) {
    return dispatch(target, new MouseEvent("click", { bubbles: true, cancelable: true, ...init }));
  },
  keyDown(target: EventTarget, init: KeyboardEventInit = {}) {
    return dispatch(target, new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init }));
  },
  change(target: HTMLElement, init: { target: { value: string } }) {
    const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(target), "value")?.set;
    if (!setter) throw new Error("The field has no native value setter");
    let accepted = false;
    act(() => {
      setter.call(target, init.target.value);
      accepted = target.dispatchEvent(new Event("change", { bubbles: true }));
    });
    return accepted;
  },
  pointerDown(target: EventTarget, init: PointerEventInit = {}) { return pointer(target, "pointerdown", init); },
  pointerMove(target: EventTarget, init: PointerEventInit = {}) { return pointer(target, "pointermove", init); },
  pointerUp(target: EventTarget, init: PointerEventInit = {}) { return pointer(target, "pointerup", init); },
};

type Text = string | RegExp;
const normalize = (text: string) => text.replace(/\s+/g, " ").trim();
function matches(value: string, expected: Text) {
  if (expected instanceof RegExp) { expected.lastIndex = 0; return expected.test(normalize(value)); }
  return normalize(value) === normalize(expected);
}
function all() { return [...document.body.querySelectorAll<HTMLElement>("*")]; }
function unique(elements: HTMLElement[], description: string): HTMLElement {
  if (elements.length !== 1) throw new Error(`Expected one ${description}, found ${elements.length}`);
  return elements[0]!;
}
function labelledBy(element: HTMLElement) {
  return element.getAttribute("aria-labelledby")?.split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? "").join(" ");
}
export const screen = {
  getByTestId(id: string) {
    return unique(all().filter((element) => element.getAttribute("data-testid") === id), `test id ${id}`);
  },
  getByLabelText(label: Text) {
    return unique(all().filter((element) => {
      const labels = (element as HTMLInputElement).labels;
      return (labels && [...labels].some((node) => matches(node.textContent ?? "", label)))
        || (element.hasAttribute("aria-label") && matches(element.getAttribute("aria-label")!, label))
        || (element.hasAttribute("aria-labelledby") && matches(labelledBy(element) ?? "", label));
    }), `field labelled ${String(label)}`);
  },
  getAllByText(text: Text) {
    // Do not hide duplicate or hidden text from the original count assertion.
    const found = all().filter((element) => !["SCRIPT", "STYLE"].includes(element.tagName) && matches(
      [...element.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE).map((node) => node.textContent ?? "").join(""), text,
    ));
    if (!found.length) throw new Error(`No text ${String(text)}`);
    return found;
  },
};

export async function waitFor<T>(assertion: () => T | Promise<T>, options: { timeout?: number; interval?: number } = {}): Promise<T> {
  const end = performance.now() + (options.timeout ?? 1000);
  const interval = options.interval ?? 50;
  for (;;) {
    try { return await assertion(); }
    catch (error) { if (performance.now() >= end) throw error; }
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, Math.min(interval, Math.max(0, end - performance.now())))); });
  }
}
