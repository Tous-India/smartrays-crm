import { createContext, useContext } from "react";

/** The sidebar's visible items (same permission checks), for the phone Work hub. */
export const NavItemsContext = createContext({ flatItems: [], leaveTo: "/leave" });

export function useNavItems() {
  return useContext(NavItemsContext);
}
