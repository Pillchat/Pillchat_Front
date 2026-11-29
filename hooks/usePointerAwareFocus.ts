"use client";

import {
  useEffect,
  useRef,
  type FocusEvent,
  type KeyboardEvent,
  type PointerEvent,
} from "react";

// Like the handcrafted subject selector, hide pointer focus decoration without
// discarding focus. Dialogs must restore the last input modality as well.
export function usePointerAwareFocus() {
  const pointerInput = useRef(false);

  useEffect(() => {
    const onPointer = () => {
      pointerInput.current = true;
    };
    const onKeyboard = () => {
      pointerInput.current = false;
    };
    document.addEventListener("pointerdown", onPointer, true);
    document.addEventListener("keydown", onKeyboard, true);
    return () => {
      document.removeEventListener("pointerdown", onPointer, true);
      document.removeEventListener("keydown", onKeyboard, true);
    };
  }, []);

  return {
    focusProps: {
      onPointerDown(event: PointerEvent<HTMLElement>) {
        pointerInput.current = true;
        event.currentTarget.dataset.pointerFocus = "true";
      },
      onKeyDown(event: KeyboardEvent<HTMLElement>) {
        pointerInput.current = false;
        delete event.currentTarget.dataset.pointerFocus;
      },
      onBlur(event: FocusEvent<HTMLElement>) {
        delete event.currentTarget.dataset.pointerFocus;
      },
    },
    restoreFocus(element: HTMLElement | null) {
      if (!element) return;
      if (pointerInput.current) element.dataset.pointerFocus = "true";
      else delete element.dataset.pointerFocus;
      element.focus({ preventScroll: true });
    },
  };
}
