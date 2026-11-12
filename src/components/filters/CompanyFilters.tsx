
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Search, ChevronDown } from "lucide-react";
import {
  FILTER_CONFLICT_MESSAGE,
  getIncludeExcludeDuplicates,
} from "./filterUtils";
import useDismissOnOutsidePointerDown from "./useDismissOnOutsidePointerDown";

export type CompanyExcludeFilters = Record<string, string[]>;

export type CompanySearchPayload = Record<string, any> & {
  page: number;
  tab?: "total" | "netNew";
};

interface CompanyFiltersProps {
  onSearch: (payload: CompanySearchPayload) => void;
  onExcludeFilters: (filters: CompanyExcludeFilters) => void;
  loading: boolean;
  error: string;
  onClear: () => void;
}

interface FilterDefinition {
  key: string;
  label: string;
  type:
    | "include"
    | "exact"
    | "range"
    | "enum"
    | "boolean"
    | "json"
    | "ids";
  placeholder?: string;
  options?: string[];
  minPlaceholder?: string;
  maxPlaceholder?: string;
  description?: string;
}

interface ApiOption {
  id: number;
  label: string;
}

const BACKEND_URL = (
  process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:5001"
).replace(/\/+$/, "");
const FILTERS_API_URL = `${BACKEND_URL}/api/filters`;

// These endpoints match the filters controller routes in the backend.
// If your company-options controller uses different type slugs, change only
// the final path segment for signal/news here.
const FILTER_OPTION_ENDPOINTS = {
  companyTypes: "/types",
  lastFundingRounds: "/last-funding-round-names",
  fundingRounds: "/funding-rounds-names",
  seniorities: "/employee-count-seniorities",
  departments: "/employee-count-departments",
  ownershipStatuses: "/ownership-statuses",
  visitGenders: "/visits-breakdown-genders",
  signalOptions: "/company-options/signals",
  newsOptions: "/company-options/news",
  tabs: "/tabs",
  industries: "/industries",
} as const;

function getApiRows<T>(response: any): T[] {
  if (Array.isArray(response)) return response as T[];
  if (Array.isArray(response?.data)) return response.data as T[];
  if (Array.isArray(response?.data?.data)) return response.data.data as T[];
  return [];
}

