
"use client";

import { useRef } from "react";

// import PeopleFilters, {
//   type PeopleSearchPayload,
//   type PeopleExcludeFilters,
// } from "./PeopleFilters";

// import PeopleFilters from "./PeopleFilters";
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

  onPeopleResults: (data: PeopleSearchResponse) => void;
  onPeopleSearchPayload: (payload: PeopleSearchPayload) => void;
  onPeopleSearchError: (code: string | null) => void;
  onPeopleSearchFailure: (message: string, code?: string) => void;
  onPeopleExcludeFilters: (filters: PeopleExcludeFilters) => void;

  onCompanySearch: (payload: CompanySearchPayload) => void;
  onCompanyExcludeFilters: (filters: CompanyExcludeFilters) => void;

  companyLoading: boolean;
  companyError: string;
  onClearCompany: () => void;
  restoredPeoplePayload?: PeopleSearchPayload | null;
  restoredCompanyPayload?: CompanySearchPayload | null;
  restorationKey?: number;
}

export default function FilterSidebar({
  activeTab,
  onTabChange,
  onPeopleResults,
  onPeopleSearchPayload,
  onPeopleSearchError,
  onPeopleSearchFailure,
  onPeopleExcludeFilters,
  onCompanySearch,
  onCompanyExcludeFilters,
  companyLoading,
  companyError,
  onClearCompany,
  restoredPeoplePayload,
  restoredCompanyPayload,
  restorationKey,
}: FilterSidebarProps) {
  const clearFiltersRef = useRef<() => void>(() => {});

  return (
    <>
      <style jsx>{`
        .filter-sidebar-wrapper {
          width: 100%;
          min-width: 0;
          max-width: 100%;
          height: 100%;
          flex: 1 1 auto;
          display: flex;
          flex-direction: column;
          position: relative;
          box-sizing: border-box;
          background: #ffffff;
          border: 1px solid #e5e7eb;
          border-radius: 10px;
          overflow: hidden;
        }

        .filter-sidebar {
          width: 100%;
          height: 100%;
          min-height: 0;
          display: flex;
          flex-direction: column;
          overflow: hidden;
          background: #ffffff;
          box-sizing: border-box;
        }

        .filters-toolbar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 10px 14px;
          border-bottom: 1px solid #e5e7eb;
          background: #ffffff;
        }

        .filters-toolbar h2 {
          margin: 0;
          color: #0f172a;
          font-size: 17px;
          font-weight: 600;
        }

        .filters-toolbar button {
          padding: 4px 0;
          border: 0;
          background: transparent;
          color: rgb(67, 56, 202);
          font: inherit;
          font-size: 16px;
          font-weight: 500;
          cursor: pointer;
        }

        .filters-toolbar button:hover {
          color: rgb(67, 56, 202);
          text-decoration: underline;
        }

        .filter-header {
          width: 100%;
          padding: 12px;
          flex-shrink: 0;
          box-sizing: border-box;
          border-bottom: 1px solid #e5e7eb;
          background: #ffffff;
        }

        .filter-tabs {
          width: 100%;
          display: flex;
          align-items: center;
          gap: 4px;
          padding: 3px;
          border-radius: 8px;
          border: 1px solid #e2e8f0;
          background: #f1f5f9;
          box-sizing: border-box;
        }

        .filter-tab {
          flex: 1;
          min-width: 0;
          height: 34px;
          padding: 0 8px;
          border: none;
          border-radius: 6px;
          background: transparent;
          color: #64748b;
          font-size: 16px;
          font-weight: 500;
          cursor: pointer;
          transition: background-color 0.24s ease, color 0.24s ease, box-shadow 0.24s ease;
        }

        .filter-tab:hover {
          color: #334155;
          background: #e8eaed;
        }

        .filter-tab.active {
          background: #000000;
          color: #ffffff;
          font-weight: 600;
          box-shadow: 0 1px 3px rgba(16, 24, 40, 0.18);
        }

        .filter-tab.active:hover {
          background: #000000;
          color: #ffffff;
        }

        .filter-tab:focus-visible {
          outline: 2px solid #2870c7;
          outline-offset: 1px;
        }

        .filter-scroll {
          flex: 1;
          min-height: 0;
          width: 100%;
          overflow-y: auto;
          overflow-x: hidden;
          padding: 12px;
          box-sizing: border-box;
          scrollbar-width: thin;
          scrollbar-color: #d1d5db transparent;
        }

        .filter-scroll::-webkit-scrollbar {
          width: 5px;
        }

        .filter-scroll::-webkit-scrollbar-track {
          background: transparent;
        }

        .filter-scroll::-webkit-scrollbar-thumb {
          background: #d1d5db;
          border-radius: 10px;
        }

        .filter-scroll::-webkit-scrollbar-thumb:hover {
          background: #9ca3af;
        }
      `}</style>

      <div className="filter-sidebar-wrapper">
        <aside className="filter-sidebar">

          {/* Header */}
          <div className="filter-header">
            <div className="filter-tabs filter-tabs-track">
              <button
                type="button"
                className={`filter-tab ${
                  activeTab === "People" ? "active" : ""
                } ${activeTab === "People" ? "filter-tab-selected" : ""}`}
                onClick={() => onTabChange("People")}
                aria-pressed={activeTab === "People"}
              >
                People
              </button>

              <button
                type="button"
                className={`filter-tab ${
                  activeTab === "Companies" ? "active" : ""
                } ${activeTab === "Companies" ? "filter-tab-selected" : ""}`}
                onClick={() => onTabChange("Companies")}
                aria-pressed={activeTab === "Companies"}
              >
                Companies
              </button>
            </div>
          </div>

          <div className="filters-toolbar">
            <h2>Filters</h2>
            <button type="button" onClick={() => clearFiltersRef.current()}>
              Clear All
            </button>
          </div>

          {/* Scrollable filters */}
          <div className="filter-scroll filter-options-scroll">
            {activeTab === "People" ? (
              <PeopleFilters
                onResults={onPeopleResults}
                onSearchPayload={onPeopleSearchPayload}
                onSearchError={onPeopleSearchError}
                onSearchFailure={onPeopleSearchFailure}
                onExcludeFilters={onPeopleExcludeFilters}
                clearFiltersRef={clearFiltersRef}
                restoredPayload={restoredPeoplePayload}
                restorationKey={restorationKey}
              />
            ) : (
              <CompanyFilters
                onSearch={onCompanySearch}
                onExcludeFilters={onCompanyExcludeFilters}
                onClear={onClearCompany}
                clearFiltersRef={clearFiltersRef}
                loading={companyLoading}
                error={companyError}
                restoredPayload={restoredCompanyPayload}
                restorationKey={restorationKey}
              />
            )}
          </div>

        </aside>
      </div>
    </>
  );
}
