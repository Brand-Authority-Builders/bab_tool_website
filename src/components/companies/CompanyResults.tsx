
"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Check,
  ChevronDown,
  Building2,
  LoaderCircle,
  BookmarkPlus,
} from "lucide-react";

import CompanyCard, { type Company } from "./CompanyCard";

export interface CompanySearchResponse {
  companies: Company[];
  metadata?: {
    page?: number;
    page_size?: number;
    total_results?: number;
  };
}

export interface SelectedCompany {
  linkedin_url: string;
  profile: Company;
}

interface CompanyResultsProps {
  data: CompanySearchResponse | null;
  loading: boolean;
  error: string;
  onPageChange: (page: number) => void;
  onSaveSelected?: (companies: SelectedCompany[]) => void;
  selectionResetKey?: number;
}

export default function CompanyResults({
  data,
  loading,
  error,
  onPageChange,
  onSaveSelected,
  selectionResetKey = 0,
}: CompanyResultsProps) {
  const [selectedCompanies, setSelectedCompanies] = useState<string[]>([]);

  useEffect(() => {
    setSelectedCompanies([]);
  }, [selectionResetKey]);

  const companies = useMemo(
    () => data?.companies ?? [],
    [data?.companies]
  );

  const currentPage = data?.metadata?.page ?? 1;
  const pageSize = data?.metadata?.page_size ?? 25;
  const totalResults = data?.metadata?.total_results ?? companies.length;

  const totalPages = Math.max(1, Math.ceil(totalResults / pageSize));

  function getCompanyKey(company: Company, index: number) {
    return (
      company.url ||
      company.domain ||
      company.website ||
      company.name ||
      `company-${index}`
    );
  }

  const selectableKeys = companies.map((company, index) =>
    getCompanyKey(company, index)
  );

  const allSelected =
    selectableKeys.length > 0 &&
    selectableKeys.every((key) => selectedCompanies.includes(key));

  function toggleCompany(key: string) {
    setSelectedCompanies((previous) =>
      previous.includes(key)
        ? previous.filter((item) => item !== key)
        : [...previous, key]
    );
  }

  function toggleSelectAll() {
    if (allSelected) {
      setSelectedCompanies((previous) =>
        previous.filter((key) => !selectableKeys.includes(key))
      );
    } else {
      setSelectedCompanies((previous) => [
        ...new Set([...previous, ...selectableKeys]),
      ]);
    }
  }

  function handleSaveSelected() {
    const selectedData: SelectedCompany[] = companies
      .map((company, index) => ({
        key: getCompanyKey(company, index),
        company,
      }))
      .filter(({ key }) => selectedCompanies.includes(key))
      .map(({ company }) => ({
        linkedin_url:
          company.url ||
          company.domain ||
          company.website ||
          "",
        profile: company,
      }))
      .filter((item) => Boolean(item.linkedin_url));

    if (selectedData.length > 0) {
      onSaveSelected?.(selectedData);
    }
  }

  function changePage(page: number) {
    if (page < 1 || page > totalPages || page === currentPage) {
      return;
    }

    setSelectedCompanies([]);
    onPageChange(page);
  }

  if (loading && !data) {
    return (
      <div className="empty-results">
        <LoaderCircle className="results-loading-icon" size={20} />
        Searching companies...
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="empty-results" role="alert">
        {error}
      </div>
    );
  }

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

  return (
    <div className="company-results">
      {/* Company results header */}
      <div className="company-results-summary">
        <div className="company-results-heading">
          <div className="company-results-icon">
            <Building2 size={19} />
          </div>

          <div>
            <h2>Companies</h2>
            <p>Manage and organize your company search results</p>
          </div>
        </div>

        <div className="company-results-stats">
          <div className="company-total-count">
            <span className="company-total-number">
              {totalResults.toLocaleString("en-US")}
            </span>
            <span className="company-total-label">
              Companies found
            </span>
          </div>

          <div className="company-selected-indicator">
            <span className="company-selected-dot" />
            {selectedCompanies.length} selected
          </div>

          {loading && (
            <span className="company-loading">
              <LoaderCircle size={15} />
              Updating results
            </span>
          )}
        </div>
      </div>

      {/* Selection toolbar */}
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
            <ChevronDown size={14} className="company-select-chevron" />
          </label>

          <span className="company-selection-divider" />

          <span className="company-selected-count">
            {selectedCompanies.length} selected
          </span>
        </div>

        {selectedCompanies.length > 0 && (
          <button
            type="button"
            className="results-save-button"
            onClick={handleSaveSelected}
            disabled={!onSaveSelected}
          >
            <BookmarkPlus size={16} />
            Save to List
          </button>
        )}
      </div>

      {/* Company cards */}
      <div className="company-results-list">
        {companies.map((company, index) => {
          const key = getCompanyKey(company, index);
          const selected = selectedCompanies.includes(key);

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
                  onChange={() => toggleCompany(key)}
                  aria-label={`Select ${company.name || "company"}`}
                />
                <span className="company-card-custom-checkbox">
                  <Check size={12} />
                </span>
              </label>

              <div className="company-select-card-content">
                <CompanyCard company={company} />
              </div>
            </div>
          );
        })}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="company-pagination">
          <button
            type="button"
            disabled={currentPage <= 1 || loading}
            onClick={() => changePage(currentPage - 1)}
          >
            Previous
          </button>

          <span>
            Page <strong>{currentPage}</strong> of {totalPages}
          </span>

          <button
            type="button"
            disabled={currentPage >= totalPages || loading}
            onClick={() => changePage(currentPage + 1)}
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
