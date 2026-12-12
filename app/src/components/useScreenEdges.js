import { createContext, useContext } from "react";

/**
 * Which phone edges a screen still has to keep clear of (2026-12-11,
 * redesign B1). Inside a tab, the logo header above already sits below the
 * status bar and the tab bar below already sits above the phone's own
 * navigation bar — padding for them again would leave an empty strip. Out
 * of the tabs (sign-in, the camera, a full-screen form) both edges count.
 *
 * The tab navigators say "you are in a tab" through `InTabContext`
 * (tabBarOptions.jsx `tabScreenLayout`), which wraps every tab's content —
 * and so every screen of a tab's own stack.
 */
export const InTabContext = createContext(false);

const BOTH = ["top", "bottom"];
const NONE = [];

/** True inside a tab (the tab bar already keeps clear of the phone's buttons). */
export function useInTab() {
  return useContext(InTabContext);
}

function useScreenEdges() {
  return useContext(InTabContext) ? NONE : BOTH;
}

export default useScreenEdges;
