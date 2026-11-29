"use client";

import { useEffect } from "react";
import { versioned } from "@/shared/legacyAssets";

const SRC = "/legacy/shared/select-search.js";

/** The home page (no page scripts): the dropdown lists of the other pages for its selects. */
export default function SelectLists() {
  useEffect(() => {
    const src = versioned(SRC);
    if (document.querySelector(`script[src="${src}"]`)) return; // React Strict Mode runs effects twice in dev
    const script = document.createElement("script");
    script.src = src;
    document.body.appendChild(script);
  }, []);
  return null;
}
