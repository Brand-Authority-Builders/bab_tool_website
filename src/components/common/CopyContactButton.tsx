"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import { Check, Copy } from "lucide-react";

interface CopyContactButtonProps {
  value: string;
  type: "email" | "phone";
}

export default function CopyContactButton({ value, type }: CopyContactButtonProps) {
  const [feedback, setFeedback] = useState<"copied" | "error" | "">("");
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
  }, []);

  async function handleCopy(event: MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (timeoutRef.current) clearTimeout(timeoutRef.current);

    try {
      await navigator.clipboard.writeText(value.trim());
      setFeedback("copied");
    } catch {
      setFeedback("error");
    }

    timeoutRef.current = setTimeout(() => setFeedback(""), 1800);
  }

  return (
    <span className="copy-contact-control">
      <button
        type="button"
        className="copy-contact-button"
        onClick={handleCopy}
        aria-label={`Copy ${type === "email" ? "email" : "phone number"}`}
        title={`Copy ${type === "email" ? "email" : "phone number"}`}
      >
        {feedback === "copied" ? <Check size={12} aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />}
      </button>
      <span className={`copy-contact-feedback ${feedback === "error" ? "copy-contact-error" : ""}`} role="status" aria-live="polite">
        {feedback === "copied" ? "Copied!" : feedback === "error" ? "Copy failed" : ""}
      </span>
      <style jsx>{`
        .copy-contact-control {
          display: inline-flex;
          align-items: center;
          gap: 3px;
          min-width: 0;
        }
        .copy-contact-button {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex: 0 0 auto;
          width: 22px;
          height: 22px;
          padding: 0;
          border: 0;
          border-radius: 4px;
          background: transparent;
          color: #64748b;
          cursor: pointer;
        }
        .copy-contact-button:hover {
          background: #eff6ff;
          color: #2563eb;
        }
        .copy-contact-button:focus-visible {
          outline: 2px solid #60a5fa;
          outline-offset: 1px;
        }
        .copy-contact-feedback {
          color: #16a34a;
          font-size: 13px;
          white-space: nowrap;
        }
        .copy-contact-error {
          color: #dc2626;
        }
      `}</style>
    </span>
  );
}
