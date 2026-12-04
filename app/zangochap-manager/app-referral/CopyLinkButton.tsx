"use client";

import React, { useState } from "react";
import { Check, Copy } from "lucide-react";

export default function CopyLinkButton({ value, compact = false }: { value: string; compact?: boolean }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // Presse-papiers refuse (navigateur ancien) : selection manuelle.
      window.prompt("Copiez le lien :", value);
      return;
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <button type="button" className={compact ? "btn-secondary" : "btn-orange"} onClick={copy} style={{ height: compact ? 30 : 38, display: "inline-flex", alignItems: "center", gap: 6 }}>
      {copied ? <Check size={14} /> : <Copy size={14} />}
      {copied ? "Copié" : compact ? "Copier" : "Copier le lien"}
    </button>
  );
}