async function fetchFilterOptions<T>(endpoint: string): Promise<T[]> {
  const response = await fetch(`${FILTERS_API_URL}${endpoint}`, {
    method: "GET",
    headers: { Accept: "application/json" },
    credentials: "include",
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Failed to load ${endpoint} (${response.status})`);
  }

  const body = await response.json();
  if (body?.success === false) {
    throw new Error(body?.message || `Failed to load ${endpoint}`);
  }

  return getApiRows<T>(body);
}

/**
 * Saleshandy company search filters.
 */
const filterDefinitions: FilterDefinition[] = [
  {
    key: "signalIds",
    label: "Company Signals",
    type: "ids",
  },
  {
    key: "newsIds",
    label: "Company News",
    type: "ids",
  },
  {
    key: "company_name",
    label: "Company Name",
    type: "exact",
    placeholder: "Google, Microsoft, Amazon",
  },
  {
    key: "company_hq_location",
    label: "Company HQ Location",
    type: "exact",
    placeholder: "Gujarat, India, California, USA",
  },
  {
    key: "company_founded_year",
    label: "Company Founded Year",
    type: "range",
    minPlaceholder: "From year",
    maxPlaceholder: "To year",
  },
  {
    key: "company_industry",
    label: "Company Industry",
    type: "include",
    placeholder: "Software Development, Retail",
  },
  {
    key: "company_domain",
    label: "Company Domain",
    type: "include",
    placeholder: "google.com, saleshandy.com",
  },
  {
    key: "type",
    label: "Company Type",
    type: "enum",
  },
  {
    key: "sic_codes",
    label: "SIC Codes",
    type: "include",
    placeholder: "7372, 3571",
  },
  {
    key: "naics_codes",
    label: "NAICS Codes",
    type: "include",
    placeholder: "511210, 541511",
  },
  {
    key: "product_reviews_score_change",
    label: "Product Reviews Score Change",
    type: "json",
    description:
      'JSON: {"duration":"monthly","direction":"down","points_range":{"min":"2.0","max":"4.5"}}',
  },
  {
    key: "is_b2b",
    label: "B2B Company",
    type: "boolean",
  },
  {
    key: "is_saas",
    label: "SaaS Company",
    type: "boolean",
  },
  {
    key: "technologies_used",
    label: "Technologies Used",
    type: "include",
    placeholder: "React, AWS, Salesforce CRM",
  },
  {
    key: "last_funding_round_name",
    label: "Last Funding Round Name",
    type: "include",
  },
  {
    key: "last_funding_round_amount_raised",
    label: "Last Funding Round Amount Raised",
    type: "range",
    minPlaceholder: "Minimum USD",
    maxPlaceholder: "Maximum USD",
  },
  {
    key: "last_funding_round_announced_date",
    label: "Last Funding Round Announced Date",
    type: "range",
    minPlaceholder: "YYYY-MM-DD",
    maxPlaceholder: "YYYY-MM-DD",
  },
  {
    key: "funding_rounds_name",
    label: "Funding Rounds Name",
    type: "include",
  },
  {
    key: "company_funding_amount",
    label: "Company Funding Amount",
    type: "range",
    minPlaceholder: "Minimum USD",
    maxPlaceholder: "Maximum USD",
  },
  {
    key: "company_funding_date",
    label: "Company Funding Date",
    type: "range",
    minPlaceholder: "YYYY-MM-DD",
    maxPlaceholder: "YYYY-MM-DD",
  },
  {
    key: "company_annual_revenue",
    label: "Company Annual Revenue",
    type: "range",
    minPlaceholder: "Minimum USD",
    maxPlaceholder: "Maximum USD",
  },
  {
    key: "company_size",
    label: "Company Size (Employees)",
    type: "range",
    minPlaceholder: "Minimum employees",
    maxPlaceholder: "Maximum employees",
  },
  {
    key: "employee_count_seniority",
    label: "Employee Count by Seniority",
    type: "json",
    description:
      'JSON: [{"group":"owner","count":{"min":"1","max":"5"}},{"group":"vp","count":{"min":"3","max":"15"}}]',
  },
  {
    key: "employee_count_department",
    label: "Employee Count by Department",
    type: "json",
    description:
      'JSON: [{"group":"sales","count":{"min":"10","max":"100"}}]',
  },
  {
    key: "base_salary",
    label: "Base Salary",
    type: "json",
    description:
      'JSON: [{"title":{"includes":["software engineer"],"excludes":[],"exactMatch":0},"range":{"min":"30000","max":"50000"}}]',
  },
  {
    key: "ownership_status",
    label: "Ownership Status",
    type: "enum",
  },
  {
    key: "website",
    label: "Website",
    type: "include",
    placeholder: "https://www.hubspot.com",
  },
  {
    key: "look_alike_company_name",
    label: "Look Alike Companies",
    type: "json",
    description:
      'JSON: [{"value":"hubspot.com"},{"value":"Salesforce"}]',
  },
  {
    key: "linkedin_url",
    label: "LinkedIn Company URL",
    type: "exact",
    placeholder: "https://linkedin.com/company/hubspot",
  },
  {
    key: "followers_count_linkedin",
    label: "LinkedIn Followers Count",
    type: "range",
    minPlaceholder: "Minimum followers",
    maxPlaceholder: "Maximum followers",
  },
  {
    key: "active_job_postings_title",
    label: "Active Job Posting Titles",
    type: "include",
    placeholder: "Software Engineer, Product Manager",
  },
  {
    key: "active_job_postings_count",
    label: "Active Job Postings Count",
    type: "range",
    minPlaceholder: "Minimum jobs",
    maxPlaceholder: "Maximum jobs",
  },
  {
    key: "total_website_visits_monthly",
    label: "Monthly Website Visits",
    type: "range",
    minPlaceholder: "Minimum visits",
    maxPlaceholder: "Maximum visits",
  },
  {
    key: "rank_global",
    label: "Global Rank",
    type: "range",
    minPlaceholder: "Minimum rank",
    maxPlaceholder: "Maximum rank",
  },
  {
    key: "visits_breakdown_by_country",
    label: "Website Visits by Country",
    type: "json",
    description:
      'JSON: [{"country":"United States","percentage":{"min":"20","max":"60"}}]',
  },
  {
    key: "visits_breakdown_by_gender",
    label: "Website Visits by Gender",
    type: "json",
    description:
      'JSON: [{"gender":"female","percentage":{"min":"30","max":"70"}}]',
  },
  {
    key: "product_reviews_aggregate_score",
    label: "Product Reviews Aggregate Score",
    type: "range",
    minPlaceholder: "Minimum score",
    maxPlaceholder: "Maximum score",
  },
  {
    key: "product_reviews_count",
    label: "Product Reviews Count",
    type: "range",
    minPlaceholder: "Minimum reviews",
    maxPlaceholder: "Maximum reviews",
  },
  {
    key: "employee_reviews_total_count",
    label: "Employee Reviews Total Count",
    type: "range",
    minPlaceholder: "Minimum reviews",
    maxPlaceholder: "Maximum reviews",
  },
  {
    key: "employee_reviews_aggregate_score",
    label: "Employee Reviews Aggregate Score",
    type: "range",
    minPlaceholder: "Minimum score",
    maxPlaceholder: "Maximum score",
  },
  {
    key: "employee_reviews_business_outlook",
    label: "Employee Reviews Business Outlook",
    type: "range",
    minPlaceholder: "Minimum score",
    maxPlaceholder: "Maximum score",
  },
  {
    key: "employee_reviews_ceo_approval",
    label: "Employee Reviews CEO Approval",
    type: "range",
    minPlaceholder: "Minimum score",
    maxPlaceholder: "Maximum score",
  },
  {
    key: "employee_reviews_career_opportunities",
    label: "Employee Reviews Career Opportunities",
    type: "range",
    minPlaceholder: "Minimum score",
    maxPlaceholder: "Maximum score",
  },
  {
    key: "employee_reviews_recommend",
    label: "Employee Reviews Recommend",
    type: "range",
    minPlaceholder: "Minimum score",
    maxPlaceholder: "Maximum score",
  },
  {
    key: "employee_reviews_work_life_balance",
    label: "Employee Reviews Work Life Balance",
    type: "range",
    minPlaceholder: "Minimum score",
    maxPlaceholder: "Maximum score",
  },
  {
    key: "employee_reviews_culture_values",
    label: "Employee Reviews Culture Values",
    type: "range",
    minPlaceholder: "Minimum score",
    maxPlaceholder: "Maximum score",
  },
  {
    key: "keywords",
    label: "Keywords",
    type: "include",
    placeholder: "Artificial Intelligence, Machine Learning",
  },
  {
    key: "social_urls",
    label: "Social URLs",
    type: "include",
    placeholder: "https://twitter.com/HubSpot",
  },
];


// --------------------------------------------------
// Company filter categories
// --------------------------------------------------

const filterCategories = [
  {
    title: "Company Information",

    keys: [
      "company_name",
      "company_hq_location",
      "company_founded_year",
      "company_industry",
      "company_domain",
      "type",
      "sic_codes",
      "naics_codes",
    ],
  },
  {
    title: "Company Signals & News",
    
    keys: ["signalIds", "newsIds"],
  },
  {
    title: "Funding & Financials",
    
    keys: [
      "last_funding_round_name",
      "last_funding_round_amount_raised",
      "last_funding_round_announced_date",
      "funding_rounds_name",
      "company_funding_amount",
      "company_funding_date",
      "company_annual_revenue",
      "ownership_status",
    ],
  },
  {
    title: "Employees & Hiring",
    
    keys: [
      "company_size",
      "employee_count_seniority",
      "employee_count_department",
      "base_salary",
      "active_job_postings_title",
      "active_job_postings_count",
    ],
  },
  {
    title: "Technology & Online Presence",
    
    keys: [
      "is_b2b",
      "is_saas",
      "technologies_used",
      "website",
      "linkedin_url",
      "followers_count_linkedin",
      "social_urls",
    ],
  },
  {
    title: "Website Analytics",
    
    keys: [
      "total_website_visits_monthly",
      "rank_global",
      "visits_breakdown_by_country",
      "visits_breakdown_by_gender",
    ],
  },
  {
    title: "Reviews & Similar Companies",
   
    keys: [
      "product_reviews_score_change",
      "product_reviews_aggregate_score",
      "product_reviews_count",
      "employee_reviews_total_count",
      "employee_reviews_aggregate_score",
      "employee_reviews_business_outlook",
      "employee_reviews_ceo_approval",
      "employee_reviews_career_opportunities",
      "employee_reviews_recommend",
      "employee_reviews_work_life_balance",
      "employee_reviews_culture_values",
      "look_alike_company_name",
      "keywords",
    ],
  },
];

function splitValues(value: string): string[] {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

// --------------------------------------------------
// Multi-value input
// --------------------------------------------------

function MultiValueInput({
  id,
  value,
  placeholder,
  onChange,
}: {
  id: string;
  value: string;
  placeholder?: string;
  onChange: (value: string) => void;
}) {
  const [inputValue, setInputValue] = useState("");

  const selectedValues = splitValues(value);

  function addValues(rawValue: string) {
    const newValues = splitValues(rawValue);

    if (!newValues.length) return;

    const combined = [
      ...new Set([...selectedValues, ...newValues]),
    ];

    onChange(combined.join(", "));
    setInputValue("");
  }

  function removeValue(valueToRemove: string) {
    onChange(
      selectedValues
        .filter((item) => item !== valueToRemove)
        .join(", ")
    );
  }

  return (
    <div>
      <input
        id={id}
        className="people-filter-input"
        type="text"
        value={inputValue}
        placeholder={placeholder || "Enter values"}
        onChange={(event) => setInputValue(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === ",") {
            event.preventDefault();
            addValues(inputValue);
          }
        }}
        onBlur={() => {
          if (inputValue.trim()) {
            addValues(inputValue);
          }
        }}
      />

      {selectedValues.length > 0 && (
        <div className="people-filter-selected-values">
          {selectedValues.map((item) => (
            <span className="people-filter-value-chip" key={item}>
              {item}

              <button
                type="button"
                aria-label={`Remove ${item}`}
                onClick={() => removeValue(item)}
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

// --------------------------------------------------
// Range input
// --------------------------------------------------

function CompanyRange({
  minValue,
  maxValue,
  minPlaceholder,
  maxPlaceholder,
  onMinChange,
  onMaxChange,
}: {
  minValue: string;
  maxValue: string;
  minPlaceholder?: string;
  maxPlaceholder?: string;
  onMinChange: (value: string) => void;
  onMaxChange: (value: string) => void;
}) {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "1fr 1fr",
        gap: "8px",
      }}
    >
      <input
        className="people-filter-input"
        type="text"
        value={minValue}
        placeholder={minPlaceholder || "Minimum"}
        onChange={(event) => onMinChange(event.target.value)}
      />

      <input
        className="people-filter-input"
        type="text"
        value={maxValue}
        placeholder={maxPlaceholder || "Maximum"}
        onChange={(event) => onMaxChange(event.target.value)}
      />
    </div>
  );
}

// --------------------------------------------------
// Multi-select dropdown
// --------------------------------------------------

function CompanyMultiSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string[];
  options: { id: number | string; label: string }[];
  onChange: (value: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useDismissOnOutsidePointerDown(dropdownRef, open, () => setOpen(false));

  const selected = value.map(String);

  return (
    <div className="company-multi-select" ref={dropdownRef}>
      <button
        type="button"
        className={
          "people-filter-input company-multi-select-trigger " +
          (open ? "open" : "")
        }
        onClick={() => setOpen((previous) => !previous)}
        aria-expanded={open}
      >
        <span>
          {selected.length
            ? `${selected.length} selected`
            : `Select ${label.toLowerCase()}`}
        </span>

        <ChevronDown
          size={15}
          className={open ? "company-chevron-open" : ""}
        />
      </button>

      {open && (
        <div className="company-multi-select-menu">
          {options.map((option) => {
            const optionValue = String(option.id);
            const isSelected = selected.includes(optionValue);

            return (
              <button
                key={option.id}
                type="button"
                className={
                  "company-multi-select-option " +
                  (isSelected ? "selected" : "")
                }
                onClick={() => {
                  const next = isSelected
                    ? selected.filter((id) => id !== optionValue)
                    : [...selected, optionValue];

                  onChange(next);
                }}
              >
                <span
                  className={
                    "company-multi-checkbox " +
                    (isSelected ? "checked" : "")
                  }
                >
                  {isSelected ? "✓" : ""}
                </span>

                {option.label}
              </button>
            );
          })}

          <div className="company-multi-select-footer">
            <button
              type="button"
              onClick={() => onChange([])}
            >
              Clear
            </button>

            <button
              type="button"
              onClick={() => setOpen(false)}
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// --------------------------------------------------
// Main Company Filters
// --------------------------------------------------

export default function CompanyFilters({
  onSearch,
  onExcludeFilters,
  loading,
  error,
  onClear,
}: CompanyFiltersProps) {
  const [values, setValues] = useState<Record<string, any>>({});
  const [conflictErrors, setConflictErrors] = useState<Record<string, boolean>>({});

  const [companyTypeOptions, setCompanyTypeOptions] = useState<ApiOption[]>([]);
  const [lastFundingRoundOptions, setLastFundingRoundOptions] = useState<ApiOption[]>([]);
  const [fundingRoundOptions, setFundingRoundOptions] = useState<ApiOption[]>([]);
  const [seniorityOptions, setSeniorityOptions] = useState<ApiOption[]>([]);
  const [departmentOptions, setDepartmentOptions] = useState<ApiOption[]>([]);
  const [ownershipOptions, setOwnershipOptions] = useState<ApiOption[]>([]);
  const [genderOptions, setGenderOptions] = useState<ApiOption[]>([]);
  const [signalOptions, setSignalOptions] = useState<ApiOption[]>([]);
  const [newsOptions, setNewsOptions] = useState<ApiOption[]>([]);
  const [industryOptions, setIndustryOptions] = useState<ApiOption[]>([]);
  const [tabOptions, setTabOptions] = useState<ApiOption[]>([]);
  const [optionsLoading, setOptionsLoading] = useState(true);
  const [optionsError, setOptionsError] = useState("");

  useEffect(() => {
    let cancelled = false;

    const requests = [
      ["companyTypes", FILTER_OPTION_ENDPOINTS.companyTypes],
      ["lastFundingRounds", FILTER_OPTION_ENDPOINTS.lastFundingRounds],
      ["fundingRounds", FILTER_OPTION_ENDPOINTS.fundingRounds],
      ["seniorities", FILTER_OPTION_ENDPOINTS.seniorities],
      ["departments", FILTER_OPTION_ENDPOINTS.departments],
      ["ownershipStatuses", FILTER_OPTION_ENDPOINTS.ownershipStatuses],
      ["visitGenders", FILTER_OPTION_ENDPOINTS.visitGenders],
      ["signalOptions", FILTER_OPTION_ENDPOINTS.signalOptions],
      ["newsOptions", FILTER_OPTION_ENDPOINTS.newsOptions],
      ["tabs", FILTER_OPTION_ENDPOINTS.tabs],
      ["industries", FILTER_OPTION_ENDPOINTS.industries],
    ] as const;

    async function loadAllOptions() {
      setOptionsLoading(true);
      setOptionsError("");

      const results = await Promise.allSettled(
        requests.map(async ([key, endpoint]) => ({
          key,
          rows: await fetchFilterOptions<any>(endpoint),
        }))
      );

      if (cancelled) return;

      const failures: string[] = [];
      results.forEach((result, index) => {
        if (result.status === "rejected") {
          failures.push(requests[index][0]);
          return;
        }

        const { key, rows } = result.value;
        const normalized: ApiOption[] = rows
          .map((row: any) => ({
            id: Number(row.id),
            label: String(row.label ?? row.name ?? row.value ?? "").trim(),
          }))
          .filter((option: ApiOption) =>
            Number.isFinite(option.id) && option.label.length > 0
          );

        switch (key) {
          case "companyTypes": setCompanyTypeOptions(normalized); break;
          case "lastFundingRounds": setLastFundingRoundOptions(normalized); break;
          case "fundingRounds": setFundingRoundOptions(normalized); break;
          case "seniorities": setSeniorityOptions(normalized); break;
          case "departments": setDepartmentOptions(normalized); break;
          case "ownershipStatuses": setOwnershipOptions(normalized); break;
          case "visitGenders": setGenderOptions(normalized); break;
          case "signalOptions": setSignalOptions(normalized); break;
          case "newsOptions": setNewsOptions(normalized); break;
          case "tabs": setTabOptions(normalized); break;
          case "industries": setIndustryOptions(normalized); break;
        }
      });

      if (failures.length) {
        setOptionsError(`Some filter options could not be loaded: ${failures.join(", ")}.`);
      }
      setOptionsLoading(false);
    }

    loadAllOptions().catch((err) => {
      if (!cancelled) {
        setOptionsError(err instanceof Error ? err.message : "Unable to load filter options.");
        setOptionsLoading(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, []);

  const optionsByIncludeKey = useMemo<Record<string, { id: string; label: string }[]>>(
    () => ({
      company_industry: industryOptions.map((option) => ({ id: option.label, label: option.label })),
      last_funding_round_name: lastFundingRoundOptions.map((option) => ({ id: option.label, label: option.label })),
      funding_rounds_name: fundingRoundOptions.map((option) => ({ id: option.label, label: option.label })),
    }),
    [industryOptions, lastFundingRoundOptions, fundingRoundOptions]
  );

const [openCategories, setOpenCategories] = useState<
  Record<string, boolean>
>({
  "Company Information": true,
});

  function toggleCategory(category: string) {
    setOpenCategories((previous) => ({
      ...previous,
      [category]: !previous[category],
    }));
  }

  const [exactMatches, setExactMatches] = useState<
    Record<string, boolean>
  >({});

  const [tab, setTab] = useState<"netNew" | "total">("netNew");

  const [validationError, setValidationError] = useState("");

  function updateValue(key: string, value: any) {
    const field = key.endsWith("__exclude")
      ? key.slice(0, -"__exclude".length)
      : key;
    const supportsExclude = filterDefinitions.some(
      (definition) =>
        definition.key === field &&
        (definition.type === "include" || definition.type === "exact")
    );
    const nextValues = { ...values, [key]: value };

    if (supportsExclude) {
      const hasDuplicate = getIncludeExcludeDuplicates(
        nextValues[field],
        nextValues[field + "__exclude"]
      ).length > 0;

      if (hasDuplicate) {
        nextValues[field] = "";
        nextValues[field + "__exclude"] = "";
      }

      setConflictErrors((previous) => ({
        ...previous,
        [field]: hasDuplicate,
      }));
    }

    setValues(nextValues);

    setValidationError("");
  }

  function updateExactMatch(key: string, checked: boolean) {
    setExactMatches((previous) => ({
      ...previous,
      [key]: checked,
    }));
  }

  function getRangeValue(key: string, part: "min" | "max") {
    return values[key]?.[part] ?? "";
  }

  // --------------------------------------------------
  // Build Saleshandy payload
  // --------------------------------------------------

  function buildPayload(): CompanySearchPayload {
    const payload: CompanySearchPayload = {
      page: Math.min(
        400,
        Math.max(1, Number(values.page) || 1)
      ),
      tab,
    };

    for (const definition of filterDefinitions) {
      const key = definition.key;
      const value = values[key];

      if (
        value === undefined ||
        value === null ||
        value === ""
      ) {
        if (
          definition.type !== "include" &&
          definition.type !== "exact"
        ) {
          continue;
        }
      }

      switch (definition.type) {
        case "include":
        case "exact": {
          const includes = splitValues(
            String(values[key] ?? "")
          );

          const excludes = splitValues(
            String(values[key + "__exclude"] ?? "")
          );

          if (!includes.length && !excludes.length) break;

          const filter: Record<string, any> = {};

          if (includes.length) {
            filter.includes = includes;
          }

          if (excludes.length) {
            filter.excludes = excludes;
          }

          if (definition.type === "exact") {
            filter.exactMatch = exactMatches[key] ? 1 : 0;
          }

          payload[key] = filter;
          break;
        }

        case "range": {
          const min = String(value?.min ?? "").trim();
          const max = String(value?.max ?? "").trim();

          if (!min && !max) break;

          payload[key] = {
            ...(min ? { min } : {}),
            ...(max ? { max } : {}),
          };

          break;
        }

        case "enum": {
          if (value) {
            payload[key] = value;
          }
          break;
        }

        case "boolean": {
          if (value === "true" || value === "false") {
            payload[key] = value === "true";
          }
          break;
        }

        case "ids": {
          if (Array.isArray(value) && value.length) {
            payload[key] = value.map(Number);
          }
          break;
        }

        case "json": {
          if (!value) break;

          if (typeof value === "object") {
            payload[key] = value;
            break;
          }

          if (typeof value === "string") {
            try {
              payload[key] = JSON.parse(value);
            } catch {
              throw new Error(
                `${definition.label}: Please enter valid JSON.`
              );
            }
          }

          break;
        }
      }
    }

    return payload;
  }

  // --------------------------------------------------
  // Validate payload
  // --------------------------------------------------

  function validatePayload(
    payload: CompanySearchPayload
  ): boolean {
    for (const definition of filterDefinitions) {
      const value = payload[definition.key];

      if (value === undefined || value === null) continue;

      if (definition.type === "range") {
        const min = value.min;
        const max = value.max;

        const isDateField = definition.key.includes("date");

        if (isDateField) {
          const validDate = (date: unknown) =>
            typeof date === "string" &&
            /^\d{4}-\d{2}-\d{2}$/.test(date) &&
            !Number.isNaN(Date.parse(date));

          if (
            (min && !validDate(min)) ||
            (max && !validDate(max))
          ) {
            setValidationError(
              `${definition.label}: dates must use YYYY-MM-DD format.`
            );
            return false;
          }

          if (min && max && min > max) {
            setValidationError(
              `${definition.label}: minimum date cannot be after maximum date.`
            );
            return false;
          }
        } else if (
          min !== undefined &&
          max !== undefined &&
          min !== "" &&
          max !== "" &&
          Number.isFinite(Number(min)) &&
          Number.isFinite(Number(max)) &&
          Number(min) > Number(max)
        ) {
          setValidationError(
            `${definition.label}: minimum value cannot exceed maximum value.`
          );
          return false;
        }
      }
    }

    if (
      Array.isArray(payload.signalIds) &&
      payload.signalIds.some(
        (id: number) => !signalOptions.some((option) => option.id === id)
      )
    ) {
      setValidationError("Please select valid company signal IDs.");
      return false;
    }

    if (
      Array.isArray(payload.newsIds) &&
      payload.newsIds.some(
        (id: number) => !newsOptions.some((option) => option.id === id)
      )
    ) {
      setValidationError("Please select valid company news IDs.");
      return false;
    }

    if (
      Array.isArray(payload.look_alike_company_name) &&
      payload.look_alike_company_name.length > 5
    ) {
      setValidationError(
        "You can add a maximum of 5 look-alike companies."
      );
      return false;
    }

    return true;
  }

  // --------------------------------------------------
  // Legacy exclusion callback compatibility
  // --------------------------------------------------

  function getExcludeFilters(): CompanyExcludeFilters {
    const exclusions: CompanyExcludeFilters = {};

    filterDefinitions.forEach((definition) => {
      if (
        definition.type !== "include" &&
        definition.type !== "exact"
      ) {
        return;
      }

      const excluded = splitValues(
        String(values[definition.key + "__exclude"] ?? "")
      );

      if (excluded.length) {
        exclusions[definition.key] = excluded;
      }
    });

    return exclusions;
  }

  // --------------------------------------------------
  // Search
  // --------------------------------------------------

  function handleSearch(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setValidationError("");

    const conflictingFields = filterDefinitions.filter((definition) => {
      if (definition.type !== "include" && definition.type !== "exact") {
        return false;
      }

      return getIncludeExcludeDuplicates(
        values[definition.key],
        values[definition.key + "__exclude"]
      ).length > 0;
    });

    if (conflictingFields.length > 0) {
      const clearedValues = { ...values };
      conflictingFields.forEach(({ key }) => {
        clearedValues[key] = "";
        clearedValues[key + "__exclude"] = "";
      });
      setValues(clearedValues);
      setConflictErrors((previous) => ({
        ...previous,
        ...Object.fromEntries(conflictingFields.map(({ key }) => [key, true])),
      }));
      setValidationError("Duplicate Include/Exclude values were found. Both fields were cleared; enter distinct values to search.");
      return;
    }

    try {
      const payload = buildPayload();

      if (!validatePayload(payload)) return;

      const exclusions = getExcludeFilters();

      console.log(
        "Saleshandy Company Search - request payload:",
        JSON.stringify(payload, null, 2)
      );

      onExcludeFilters(exclusions);
      onSearch(payload);
    } catch (err) {
      setValidationError(
        err instanceof Error
          ? err.message
          : "Unable to build company search filters."
      );
    }
  }

  // --------------------------------------------------
  // Clear filters
  // --------------------------------------------------

  function clearFilters() {
    setValues({});
    setConflictErrors({});
    setExactMatches({});
    setTab("netNew");
    setValidationError("");

    onExcludeFilters({});
    onClear();
  }

  // --------------------------------------------------
  // Render individual filter
  // --------------------------------------------------

  function renderFilter(definition: FilterDefinition) {
    const {
      key,
      label,
      type,
      placeholder,
      options,
      description,
    } = definition;

    const value = values[key] ?? "";
    const hasConflicts =
      (type === "include" || type === "exact") &&
      (Boolean(conflictErrors[key]) ||
        getIncludeExcludeDuplicates(
          value,
          values[key + "__exclude"]
        ).length > 0);
    const includeOptions = optionsByIncludeKey[key] || [];
    const enumOptions =
      key === "type"
        ? companyTypeOptions.map((option) => option.label)
        : key === "ownership_status"
          ? ownershipOptions.map((option) => option.label)
          : options || [];

    return (
      <div className="people-filter-field" key={key}>
        <label
          className="people-filter-label"
          htmlFor={`company-${key}-include`}
        >
          {label}
        </label>

        {/* Include / Exclude text filters */}

        {type === "include" && (
          <>
            <div className="filter-control-pair include-filter-control">
              {includeOptions.length > 0 ? (
                <CompanyMultiSelect
                  label={label}
                  value={splitValues(String(value))}
                  options={includeOptions}
                  onChange={(selected) => updateValue(key, selected.join(", "))}
                />
              ) : (
                <MultiValueInput
                  id={`company-${key}-include`}
                  value={String(value)}
                  placeholder={placeholder}
                  onChange={(nextValue) => updateValue(key, nextValue)}
                />
              )}
            </div>

            <div className="filter-control-pair exclude-filter-control">
              {includeOptions.length > 0 ? (
                <CompanyMultiSelect
                  label={`excluded ${label}`}
                  value={splitValues(String(values[key + "__exclude"] ?? ""))}
                  options={includeOptions}
                  onChange={(selected) => updateValue(key + "__exclude", selected.join(", "))}
                />
              ) : (
                <MultiValueInput
                  id={`company-${key}-exclude`}
                  value={String(values[key + "__exclude"] ?? "")}
                  placeholder={`Exclude ${label.toLowerCase()}...`}
                  onChange={(nextValue) => updateValue(key + "__exclude", nextValue)}
                />
              )}
            </div>
          </>
        )}

        {/* Exact-match filters */}

        {type === "exact" && (
          <>
            <div className="filter-control-pair include-filter-control">
              <MultiValueInput
                id={`company-${key}-include`}
                value={String(value)}
                placeholder={placeholder}
                onChange={(nextValue) => updateValue(key, nextValue)}
              />
            </div>

            <div className="filter-control-pair exclude-filter-control">
              <MultiValueInput
                id={`company-${key}-exclude`}
                value={String(values[key + "__exclude"] ?? "")}
                placeholder={`Exclude ${label.toLowerCase()}...`}
                onChange={(nextValue) => updateValue(key + "__exclude", nextValue)}
              />
            </div>

            <label className="people-filter-toggle">
              <input
                type="checkbox"
                checked={!!exactMatches[key]}
                onChange={(event) =>
                  updateExactMatch(key, event.target.checked)
                }
              />
              <span>Exact match</span>
            </label>
          </>
        )}

        {/* Range filters */}

        {type === "range" && (
          <CompanyRange
            minValue={getRangeValue(key, "min")}
            maxValue={getRangeValue(key, "max")}
            minPlaceholder={definition.minPlaceholder}
            maxPlaceholder={definition.maxPlaceholder}
            onMinChange={(nextValue) =>
              updateValue(key, {
                ...values[key],
                min: nextValue,
              })
            }
            onMaxChange={(nextValue) =>
              updateValue(key, {
                ...values[key],
                max: nextValue,
              })
            }
          />
        )}

        {/* Enum filters */}

        {type === "enum" && (
          <select
            id={"company-" + key}
            className="people-filter-input"
            value={String(value)}
            onChange={(event) =>
              updateValue(key, event.target.value)
            }
          >
            <option value="">Select {label}</option>

            {enumOptions.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        )}

        {/* Boolean filters */}

        {type === "boolean" && (
          <select
            id={"company-" + key}
            className="people-filter-input"
            value={String(value)}
            onChange={(event) =>
              updateValue(key, event.target.value)
            }
          >
            <option value="">Any</option>
            <option value="true">Yes</option>
            <option value="false">No</option>
          </select>
        )}

        {/* Numeric ID dropdowns */}

        {type === "ids" && (
          <CompanyMultiSelect
            label={label}
            value={
              Array.isArray(value)
                ? value.map(String)
                : []
            }
            options={
              key === "signalIds"
                ? signalOptions
                : newsOptions
            }
            onChange={(ids) => updateValue(key, ids)}
          />
        )}

        {/* Advanced JSON filters */}

        {type === "json" && (
          <>
            <textarea
              id={"company-" + key}
              className="people-filter-input"
              rows={4}
              value={
                typeof value === "string"
                  ? value
                  : value
                    ? JSON.stringify(value, null, 2)
                    : ""
              }
              placeholder="Enter valid JSON"
              onChange={(event) =>
                updateValue(key, event.target.value)
              }
            />

            {description && (
              <small>{description}</small>
            )}

            {key === "employee_count_seniority" && seniorityOptions.length > 0 && (
              <small>
                Available groups: {seniorityOptions.map((option) => option.label).join(", ")}
              </small>
            )}
            {key === "employee_count_department" && departmentOptions.length > 0 && (
              <small>
                Available departments: {departmentOptions.map((option) => option.label).join(", ")}
              </small>
            )}
            {key === "visits_breakdown_by_gender" && genderOptions.length > 0 && (
              <small>
                Available genders: {genderOptions.map((option) => option.label).join(", ")}
              </small>
            )}
          </>
        )}

        {hasConflicts && (
          <small className="filter-conflict-error" role="alert">
            {FILTER_CONFLICT_MESSAGE}
          </small>
        )}
      </div>
    );
  }

  // --------------------------------------------------
  // UI
  // --------------------------------------------------


return (
  <>
    <form className="people-filters company-filters" onSubmit={handleSearch}>
      <div className="company-filter-categories">

        {/* Search Settings */}
        <div className={`company-filter-category ${openCategories["Search Settings"] ? "expanded" : ""}`}>
          <button
            type="button"
            className="company-filter-category-header"
            onClick={() => toggleCategory("Search Settings")}
            aria-expanded={!!openCategories["Search Settings"]}
          >
            <div className="company-filter-category-info">
              <span className="company-filter-category-title">
                Search Settings
              </span>
              {/* <span className="company-filter-category-description">
                Configure your search results
              </span> */}
            </div>

            <div className="company-filter-category-right">
              <span className="company-filter-category-count">2</span>
              <ChevronDown
                size={16}
                className={`company-filter-category-chevron ${
                  openCategories["Search Settings"] ? "rotated" : ""
                }`}
              />
            </div>
          </button>

          {openCategories["Search Settings"] && (
            <div className="company-filter-category-content">
              <div className="people-filter-field">
                <label className="people-filter-label">
                  Results to Search
                </label>

                <div className="company-search-scope-toggle">
                  {(tabOptions.length
                    ? tabOptions
                    : [
                        { id: 1, label: "netNew" },
                        { id: 2, label: "total" },
                      ]
                  ).map((option) => {
                    const normalized = option.label
                      .replace(/[\s_-]/g, "")
                      .toLowerCase();

                    const tabValue =
                      normalized === "netnew"
                        ? "netNew"
                        : "total";

                    return (
                      <button
                        key={option.id}
                        type="button"
                        className={tab === tabValue ? "active" : ""}
                        onClick={() => setTab(tabValue)}
                        aria-pressed={tab === tabValue}
                      >
                        {normalized === "netnew"
                          ? "Net New"
                          : "Total"}
                      </button>
                    );
                  })}
                </div>

                <small>
                  Net New returns companies not previously revealed.
                  Total includes previously revealed companies.
                </small>
              </div>

              <div className="people-filter-field">
                <label
                  className="people-filter-label"
                  htmlFor="company-page"
                >
                  Page
                </label>

                <input
                  id="company-page"
                  className="people-filter-input"
                  type="number"
                  min={1}
                  max={400}
                  value={values.page ?? "1"}
                  onChange={(event) =>
                    updateValue("page", event.target.value)
                  }
                />

                <small>Page number between 1 and 400.</small>
              </div>
            </div>
          )}
        </div>

        {/* Company Filter Categories */}
        {filterCategories.map((category) => {
          const isOpen = !!openCategories[category.title];

          const categoryFilters = filterDefinitions.filter((filter) =>
            category.keys.includes(filter.key)
          );

          return (
            <div
              key={category.title}
              className={`company-filter-category ${
                isOpen ? "expanded" : ""
              }`}
            >
              <button
                type="button"
                className="company-filter-category-header"
                onClick={() => toggleCategory(category.title)}
                aria-expanded={isOpen}
              >
                <div className="company-filter-category-info">
                  <span className="company-filter-category-title">
                    {category.title}
                  </span>

                  <span className="company-filter-category-description">
                    {category.description}
                  </span>
                </div>

                <div className="company-filter-category-right">
                  <span className="company-filter-category-count">
                    {categoryFilters.length}
                  </span>

                  <ChevronDown
                    size={16}
                    className={`company-filter-category-chevron ${
                      isOpen ? "rotated" : ""
                    }`}
                  />
                </div>
              </button>

              {isOpen && (
                <div className="company-filter-category-content">
                  {categoryFilters.map((filter) =>
                    renderFilter(filter)
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Loading */}
      {optionsLoading && (
        <p className="people-filter-help">
          Loading filter options...
        </p>
      )}

      {/* Option errors */}
      {optionsError && (
        <p className="people-filter-error" role="status">
          {optionsError}
        </p>
      )}

      {/* Validation errors */}
      {(validationError || error) && (
        <p className="people-filter-error" role="alert">
          {validationError || error}
        </p>
      )}

      {/* Actions */}
      <div className="people-filter-actions">
        <button
          type="button"
          className="clear-button"
          onClick={clearFilters}
          disabled={loading}
        >
          Clear all
        </button>

        <button
          type="submit"
          className="search-button"
          disabled={loading}
        >
          <Search size={16} />
          {loading ? "Searching..." : "Search"}
        </button>
      </div>
    </form>

    {/* All CompanyFilters styling is contained in this file */}
    <style jsx global>{`
      .company-filters {
        width: 100%;
        max-width: 100%;
        min-width: 0;
        box-sizing: border-box;
        padding: 12px;
        background: #ffffff;
        color: #292929;
        font-family: inherit;
      }

      .company-filters *,
      .company-filters *::before,
      .company-filters *::after {
        box-sizing: border-box;
      }

      .company-filter-categories {
        display: flex;
        flex-direction: column;
        gap: 8px;
        width: 100%;
      }

      /* Category card */
      .company-filter-category {
        width: 100%;
        min-width: 0;
        border: 1px solid #e9e9ed;
        border-radius: 9px;
        background: #ffffff;
        overflow: visible;
      }

      .company-filter-category.expanded {
        border-color: #dedee5;
      }

      /* Category heading */









      /* Category content */
      .company-filter-category-content {
        padding: 3px 11px 12px;
        border-top: 1px solid #eeeeef;
        display: flex;
        flex-direction: column;
        gap: 13px;
      }

      /* Individual filter */
      .company-filters .people-filter-field {
        display: flex;
        flex-direction: column;
        gap: 6px;
        min-width: 0;
        width: 100%;
        margin: 0;
      }

      .company-filters .people-filter-label {
        display: block;
        font-size: 11.5px;
        line-height: 16px;
        font-weight: 600;
        color: #414149;
        margin: 0;
      }

      /* Inputs */
      .company-filters .people-filter-input {
        width: 100%;
        min-width: 0;
        height: 35px;
        padding: 0 10px;
        border: 1px solid #e3e3e8;
        border-radius: 6px;
        background: #ffffff;
        color: #33333b;
        font-size: 11.5px;
        outline: none;
        transition: border-color 0.15s ease,
                    box-shadow 0.15s ease;
      }

      .company-filters .people-filter-input:focus {
        border-color: #7771db;
        box-shadow: 0 0 0 2px rgba(119, 113, 219, 0.1);
      }

      .company-filters .people-filter-input::placeholder {
        color: #a4a4ac;
        font-size: 11px;
      }

      .company-filters select.people-filter-input {
        cursor: pointer;
      }

      .company-filters textarea.people-filter-input {
        height: auto;
        min-height: 85px;
        padding: 9px;
        resize: vertical;
        font-family: monospace;
        line-height: 1.5;
      }

      /* Include / Exclude */



      /* Multi-value chips */
      .company-filters .people-filter-selected-values {
        display: flex;
        flex-wrap: wrap;
        gap: 5px;
        margin-top: 5px;
      }

      .company-filters .people-filter-value-chip {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        max-width: 100%;
        padding: 4px 7px;
        border-radius: 5px;
        background: #f0effb;
        color: #504ba4;
        font-size: 10px;
        overflow-wrap: anywhere;
      }

      .company-filters .people-filter-value-chip button {
        border: none;
        background: transparent;
        color: #7771bb;
        font-size: 14px;
        cursor: pointer;
        padding: 0;
      }

      /* Exact match */
      .company-filters .people-filter-toggle {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 10.5px;
        color: #73737d;
        cursor: pointer;
      }

      .company-filters .people-filter-toggle input {
        width: 13px;
        height: 13px;
        margin: 0;
        accent-color: #625bc7;
      }

      /* Multi-select */
      .company-filters .company-multi-select {
        position: relative;
        width: 100%;
        min-width: 0;
      }

      .company-filters .company-multi-select-trigger {
        display: flex;
        align-items: center;
        justify-content: space-between;
        text-align: left;
        cursor: pointer;
      }

      .company-filters .company-chevron-open {
        transform: rotate(180deg);
      }

      .company-filters .company-multi-select-menu {
        position: absolute;
        z-index: 50;
        top: calc(100% + 5px);
        left: 0;
        width: 100%;
        max-height: 220px;
        overflow-y: auto;
        padding: 5px;
        border: 1px solid #e6e6eb;
        border-radius: 7px;
        background: #ffffff;
        box-shadow: 0 6px 20px rgba(0,0,0,0.10);
      }

      .company-filters .company-multi-select-option {
        width: 100%;
        min-height: 32px;
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 6px 7px;
        border: none;
        border-radius: 5px;
        background: #ffffff;
        color: #45454e;
        text-align: left;
        font-size: 11px;
        cursor: pointer;
      }

      .company-filters .company-multi-select-option:hover {
        background: #f7f7fa;
      }

      .company-filters .company-multi-select-option.selected {
        background: #f1f0fc;
        color: #514bb5;
      }

      .company-filters .company-multi-checkbox {
        width: 14px;
        height: 14px;
        flex-shrink: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        border: 1px solid #d5d5dc;
        border-radius: 3px;
        font-size: 10px;
      }

      .company-filters .company-multi-checkbox.checked {
        background: #625bc7;
        border-color: #625bc7;
        color: #ffffff;
      }

      .company-filters .company-multi-select-footer {
        position: sticky;
        bottom: -5px;
        display: flex;
        justify-content: space-between;
        padding: 8px 5px 4px;
        border-top: 1px solid #eeeeef;
        background: #ffffff;
      }

      .company-filters .company-multi-select-footer button {
        padding: 5px 9px;
        border: none;
        border-radius: 4px;
        background: transparent;
        color: #625bc7;
        font-size: 10.5px;
        font-weight: 600;
        cursor: pointer;
      }

      /* Helper text */
      .company-filters .people-filter-field small,
      .company-filters .people-filter-help {
        color: #92929b;
        font-size: 10px;
        line-height: 15px;
        margin: 0;
      }

      .company-filters .people-filter-error {
        padding: 8px;
        border-radius: 5px;
        background: #fff1f1;
        color: #c03939;
        font-size: 10.5px;
        line-height: 15px;
      }

      /* Bottom actions */
      .company-filters .people-filter-actions {
        position: sticky;
        bottom: 0;
        z-index: 10;
        display: flex;
        align-items: center;
        gap: 8px;
        width: 100%;
        padding: 12px 0 3px;
        margin-top: 12px;
        background: #ffffff;
        border-top: 1px solid #eeeeef;
      }

      .company-filters .people-filter-actions button {
        min-height: 36px;
        border-radius: 6px;
        font-size: 11.5px;
        font-weight: 600;
        cursor: pointer;
      }

      .company-filters .clear-button {
        flex: 1;
        border: 1px solid #e2e2e7;
        background: #ffffff;
        color: #55555f;
      }

      .company-filters .clear-button:hover {
        background: #f7f7f9;
      }

      .company-filters .search-button {
        flex: 1.3;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 7px;
        border: 1px solid #625bc7;
        background: #625bc7;
        color: #ffffff;
      }

      .company-filters .search-button:hover {
        background: #514bb5;
      }

      .company-filters button:disabled {
        opacity: 0.55;
        cursor: not-allowed;
      }

      /* Scrollbars */
      .company-filters .company-multi-select-menu::-webkit-scrollbar {
        width: 5px;
      }

      .company-filters .company-multi-select-menu::-webkit-scrollbar-thumb {
        background: #d8d8df;
        border-radius: 5px;
      }
    `}</style>
  </>
);

}
