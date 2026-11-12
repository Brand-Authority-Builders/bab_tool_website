import { useEffect, type RefObject } from "react";

export default function useDismissOnOutsidePointerDown<T extends HTMLElement>(
  ref: RefObject<T | null>,
  enabled: boolean,
  onDismiss: () => void
) {
  useEffect(() => {
    if (!enabled) return;

    function handlePointerDown(event: PointerEvent) {
      const target = event.target;
      if (target instanceof Node && !ref.current?.contains(target)) {
        onDismiss();
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [enabled, onDismiss, ref]);
}
