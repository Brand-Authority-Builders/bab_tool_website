
"use client";

import { useState } from "react";
import { Search, ChevronDown } from "lucide-react";

export type CompanyFilterMode = "include" | "exclude";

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

const signalOptions = [
  { id: 1, label: "Rapid Growth" },
  { id: 2, label: "Recently Funded" },
  { id: 3, label: "New Executive Hires in GTM" },
  { id: 4, label: "Scaling Product & Engineering" },
  { id: 5, label: "Freshly Funded & Hiring Fast" },
  { id: 6, label: "Active M&A & Org Reshuffle" },
  { id: 7, label: "Leadership Churn / Restructuring" },
  { id: 8, label: "Recently Acquired" },
  { id: 9, label: "Financially Healthy" },
  { id: 10, label: "Cost Optimization Mode" },
];

const newsOptions = [
  { id: 1, label: "Leadership" },
  { id: 2, label: "Acquisition" },
  { id: 3, label: "Expansion" },
  { id: 4, label: "New Offering" },
  { id: 5, label: "Investment" },
  { id: 6, label: "Cost Cutting" },
  { id: 7, label: "Partnership" },
  { id: 8, label: "Recognition" },
  { id: 9, label: "Contract" },
  { id: 10, label: "Corporate Challenges" },
  { id: 11, label: "Relational" },
  { id: 12, label: "Events" },
  { id: 13, label: "Risk / Negative Events" },
];

const companyTypes = [
  "Privately Held",
  "Public Company",
  "Self-Owned",
  "Self-Employed",
  "Partnership",
  "Nonprofit",
  "Educational",
  "Government Agency",
];

const ownershipOptions = ["Private", "Public", "Other"];

const fundingOptions = [
  "Pre Seed Round",
  "Seed Round",
  "Angel Round",
  "Venture Round",
  "Series A",
  "Series B",
  "Series C",
  "Series D",
  "Series E",
  "Series F",
  "Series G",
  "Series H",
  "Series I",
  "Series J",
  "Private Equity Round",
  "Corporate Round",
  "Debt Financing",
  "Convertible Note",
  "Grant",
  "Non Equity Assistance",
  "Equity Crowdfunding",
  "Product Crowdfunding",
  "Initial Coin Offering",
  "Secondary Market",
  "IPO and Post-IPO",
  "Funding Round",
  "Bankruptcy",
];

const seniorityOptions = [
  "owner",
  "founder",
  "clevel",
  "partner",
  "vp",
  "head",
  "director",
  "manager",
  "senior",
  "mid",
  "junior",
  "intern",
  "specialist",
  "other_management",
];

const departmentOptions = [
  "medical",
  "sales",
  "hr",
  "legal",
  "marketing",
  "finance",
  "technical",
  "consulting",
  "operations",
  "product",
  "general_management",
  "administrative",
  "customer_service",
  "project_management",
  "design",
  "research",
  "trades",
  "real_estate",
  "education",
  "other_department",
];

const genderOptions = ["male", "female"];

const reviewDurationOptions = [
  "current",
  "monthly",
  "quarterly",
  "yearly",
];

const reviewDirectionOptions = ["up", "down", "any"];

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
    options: companyTypes,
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
    options: fundingOptions,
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
    options: fundingOptions,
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
    options: ownershipOptions,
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

const initialModes: Record<string, CompanyFilterMode> = {};

filterDefinitions.forEach((definition) => {
  if (definition.type === "include" || definition.type === "exact") {
    initialModes[definition.key] = "include";
  }
});

