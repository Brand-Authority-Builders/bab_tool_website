
"use client";

import { useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from "react";
import {
  Check,
  ChevronDown,
  ChevronRight,
  Building2,
  BookmarkPlus,
  Users,
} from "lucide-react";
import BlueCircleLoader from "@/components/common/BlueCircleLoader";

import CompanyCard, {
  type Company,
  type CompanyContactExtractor,
} from "./CompanyCard";
import type { BulkCreditEligibility } from "@/components/filters/PeopleResults";

// --------------------------------------------------
// BLITZ RESPONSE TYPES
// --------------------------------------------------

export interface CompanySearchResponse {
  total_results?: number;
  results?: Company[];
  results_length?: number;
  max_results?: number;
  cursor?: string | null;
  fair_usage?: {
    records_used?: number;
    records_remaining?: number;
    next_reset_at?: string;
    rate_limit?: Record<string, unknown>;
    request_id?: string;
  };
}

export interface SelectedCompany {
  selectionKey?: string;
  linkedin_url: string;
  profile: Company;
}

interface CompanyResultsProps {
  emailCredits: number | null;
phoneCredits: number | null;
onRevealContact?: CompanyContactExtractor;
  data: CompanySearchResponse | null;
  loading: boolean;
  error: string;
  freeSearchLimitExceeded: boolean;
  onPageChange: (cursor: string | null) => void;
  onSaveSelected?: (companies: SelectedCompany[], eligibility?: BulkCreditEligibility) => void;
  onFetchCompaniesByLimit?: (maxResults: number) => Promise<CompanySearchResponse>;
  onValidateBulkSelection?: (requestedCount: number) => Promise<BulkCreditEligibility>;
  selectionResetKey?: number;
  selectedCompanies: SelectedCompany[];
  onSelectedCompaniesChange: Dispatch<SetStateAction<SelectedCompany[]>>;
}

interface SelectedCompanyRecord {
  selectionKey: string;
  company: Company;
}

export default function CompanyResults({
  data,
  loading,
  error,
  freeSearchLimitExceeded,
  onPageChange,
  onSaveSelected,
  onFetchCompaniesByLimit,
  onValidateBulkSelection,
  selectionResetKey = 0,
  emailCredits,
  phoneCredits,
  onRevealContact,
  selectedCompanies,
  onSelectedCompaniesChange,
}: CompanyResultsProps) {
  const [showBulkSelectModal, setShowBulkSelectModal] = useState(false);
  const [bulkSelectCount, setBulkSelectCount] = useState("500");
  const [bulkSelectLoading, setBulkSelectLoading] = useState(false);
  const [bulkSelectError, setBulkSelectError] = useState("");
  const bulkSubmissionInProgress = useRef(false);

  // Cursor history for Previous / Next navigation.
  const [cursorHistory, setCursorHistory] = useState<
    (string | null)[]
  >([null]);

  const [currentPageIndex, setCurrentPageIndex] = useState(0);

  useEffect(() => {
    onSelectedCompaniesChange([]);
    setCursorHistory([null]);
    setCurrentPageIndex(0);
  }, [selectionResetKey, onSelectedCompaniesChange]);

  const companies = useMemo(
    () => data?.results ?? [],
    [data?.results]
  );

  const totalResults = data?.total_results ?? companies.length;

  const currentPage = currentPageIndex + 1;
  const nextCursor = data?.cursor ?? null;

  const hasNextPage = Boolean(nextCursor);
  const hasPreviousPage = currentPageIndex > 0;

  // --------------------------------------------------
  // COMPANY IDENTIFICATION
  // --------------------------------------------------

  function getCompanyKey(company: Company, index: number) {
    return (
      String(company.linkedin_id || "") ||
      company.linkedin_url ||
      company.url ||
      company.domain ||
      company.name ||
      `company-${index}`
    );
  }

  const selectedCompanyRecords: SelectedCompanyRecord[] = selectedCompanies.map((item, index) => ({
    selectionKey: item.selectionKey ?? getCompanyKey(item.profile, index),
    company: item.profile,
  }));

  const selectableKeys = companies.map((company, index) =>
    getCompanyKey(company, index)
  );

  const allSelected =
    selectableKeys.length > 0 &&
    selectableKeys.every((key) =>
      selectedCompanyRecords.some((item) => item.selectionKey === key)
    );

  // --------------------------------------------------
  // SELECTION
  // --------------------------------------------------

  function toggleCompany(company: Company, index: number) {
    const selectionKey = getCompanyKey(company, index);
    onSelectedCompaniesChange((previous) => previous.some((item) => item.selectionKey === selectionKey)
      ? previous.filter((item) => item.selectionKey !== selectionKey)
      : [...previous, { selectionKey, linkedin_url: company.linkedin_url || company.url || "", profile: company }]);
  }

  function toggleSelectAll() {
    if (allSelected) {
      onSelectedCompaniesChange([]);
    } else {
      onSelectedCompaniesChange((previous) => {
        const selectedKeys = new Set(previous.map((item, index) => item.selectionKey ?? getCompanyKey(item.profile, index)));
        return [...previous, ...companies
          .map((company, index) => ({ selectionKey: getCompanyKey(company, index), linkedin_url: company.linkedin_url || company.url || "", profile: company }))
          .filter((item) => !selectedKeys.has(item.selectionKey))];
      });
    }
  }

  async function handleBulkSelectCompanies() {
    const count = Number(bulkSelectCount);
    if (!Number.isInteger(count) || count < 1 || count > 10000) {
      setBulkSelectError("Enter a number between 1 and 10,000.");
      return;
    }
    if (!onFetchCompaniesByLimit || !onValidateBulkSelection) {
      setBulkSelectError("Bulk company retrieval is not configured.");
      return;
    }
    if (bulkSubmissionInProgress.current) return;
    bulkSubmissionInProgress.current = true;
    setBulkSelectLoading(true);
    setBulkSelectError("");
    try {
      const eligibility = await onValidateBulkSelection(count);
      if (!eligibility.canSaveEmail && !eligibility.canSavePhone) {
        throw new Error("Not enough email or phone credits to select the requested number of companies.");
      }
      const response = await onFetchCompaniesByLimit(count);
      const fetched = response?.results ?? [];
      if (!fetched.length) throw new Error("No companies were returned.");
      const selectedData = fetched.map((company, index) => ({
        selectionKey: getCompanyKey(company, index),
        linkedin_url: company.linkedin_url || company.url || "",
        profile: company,
      })).filter((item) => Boolean(item.linkedin_url));
      if (!selectedData.length) throw new Error("The retrieved companies do not contain valid identifiers.");
      onSelectedCompaniesChange(fetched.map((company, index) => ({
        selectionKey: getCompanyKey(company, index),
        linkedin_url: company.linkedin_url || company.url || "",
        profile: company,
      })));
      setShowBulkSelectModal(false);
      onSaveSelected?.(selectedData, eligibility);
    } catch (error) {
      setBulkSelectError(error instanceof Error ? error.message : "Unable to retrieve companies. Please try again.");
    } finally {
      bulkSubmissionInProgress.current = false;
      setBulkSelectLoading(false);
    }
  }

  // --------------------------------------------------
  // SAVE SELECTED COMPANIES
  // --------------------------------------------------

  function handleSaveSelected() {
    const selectedData = selectedCompanies.filter((item) => Boolean(item.linkedin_url));

    if (selectedData.length > 0) {
      onSaveSelected?.(selectedData);
    }
  }

  // --------------------------------------------------
  // CURSOR PAGINATION
  // Same behavior as PeopleResults
  // --------------------------------------------------

  function changePage(direction: "next" | "previous") {
    if (loading || !onPageChange) return;

    if (direction === "next") {
      if (!nextCursor) return;

      const nextHistory = [
        ...cursorHistory.slice(0, currentPageIndex + 1),
        nextCursor,
      ];

      setCursorHistory(nextHistory);
      setCurrentPageIndex(currentPageIndex + 1);
      onSelectedCompaniesChange([]);

      onPageChange(nextCursor);
      return;
    }

    if (currentPageIndex <= 0) return;

    const previousIndex = currentPageIndex - 1;
    const previousCursor = cursorHistory[previousIndex] ?? null;

    setCurrentPageIndex(previousIndex);
    onSelectedCompaniesChange([]);

    onPageChange(previousCursor);
  }

  // --------------------------------------------------
  // LOADING STATE
  // --------------------------------------------------

  if (loading && !data) {
    return (
      <div className="empty-results">
        <BlueCircleLoader size={20} label="Searching companies" />
      </div>
    );
  }

  if (freeSearchLimitExceeded) {
    return (
      <div className="empty-results" role="alert">
        You don't have any credits. Please add credits.
      </div>
    );
  }

  // --------------------------------------------------
  // ERROR STATE
  // --------------------------------------------------

  if (error && !data) {
    return (
      <div className="empty-results" role="alert">
        {error}
      </div>
    );
  }

  // --------------------------------------------------
  // EMPTY STATE
  // --------------------------------------------------

  if (!data) {
    return (
      <div className="empty-results">
        Search for companies using the filters to see results here.
      </div>
    );
  }

  if (companies.length === 0) {
    return (
      <div className="empty-results">
        No companies found. Try adjusting your search filters.
      </div>
    );
  }

  // --------------------------------------------------
  // RESULTS UI
  // --------------------------------------------------

  return (
    <div className="company-results">

      {/* RESULTS HEADER */}

      <header className="results-hero results-hero-companies">
        <div className="results-hero-content">
          <div className="results-hero-title">
            <div className="results-hero-icon">
              <Building2 size={20} strokeWidth={2} />
            </div>
            <div className="results-hero-copy">
              <h2>{totalResults.toLocaleString("en-US")} companies found</h2>
              <p>Manage and organize your company search results</p>
            </div>
          </div>

          <div className="results-hero-metrics">
            <div className="results-hero-count">
              <strong>{totalResults.toLocaleString("en-US")}</strong>
              <span>Companies found</span>
            </div>
            {loading && (
              <span className="results-hero-loading"><BlueCircleLoader size={12} label="Updating companies" /></span>
            )}
          </div>
        </div>
      </header>

      {/* SELECTION TOOLBAR */}

      {showBulkSelectModal && (
        <div className="bulk-select-overlay" onClick={() => { if (!bulkSelectLoading) setShowBulkSelectModal(false); }}>
          <div className="bulk-select-modal" onClick={(event) => event.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="company-bulk-select-title">
            <div className="bulk-select-modal-header"><div className="bulk-select-modal-icon"><Users size={21} /></div><button type="button" className="bulk-select-close" onClick={() => setShowBulkSelectModal(false)} disabled={bulkSelectLoading} aria-label="Close modal">×</button></div>
            <h3 id="company-bulk-select-title">Select Multiple Companies</h3>
            <p className="bulk-select-description">Enter how many companies you want to retrieve and add to your selection.</p>
            <label htmlFor="company-bulk-select-count" className="bulk-select-label">Number of companies</label>
            <input id="company-bulk-select-count" type="number" min="1" max="10000" step="1" value={bulkSelectCount} disabled={bulkSelectLoading} onChange={(event) => { setBulkSelectCount(event.target.value); setBulkSelectError(""); }} />
            <span className="bulk-select-hint">You can select between 1 and 10,000 companies, subject to your API key&apos;s limits.</span>
            {bulkSelectError && <p className="bulk-select-error" role="alert">{bulkSelectError}</p>}
            <div className="bulk-select-modal-actions"><button type="button" className="bulk-select-cancel" onClick={() => setShowBulkSelectModal(false)} disabled={bulkSelectLoading}>Cancel</button><button type="button" className="bulk-select-confirm" onClick={handleBulkSelectCompanies} disabled={bulkSelectLoading}>{bulkSelectLoading ? <BlueCircleLoader size={14} label="Retrieving companies" /> : <>Continue <ChevronRight size={16} /></>}</button></div>
          </div>
        </div>
      )}

      <div className="company-selection-toolbar">
        <div className="company-selection-info">
          <label className="company-select-all">
            <input
              type="checkbox"
              checked={allSelected}
              onChange={toggleSelectAll}
              aria-label="Select all companies on this page"
            />

            <span className="company-custom-checkbox">
              <Check size={12} />
            </span>

            <span>Select all</span>

            {/* <ChevronDown
              size={14}
              className="company-select-chevron"
            /> */}
            <button
  type="button"
  className="company-select-chevron"
  onClick={() => {
    setBulkSelectCount("500");
    setBulkSelectError("");
    setShowBulkSelectModal(true);
  }}
  disabled={!onFetchCompaniesByLimit || !onValidateBulkSelection}
  aria-label="Select multiple companies"
>
  <ChevronDown size={14} />
</button>
          </label>

          <span className="company-selection-divider" />

          <span className="company-selected-count">
            {selectedCompanies.length} selected
          </span>
        </div>

        {/* <button type="button" className="results-save-button" onClick={() => { setBulkSelectCount("500"); setBulkSelectError(""); setShowBulkSelectModal(true); }} disabled={!onFetchCompaniesByLimit || !onValidateBulkSelection}>
          <Users size={16} />
          Bulk select
        </button> */}

        {selectedCompanies.length > 0 && (
          <button
            type="button"
            className="results-save-button"
            onClick={handleSaveSelected}
            disabled={!onSaveSelected}
          >
            {/* <BookmarkPlus size={16} /> */}
            Save to List
          </button>
        )}
      </div>

      {/* COMPANY CARDS */}

      <div className="company-results-list">
        {companies.map((company, index) => {
          const key = getCompanyKey(company, index);
          const selected = selectedCompanyRecords.some((item) => item.selectionKey === key);

          return (
            <div
              key={key}
              className={`company-selectable-card ${
                selected ? "selected" : ""
              }`}
            >
              <label className="company-select-checkbox">
                <input
                  type="checkbox"
                  checked={selected}
                  onChange={() => toggleCompany(company, index)}
                  aria-label={`Select ${
                    company.name || "company"
                  }`}
                />

                <span className="company-card-custom-checkbox">
                  <Check size={12} />
                </span>
              </label>

              <div className="company-select-card-content">
                <CompanyCard
  company={company}
  emailCredits={emailCredits}
  phoneCredits={phoneCredits}
  onRevealContact={onRevealContact}
/>
              </div>
            </div>
          );
        })}
      </div>

      {/* PAGINATION - SAME AS PEOPLE RESULTS */}

      {(hasPreviousPage || hasNextPage) && (
        <div className="people-results-pagination">
          <span>
            Page {currentPage}
          </span>

          <div className="people-pagination-buttons">
            <button
              type="button"
              disabled={!hasPreviousPage || loading}
              onClick={() => changePage("previous")}
              aria-label="Previous page"
            >
              <ChevronRight
                className="pagination-previous"
                size={18}
              />
            </button>

            <span>{currentPage}</span>

            <button
              type="button"
              disabled={!hasNextPage || loading}
              onClick={() => changePage("next")}
              aria-label="Next page"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
