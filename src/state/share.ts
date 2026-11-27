import { useState } from "react";

export type Share = "relay" | "local";
const KEY = "plural.desktop.share";

export function shareDefault(): Share {
  try {
    return localStorage.getItem(KEY) === "local" ? "local" : "relay";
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
