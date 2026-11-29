"use client";

import { useEffect } from "react";

/**
 * "Back" at the top of a page (.route-back, drawn by the server or by the page scripts' routeFrame) goes to the page
 * you came from on this site; opened directly (a link from outside, a new tab), it goes home as its own link says.
 */
export default function BackLink() {
  useEffect(() => {
    // Where the browser can't tell (no Navigation API): pages opened in this document, or the one that led here.
    let steps = 0;
    const { pushState } = history;
    history.pushState = function (...args) {
      steps++;
      pushState.apply(this, args);
    };
    const cameFromHere = () => {
      const entries = (window as unknown as { navigation?: { canGoBack?: boolean } }).navigation;
      if (typeof entries?.canGoBack === "boolean") return entries.canGoBack;
      return steps > 0 || (history.length > 1 && document.referrer.startsWith(location.origin + "/"));
    };
    const onClick = (event: MouseEvent) => {
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      if (!(event.target as Element | null)?.closest?.(".route-back") || !cameFromHere()) return;
      event.preventDefault();
      event.stopImmediatePropagation(); // the page scripts would go home
      history.back();
    };
    window.addEventListener("click", onClick, true);
    return () => {
      history.pushState = pushState;
      window.removeEventListener("click", onClick, true);
    };
  }, []);
  return null;
}
