import { useState } from "react";

export type Share = "relay" | "local" | "tunnel";
const KEY = "plural.desktop.share";

export function shareDefault(): Share {
  try {
    const saved = localStorage.getItem(KEY);
    return saved === "local" || saved === "tunnel" ? saved : "relay";
  } catch {
    return "relay";
  }
}

export function useShareDefault(): [Share, (share: Share) => void] {
  const [share, setShare] = useState<Share>(shareDefault);
  return [
    share,
    (next) => {
      try {
        localStorage.setItem(KEY, next);
      } catch {
        // Applies to sessions started while the window is open.
      }
      setShare(next);
    },
  ];
}
