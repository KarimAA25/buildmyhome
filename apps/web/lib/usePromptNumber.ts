"use client";

import { useEffect, useState } from "react";

function generatePromptNumber(): string {
  return String(Math.floor(100_000 + Math.random() * 900_000));
}

// The prompt number is generated client-side the moment the page loads
// (CLAUDE2 §2b) — fixed for the whole page session; only a reload produces a
// new one. Generated in an effect, NOT as useState's initial value: these
// components are still server-rendered, and a Math.random() initial value
// gives the server and the browser different numbers (hydration mismatch).
// Empty string until mounted — callers must treat "" as "not ready yet".
export function usePromptNumber() {
  const [promptNumber, setPromptNumber] = useState("");

  useEffect(() => {
    setPromptNumber((current) => current || generatePromptNumber());
  }, []);

  return [promptNumber, setPromptNumber] as const;
}
