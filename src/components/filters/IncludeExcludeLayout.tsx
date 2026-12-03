"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import { Minus, Plus } from "lucide-react";

interface IncludeExcludeLayoutProps {
  include: ReactNode;
  exclude: ReactNode;
  hasExcludedValues: boolean;
  label: string;
}

export default function IncludeExcludeLayout({
  include,
  exclude,
  hasExcludedValues,
  label,
}: IncludeExcludeLayoutProps) {
  const [visibilityOverride, setVisibilityOverride] =
    useState<boolean | null>(null);
  const excludeVisible = visibilityOverride ?? hasExcludedValues;

  return (
    <div className="include-exclude-layout">
      <div className="include-exclude-primary">
        <div className="include-exclude-input">{include}</div>
        <button
          type="button"
          className="exclude-visibility-toggle"
          aria-expanded={excludeVisible}
          aria-label={`${excludeVisible ? "Hide" : "Show"} exclusions for ${label}`}
          title={`${excludeVisible ? "Hide" : "Show"} exclusions for ${label}`}
          onClick={() => setVisibilityOverride(!excludeVisible)}
        >
          {excludeVisible ? <Minus size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}
        </button>
      </div>

      <div
        className={`exclude-field-reveal ${excludeVisible ? "is-expanded" : ""}`}
        aria-hidden={!excludeVisible}
        inert={!excludeVisible}
      >
        <div className="exclude-field-reveal-inner">{exclude}</div>
      </div>
    </div>
  );
}
