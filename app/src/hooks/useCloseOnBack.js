import { useEffect, useRef } from "react";
import { BackHandler } from "react-native";

/**
 * Android's Back closes this view only. For a camera opened INSIDE a form
 * (bill, proof, roof photo): otherwise Back would leave the whole form and
 * lose everything typed in it (2026-12-15).
 */
function useCloseOnBack(onClose) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      closeRef.current?.();
      return true;
    });
    return () => subscription.remove();
  }, []);
}

export default useCloseOnBack;