function splitValues(value: string): string[] {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

// --------------------------------------------------
// Include / Exclude selector
// --------------------------------------------------

function FilterModeSelector({
  value,
  onChange,
}: {
  value: CompanyFilterMode;
  onChange: (value: CompanyFilterMode) => void;
}) {
  return (
    <div className="people-filter-mode">
      <button
        type="button"
        className={value === "include" ? "active" : ""}
        onClick={() => onChange("include")}
        aria-pressed={value === "include"}
      >
        Include
      </button>

      <button
        type="button"
        className={value === "exclude" ? "active" : ""}
        onClick={() => onChange("exclude")}
        aria-pressed={value === "exclude"}
      >
        Exclude
      </button>
    </div>
  );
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
  options: { id: number; label: string }[];
  onChange: (value: number[]) => void;
}) {
  const [open, setOpen] = useState(false);

  const selected = value.map(Number);

  return (
    <div className="company-multi-select">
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
            const isSelected = selected.includes(option.id);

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
                    ? selected.filter((id) => id !== option.id)
                    : [...selected, option.id];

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

  const [modes, setModes] = useState<
    Record<string, CompanyFilterMode>
  >(initialModes);

  const [exactMatches, setExactMatches] = useState<
    Record<string, boolean>
  >({});

  const [tab, setTab] = useState<"netNew" | "total">("netNew");

  const [validationError, setValidationError] = useState("");

  function updateValue(key: string, value: any) {
    setValues((previous) => ({
      ...previous,
      [key]: value,
    }));

    setValidationError("");
  }

  function updateMode(key: string, mode: CompanyFilterMode) {
    setModes((previous) => ({
      ...previous,
      [key]: mode,
    }));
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
        (id: number) => !Number.isInteger(id) || id < 1 || id > 10
      )
    ) {
      setValidationError("Please select valid company signal IDs.");
      return false;
    }

    if (
      Array.isArray(payload.newsIds) &&
      payload.newsIds.some(
        (id: number) => !Number.isInteger(id) || id < 1 || id > 13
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
    setModes({ ...initialModes });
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

    return (
      <div className="people-filter-field" key={key}>
        <label
          className="people-filter-label"
          htmlFor={"company-" + key}
        >
          {label}
        </label>

        {(type === "include" || type === "exact") && (
          <FilterModeSelector
            value={modes[key] || "include"}
            onChange={(mode) => updateMode(key, mode)}
          />
        )}

        {/* Include / Exclude text filters */}

        {type === "include" && (
          <>
            {options ? (
              <CompanyMultiSelect
                label={label}
                value={splitValues(
                  String(
                    modes[key] === "exclude"
                      ? values[key + "__exclude"] ?? ""
                      : value
                  )
                )}
                options={options.map((option, index) => ({
                  id: index + 1,
                  label: option,
                }))}
                onChange={(ids) => {
                  const selected = ids
                    .map((id) => options[id - 1])
                    .filter(Boolean)
                    .join(", ");

                  updateValue(
                    modes[key] === "exclude"
                      ? key + "__exclude"
                      : key,
                    selected
                  );
                }}
              />
            ) : (
              <MultiValueInput
                id={"company-" + key}
                value={
                  modes[key] === "exclude"
                    ? values[key + "__exclude"] || ""
                    : String(value)
                }
                placeholder={placeholder}
                onChange={(nextValue) =>
                  updateValue(
                    modes[key] === "exclude"
                      ? key + "__exclude"
                      : key,
                    nextValue
                  )
                }
              />
            )}
          </>
        )}

        {/* Exact-match filters */}

        {type === "exact" && (
          <>
            <MultiValueInput
              id={"company-" + key}
              value={
                modes[key] === "exclude"
                  ? values[key + "__exclude"] || ""
                  : String(value)
              }
              placeholder={placeholder}
              onChange={(nextValue) =>
                updateValue(
                  modes[key] === "exclude"
                    ? key + "__exclude"
                    : key,
                  nextValue
                )
              }
            />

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

            {options?.map((option) => (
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
          </>
        )}
      </div>
    );
  }

  // --------------------------------------------------
  // UI
  // --------------------------------------------------

  return (
    <form className="people-filters" onSubmit={handleSearch}>
      {/* Search settings */}

      <div className="people-filter-field">
        <label className="people-filter-label">
          Results to Search
        </label>

        <div className="people-filter-mode">
          <button
            type="button"
            className={tab === "netNew" ? "active" : ""}
            onClick={() => setTab("netNew")}
            aria-pressed={tab === "netNew"}
          >
            Net New
          </button>

          <button
            type="button"
            className={tab === "total" ? "active" : ""}
            onClick={() => setTab("total")}
            aria-pressed={tab === "total"}
          >
            Total
          </button>
        </div>

        <small>
          Net New returns companies not previously revealed.
          Total includes previously revealed companies.
        </small>
      </div>

      {/* Pagination */}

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

      {/* All Saleshandy filters */}

      {filterDefinitions.map(renderFilter)}

      {/* Errors */}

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
          <Search size={18} />
          {loading ? "Searching..." : "Search"}
        </button>
      </div>
    </form>
  );
}
