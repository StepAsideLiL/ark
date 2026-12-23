import { JSDOM } from "jsdom";

let installed = false;

function getClientRectsStub(): DOMRectList {
  return Object.assign([], { item: () => null }) as unknown as DOMRectList;
}

function makeRect(): DOMRect {
  return {
    x: 0,
    y: 0,
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: 0,
    height: 0,
    toJSON: () => ({}),
  } as DOMRect;
}

function expose(key: string, value: unknown): void {
  try {
    Object.defineProperty(globalThis, key, {
      value,
      configurable: true,
      writable: true,
    });
  } catch {
    // Ignore globals that cannot be redefined in this runtime.
  }
}

/**
 * Install a jsdom window and DOM globals for a DOM test file.
 *
 * Idempotent so every DOM test file can call it from `beforeAll`.
 */
export function setupDom(): void {
  if (installed) {
    return;
  }
  const dom = new JSDOM("<!doctype html><html><body></body></html>", {
    url: "http://localhost/",
    pretendToBeVisual: true,
  });
  const { window } = dom;

  const keys = [
    "window",
    "Window",
    "document",
    "navigator",
    "HTMLElement",
    "HTMLDivElement",
    "HTMLInputElement",
    "HTMLSelectElement",
    "HTMLOptionElement",
    "Element",
    "Node",
    "Text",
    "Comment",
    "Document",
    "DocumentFragment",
    "Range",
    "Selection",
    "ShadowRoot",
    "MouseEvent",
    "KeyboardEvent",
    "InputEvent",
    "Event",
    "CustomEvent",
    "MutationObserver",
    "DOMParser",
    "XMLSerializer",
    "Image",
    "DOMRect",
    "NodeFilter",
    "getComputedStyle",
    "requestAnimationFrame",
    "cancelAnimationFrame",
    "CSS",
    "StyleSheet",
  ] as const;

  for (const key of keys) {
    expose(key, (window as unknown as Record<string, unknown>)[key]);
  }
  expose("self", window);

  window.HTMLElement.prototype.getBoundingClientRect = makeRect;
  window.Element.prototype.getBoundingClientRect = makeRect;
  window.Range.prototype.getBoundingClientRect = makeRect;
  window.Range.prototype.getClientRects = getClientRectsStub;
  window.Element.prototype.scrollIntoView = function () {};
  window.Element.prototype.checkVisibility = () => true;
  window.Element.prototype.getClientRects = getClientRectsStub;
  window.Element.prototype.getAnimations = () => [];
  window.HTMLElement.prototype.showPopover = function () {};
  window.HTMLElement.prototype.hidePopover = function () {};
  window.document.elementFromPoint = () => null;
  window.document.elementsFromPoint = () => [];
  if (!window.matchMedia) {
    Object.defineProperty(window, "matchMedia", {
      value: () => ({
        matches: false,
        media: "",
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => false,
      }),
    });
  }
  if (!("ResizeObserver" in window)) {
    class ResizeObserverStub {
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    }
    Object.defineProperty(window, "ResizeObserver", {
      value: ResizeObserverStub,
      configurable: true,
    });
    expose("ResizeObserver", ResizeObserverStub);
  }
  if (!("IntersectionObserver" in window)) {
    class IntersectionObserverStub {
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
      takeRecords(): [] {
        return [];
      }
    }
    Object.defineProperty(window, "IntersectionObserver", {
      value: IntersectionObserverStub,
      configurable: true,
    });
    expose("IntersectionObserver", IntersectionObserverStub);
  }

  installed = true;
}

export function createContainer(): HTMLElement {
  setupDom();
  const container = document.createElement("div");
  document.body.append(container);
  return container;
}

export function waitFor<T>(
  check: () => T | null | undefined | false,
  timeoutMs = 2000,
): Promise<T> {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const attempt = () => {
      const result = check();
      if (result) {
        resolve(result);
        return;
      }
      if (Date.now() - start > timeoutMs) {
        reject(new Error("Timed out waiting for condition."));
        return;
      }
      setTimeout(attempt, 5);
    };
    attempt();
  });
}
