"use client";

import { Bookmark, RotateCcw } from "lucide-react";

import PeopleFilters, {
  type PeopleSearchPayload,
  type PeopleExcludeFilters,
} from "./PeopleFilters";

import CompanyFilters, {
  type CompanySearchPayload,
  type CompanyExcludeFilters,
} from "./CompanyFilters";

import type { PeopleSearchResponse } from "./PeopleResults";

interface FilterSidebarProps {
  activeTab: "People" | "Companies";
  onTabChange: (tab: "People" | "Companies") => void;

  // People filters
  onPeopleResults: (data: PeopleSearchResponse) => void;
  onPeopleSearchPayload: (payload: PeopleSearchPayload) => void;
  onPeopleExcludeFilters: (filters: PeopleExcludeFilters) => void;

  // Company filters
  onCompanySearch: (payload: CompanySearchPayload) => void;
  onCompanyExcludeFilters: (filters: CompanyExcludeFilters) => void;
  companyLoading: boolean;
  companyError: string;
  onClearCompany: () => void;
}

export default function FilterSidebar({
  activeTab,
  onTabChange,
  onPeopleResults,
  onPeopleSearchPayload,
  onPeopleExcludeFilters,
  onCompanySearch,
  onCompanyExcludeFilters,
  companyLoading,
  companyError,
  onClearCompany,
}: FilterSidebarProps) {
  return (
    <aside className="filter-sidebar">
      {/* FILTER HEADER */}
     <div className="filter-header">
    <div className="filter-tabs">
          <button
            type="button"
            className={`filter-tab ${
              activeTab === "People" ? "active" : ""
            }`}
            onClick={() => onTabChange("People")}
            aria-pressed={activeTab === "People"}
          >
            <span className="filter-tab-label">People</span>
          </button>

          <button
            type="button"
            className={`filter-tab ${
              activeTab === "Companies" ? "active" : ""
            }`}
            onClick={() => onTabChange("Companies")}
            aria-pressed={activeTab === "Companies"}
          >
            <span className="filter-tab-label">Companies</span>
          </button>
        </div>
      </div>

      {/* FILTER CONTENT */}
      <div className="filter-scroll">
        {activeTab === "People" ? (
          <PeopleFilters
            onResults={onPeopleResults}
            onSearchPayload={onPeopleSearchPayload}
            onExcludeFilters={onPeopleExcludeFilters}
          />
        ) : (
          <CompanyFilters
            onSearch={onCompanySearch}
            onExcludeFilters={onCompanyExcludeFilters}
            onClear={onClearCompany}
            loading={companyLoading}
            error={companyError}
          />
        )}
      </div>

      {/* SAVED SEARCHES FOOTER */}
      <div className="filter-footer">
        <button type="button" className="saved-searches-button">
          <Bookmark size={17} strokeWidth={2} />
          <span>Saved searches</span>
        </button>
      </div>
    </aside>
  );
}