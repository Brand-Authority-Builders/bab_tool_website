
"use client";

import { useEffect, useRef, useState } from "react";
import { Search, ChevronDown } from "lucide-react";
import type { PeopleSearchResponse } from "./PeopleResults";
import {
  FILTER_CONFLICT_MESSAGE,
  getIncludeExcludeDuplicates,
} from "./filterUtils";
import useDismissOnOutsidePointerDown from "./useDismissOnOutsidePointerDown";

// --------------------------------------------------
// TYPES
// --------------------------------------------------

export type PeopleSearchPayload = Record<string, unknown>;
export type PeopleExcludeFilters = Record<string, string[]>;

type FormValues = Record<string, string | boolean>;

const PEOPLE_INCLUDE_EXCLUDE_FIELDS = [
  "location",
  "department",
  "company_hq_location",
  "job_title",
  "management_level",
  "skills",
  "company_industry",
  "company_name",
  "education_degrees",
  "company_domain",
];

interface Option {
  label: string;
  value: string;
}

interface ApiOption {
  id: number;
  label?: string;
  name?: string;
  value?: string;
}

interface PeopleFiltersProps {
  onResults: (data: PeopleSearchResponse) => void;
  onSearchPayload: (payload: PeopleSearchPayload) => void;
  onExcludeFilters: (filters: PeopleExcludeFilters) => void;
}

interface FieldProps {
  label: string;
  name: string;
  value: string | boolean;
  onChange: (name: string, value: string | boolean) => void;
  placeholder?: string;
  options?: Option[];
  type?: "text" | "select" | "number";
  help?: string;
  paired?: boolean;
  excludeValue?: string | boolean;
  conflictError?: boolean;
}

// --------------------------------------------------
// API CONFIGURATION
// --------------------------------------------------

const BACKEND_URL = (
  process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:5001"
).replace(/\/+$/, "");

const FILTERS_API_URL = `${BACKEND_URL}/api/filters`;

const FILTER_OPTION_ENDPOINTS = {
  industries: "/industries",
  departments: "/people/departments",
  seniorities: "/people/management-levels",
} as const;

async function fetchFilterOptions(
  endpoint: string
): Promise<ApiOption[]> {
  const response = await fetch(`${FILTERS_API_URL}${endpoint}`, {
    method: "GET",
    credentials: "include",
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(
      `Request failed for ${endpoint}: ${response.status}`
    );
  }

  const result = await response.json();

  if (result?.success === false) {
    throw new Error(
      result.message || `Could not load ${endpoint}`
    );
  }

  const data = Array.isArray(result)
    ? result
    : Array.isArray(result?.data)
      ? result.data
      : Array.isArray(result?.data?.data)
        ? result.data.data
        : [];

  return data;
}

function normalizeOptions(options: ApiOption[]): Option[] {
  const normalized = options
    .map((item) => {
      const label = String(
        item.label ?? item.name ?? item.value ?? ""
      ).trim();

      if (!label) return null;

      return {
        label,
        value: label,
      };
    })
    .filter((item): item is Option => item !== null);

  // Avoid duplicate React keys and duplicate selectable values.
  return Array.from(
    new Map(
      normalized.map((option) => [option.value, option])
    ).values()
  );
}

// --------------------------------------------------
// INITIAL VALUES
// --------------------------------------------------

const initialValues: FormValues = {
  full_name: "",
  linkedin_url: "",
  certifications: "",
  social_link: "",
  keywords: "",

  location: "",
  department: "",
  company_hq_location: "",
  job_title: "",
  management_level: "",
  skills: "",
  company_industry: "",
  company_name: "",
  education_degrees: "",
  company_domain: "",

  jobs_changed_within_min: "",
  jobs_changed_within_max: "",

  company_annual_revenue_min: "",
  company_annual_revenue_max: "",

  company_funding_amount_min: "",
  company_funding_amount_max: "",

  company_funding_date_min: "",
  company_funding_date_max: "",

  company_founded_year_min: "",
  company_founded_year_max: "",

  current_company_experience_min: "",
  current_company_experience_max: "",

  current_role_tenure_min: "",
  current_role_tenure_max: "",

  total_experience_min: "",
  total_experience_max: "",

  projected_base_salary_min: "",
  projected_base_salary_max: "",

  company_size_min: "",
  company_size_max: "",

  linkedin_connection_count_min: "",
  linkedin_connection_count_max: "",

  linkedin_followers_count_min: "",
  linkedin_followers_count_max: "",

  decision_maker: "",
  company_bootstraped: "",
  is_b2b: "",

  full_name_exact_match: false,
  location_exact_match: false,
  company_hq_location_exact_match: false,
  job_title_exact_match: false,
  job_title_search_past: false,
  job_title_search_active: false,
  company_name_exact_match: false,
  company_name_search_past: false,
  company_name_search_active: false,
  company_domain_search_active: false,

  page: "1",
  tab: "total",
  limitPerCompany: "5",
};

const PAGE_SIZE = 25;

const tabOptions: Option[] = [
  { label: "All results", value: "total" },
  { label: "Net new results", value: "netNew" },
];

const booleanOptions: Option[] = [
  { label: "Any", value: "" },
  { label: "Yes", value: "true" },
  { label: "No", value: "false" },
];

// --------------------------------------------------
// PAYLOAD HELPERS
// --------------------------------------------------

function splitValues(value: string): string[] {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function addArray(
  payload: Record<string, unknown>,
  key: string,
  value: string
) {
  const values = splitValues(value);

  if (values.length) {
    payload[key] = values;
  }
}

function addIncludeExclude(
  payload: Record<string, unknown>,
  field: string,
  includeValue: string,
  excludeValue: string,
  extraOptions: Record<string, unknown> = {}
) {
  const includes = splitValues(includeValue);
  const excludes = splitValues(excludeValue);

  if (!includes.length && !excludes.length) return;

  payload[field] = {
    ...(includes.length ? { includes } : {}),
    ...(excludes.length ? { excludes } : {}),
    ...extraOptions,
  };
}

function addRange(
  payload: Record<string, unknown>,
  field: string,
  values: FormValues
) {
  const min = String(values[`${field}_min`] ?? "").trim();
  const max = String(values[`${field}_max`] ?? "").trim();

  if (!min && !max) return;

  payload[field] = {
    ...(min ? { min } : {}),
    ...(max ? { max } : {}),
  };
}

// --------------------------------------------------
// BUILD PEOPLE SEARCH PAYLOAD
// --------------------------------------------------

// function buildPayload(
//   values: FormValues
// ): PeopleSearchPayload {
//   const payload: Record<string, unknown> = {
//     page: Math.min(
//       400,
//       Math.max(1, Number(values.page) || 1)
//     ),
//     tab: values.tab || "total",
//     limitPerCompany: Math.min(
//       10000,
//       Math.max(1, Number(values.limitPerCompany) || 5)
//     ),
//   };

//   // Full name

//   const fullNames = splitValues(
//     String(values.full_name ?? "")
//   );

//   if (fullNames.length) {
//     payload.full_name = {
//       includes: fullNames,
//       exactMatch: values.full_name_exact_match ? 1 : 0,
//     };
//   }

//   // Boolean filters

//   const booleanFields = [
//     "decision_maker",
//     "company_bootstraped",
//     "is_b2b",
//   ];

//   booleanFields.forEach((field) => {
//     const value = String(values[field] ?? "");

//     if (value === "true") {
//       payload[field] = true;
//     } else if (value === "false") {
//       payload[field] = false;
//     }
//   });

//   // LinkedIn URL

//   addArray(
//     payload,
//     "linkedin_url",
//     String(values.linkedin_url ?? "")
//   );

//   // Include / exclude filters

//   addIncludeExclude(
//     payload,
//     "location",
//     String(values.location ?? ""),
//     String(values.location__exclude ?? ""),
//     {
//       exactMatch: values.location_exact_match ? 1 : 0,
//     }
//   );

//   addIncludeExclude(
//     payload,
//     "department",
//     String(values.department ?? ""),
//     String(values.department__exclude ?? "")
//   );

//   addIncludeExclude(
//     payload,
//     "company_hq_location",
//     String(values.company_hq_location ?? ""),
//     String(values.company_hq_location__exclude ?? ""),
//     {
//       exactMatch: values.company_hq_location_exact_match
//         ? 1
//         : 0,
//     }
//   );

//   addIncludeExclude(
//     payload,
//     "job_title",
//     String(values.job_title ?? ""),
//     String(values.job_title__exclude ?? ""),
//     {
//       exactMatch: values.job_title_exact_match ? 1 : 0,
//       shouldSearchPast: values.job_title_search_past ? 1 : 0,
//       shouldSearchActiveExperiences:
//         values.job_title_search_active ? 1 : 0,
//     }
//   );

//   addIncludeExclude(
//     payload,
//     "management_level",
//     String(values.management_level ?? ""),
//     String(values.management_level__exclude ?? "")
//   );

//   addIncludeExclude(
//     payload,
//     "skills",
//     String(values.skills ?? ""),
//     String(values.skills__exclude ?? ""),
//     {
//       exactMatch: 0,
//     }
//   );

//   addIncludeExclude(
//     payload,
//     "company_industry",
//     String(values.company_industry ?? ""),
//     String(values.company_industry__exclude ?? "")
//   );

//   addIncludeExclude(
//     payload,
//     "company_name",
//     String(values.company_name ?? ""),
//     String(values.company_name__exclude ?? ""),
//     {
//       exactMatch: values.company_name_exact_match ? 1 : 0,
//       shouldSearchPast: values.company_name_search_past
//         ? 1
//         : 0,
//       shouldSearchActiveExperiences:
//         values.company_name_search_active ? 1 : 0,
//     }
//   );

//   addIncludeExclude(
//     payload,
//     "education_degrees",
//     String(values.education_degrees ?? ""),
//     String(values.education_degrees__exclude ?? "")
//   );

//   addIncludeExclude(
//     payload,
//     "company_domain",
//     String(values.company_domain ?? ""),
//     String(values.company_domain__exclude ?? ""),
//     {
//       shouldSearchActiveExperiences:
//         values.company_domain_search_active ? 1 : 0,
//     }
//   );

//   // Include-only object filters

//   const includeOnlyFields = [
//     "certifications",
//     "social_link",
//     "keywords",
//   ];

//   includeOnlyFields.forEach((field) => {
//     const selected = splitValues(
//       String(values[field] ?? "")
//     );

//     if (selected.length) {
//       payload[field] = {
//         includes: selected,
//       };
//     }
//   });

//   // Range filters

//   const rangeFields = [
//     "jobs_changed_within",
//     "company_annual_revenue",
//     "company_funding_amount",
//     "company_funding_date",
//     "company_founded_year",
//     "current_company_experience",
//     "current_role_tenure",
//     "total_experience",
//     "projected_base_salary",
//     "company_size",
//     "linkedin_connection_count",
//     "linkedin_followers_count",
//   ];

//   rangeFields.forEach((field) => {
//     addRange(payload, field, values);
//   });

//   return payload;
// }



function buildPayload(values: FormValues): PeopleSearchPayload {
  const fullName = String(values.full_name ?? "").trim();

  return {
    page: Math.max(1, Number(values.page) || 1),
    page_size: PAGE_SIZE,
    name: fullName,
  };
}


// --------------------------------------------------
// FIELD COMPONENT
// --------------------------------------------------

function FieldValueControl({
  name,
  value,
  onChange,
  placeholder,
  options,
  type,
  variant,
}: {
  name: string;
  value: string | boolean;
  onChange: (name: string, value: string | boolean) => void;
  placeholder: string;
  options?: Option[];
  type: "text" | "select" | "number";
  variant: "include" | "exclude";
}) {
  const [inputValue, setInputValue] = useState("");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useDismissOnOutsidePointerDown(dropdownRef, dropdownOpen, () =>
    setDropdownOpen(false)
  );

  const selectedValues = String(value)
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  function updateMultiValues(nextValues: string[]) {
    onChange(name, [...new Set(nextValues)].join(", "));
  }

  function addValue(rawValue: string) {
    const newValues = rawValue
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);

    if (!newValues.length) return;

    updateMultiValues([...selectedValues, ...newValues]);
    setInputValue("");
  }

  function toggleOption(optionValue: string) {
    if (selectedValues.includes(optionValue)) {
      updateMultiValues(
        selectedValues.filter((item) => item !== optionValue)
      );
    } else {
      updateMultiValues([...selectedValues, optionValue]);
    }
  }

  function removeValue(valueToRemove: string) {
    updateMultiValues(
      selectedValues.filter((item) => item !== valueToRemove)
    );
  }

  return (
    <div className={`filter-control-pair ${variant === "exclude" ? "exclude-filter-control" : "include-filter-control"}`}>
      {type === "select" && options ? (
        <select
          id={`people-${name}-${variant}`}
          className="people-filter-input"
          value={String(value)}
          onChange={(event) =>
            onChange(name, event.target.value)
          }
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      ) : (
        <>
          <div className="people-filter-input-wrapper">
            <input
              id={`people-${name}-${variant}`}
              className="people-filter-input"
              type={type === "number" ? "number" : "text"}
              placeholder={placeholder}
              value={inputValue}
              onChange={(event) =>
                setInputValue(event.target.value)
              }
              onKeyDown={(event) => {
                if (
                  event.key === "Enter" ||
                  event.key === ","
                ) {
                  event.preventDefault();
                  addValue(inputValue);
                }
              }}
              onBlur={() => {
                if (inputValue.trim()) {
                  addValue(inputValue);
                }
              }}
            />
          </div>

          {selectedValues.length > 0 && (
            <div className="people-filter-selected-values">
              {selectedValues.map((selectedValue) => {
                const optionLabel = options?.find(
                  (option) => option.value === selectedValue
                )?.label;

                return (
                  <span
                    key={selectedValue}
                    className="people-filter-value-chip"
                  >
                    {optionLabel || selectedValue}

                    <button
                      type="button"
                      aria-label={`Remove ${selectedValue}`}
                      onClick={() => removeValue(selectedValue)}
                    >
                      ×
                    </button>
                  </span>
                );
              })}
            </div>
          )}

          {options && options.length > 0 && (
            <div className="people-filter-options" ref={dropdownRef}>
              <button
                type="button"
                className="people-filter-options-trigger"
                onClick={() =>
                  setDropdownOpen((previous) => !previous)
                }
              >
                <span>
                  {dropdownOpen ? "Hide options" : "Choose from options"}
                </span>
                <ChevronDown
                  size={14}
                  className={dropdownOpen ? "rotated" : ""}
                />
              </button>

              {dropdownOpen && (
                <div className="people-filter-options-list">
                  {options.map((option) => (
                    <label
                      key={option.value}
                      className="people-filter-option"
                    >
                      <input
                        type="checkbox"
                        checked={selectedValues.includes(option.value)}
                        onChange={() => toggleOption(option.value)}
                      />
                      <span>{option.label}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function Field({
  label,
  name,
  value,
  onChange,
  placeholder = "Enter value",
  options,
  type = "text",
  help,
  paired = false,
  excludeValue = "",
  conflictError = false,
}: FieldProps) {
  return (
    <div className="people-filter-field">
      <label className="people-filter-label" htmlFor={`people-${name}-include`}>
        {label}
      </label>

      <FieldValueControl
        name={name}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        options={options}
        type={type}
        variant="include"
      />

      {paired && (
        <FieldValueControl
          name={`${name}__exclude`}
          value={excludeValue}
          onChange={onChange}
          placeholder={`Exclude ${label.toLowerCase()}...`}
          options={options}
          type={type}
          variant="exclude"
        />
      )}

      {conflictError && (
        <small className="filter-conflict-error" role="alert">
          {FILTER_CONFLICT_MESSAGE}
        </small>
      )}

      {help && <small>{help}</small>}
    </div>
  );
}

// --------------------------------------------------
// RANGE FILTER COMPONENT
// --------------------------------------------------

function RangeField({
  label,
  name,
  values,
  onChange,
  type = "number",
  placeholderMin = "Minimum",
  placeholderMax = "Maximum",
}: {
  label: string;
  name: string;
  values: FormValues;
  onChange: (name: string, value: string | boolean) => void;
  type?: "number" | "date";
  placeholderMin?: string;
  placeholderMax?: string;
}) {
  return (
    <div className="people-filter-field">
      <label className="people-filter-label">
        {label}
      </label>

      <div className="people-filter-range">
        <input
          className="people-filter-input"
          type={type}
          placeholder={placeholderMin}
          value={String(values[`${name}_min`] ?? "")}
          onChange={(event) =>
            onChange(`${name}_min`, event.target.value)
          }
        />

        <input
          className="people-filter-input"
          type={type}
          placeholder={placeholderMax}
          value={String(values[`${name}_max`] ?? "")}
          onChange={(event) =>
            onChange(`${name}_max`, event.target.value)
          }
        />
      </div>
    </div>
  );
}

// --------------------------------------------------
// TOGGLE COMPONENT
// --------------------------------------------------

function Toggle({
  label,
  name,
  checked,
  onChange,
}: {
  label: string;
  name: string;
  checked: boolean;
  onChange: (name: string, value: boolean) => void;
}) {
  return (
    <label className="people-filter-toggle">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) =>
          onChange(name, event.target.checked)
        }
      />

      <span>{label}</span>
    </label>
  );
}

// --------------------------------------------------
// SELECT COMPONENT
// --------------------------------------------------

function SelectField({
  label,
  name,
  value,
  options,
  onChange,
}: {
  label: string;
  name: string;
  value: string;
  options: Option[];
  onChange: (name: string, value: string | boolean) => void;
}) {
  return (
    <div className="people-filter-field">
      <label
        className="people-filter-label"
        htmlFor={`people-${name}`}
      >
        {label}
      </label>

      <select
        id={`people-${name}`}
        className="people-filter-input"
        value={value}
        onChange={(event) =>
          onChange(name, event.target.value)
        }
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

// --------------------------------------------------
// CATEGORY COMPONENT
// --------------------------------------------------

function FilterCategory({
  title,
  count,
  open,
  onToggle,
  children,
}: {
  title: string;
  count: number;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <section
      className={`company-filter-category ${
        open ? "expanded" : ""
      }`}
    >
      <button
        type="button"
        className="company-filter-category-header"
        onClick={onToggle}
        aria-expanded={open}
      >
        <div className="company-filter-category-info">
          <span className="company-filter-category-title">
            {title}
          </span>
        </div>

        <div className="company-filter-category-right">
          <span className="company-filter-category-count">
            {count}
          </span>

          <ChevronDown
            size={18}
            className={`company-filter-category-chevron ${
              open ? "rotated" : ""
            }`}
          />
        </div>
      </button>

      {open && (
        <div className="company-filter-category-content">
          {children}
        </div>
      )}
    </section>
  );
}

// --------------------------------------------------
// MAIN PEOPLE FILTERS COMPONENT
// --------------------------------------------------

export default function PeopleFilters({
  onResults,
  onSearchPayload,
  onExcludeFilters,
}: PeopleFiltersProps) {
  const [values, setValues] = useState<FormValues>(initialValues);
  const [conflictErrors, setConflictErrors] = useState<Record<string, boolean>>({});

  const [filterOptions, setFilterOptions] = useState({
    industries: [] as Option[],
    departments: [] as Option[],
    seniorities: [] as Option[],
  });

  const [optionsLoading, setOptionsLoading] = useState(true);
  const [optionsError, setOptionsError] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [searchSummary, setSearchSummary] = useState("");

  const [openCategories, setOpenCategories] = useState<
    Record<string, boolean>
  >({
    "Profile Information": true,
  });

  // --------------------------------------------------
  // LOAD DYNAMIC FILTER OPTIONS
  // --------------------------------------------------

  useEffect(() => {
    let cancelled = false;

    async function loadFilterOptions() {
      setOptionsLoading(true);
      setOptionsError("");

      const [
        industriesResult,
        departmentsResult,
        senioritiesResult,
      ] = await Promise.allSettled([
        fetchFilterOptions(FILTER_OPTION_ENDPOINTS.industries),
        fetchFilterOptions(FILTER_OPTION_ENDPOINTS.departments),
        fetchFilterOptions(FILTER_OPTION_ENDPOINTS.seniorities),
      ]);

      if (cancelled) return;

      const industries =
        industriesResult.status === "fulfilled"
          ? normalizeOptions(industriesResult.value)
          : [];

      const departments =
        departmentsResult.status === "fulfilled"
          ? normalizeOptions(departmentsResult.value)
          : [];

      const seniorities =
        senioritiesResult.status === "fulfilled"
          ? normalizeOptions(senioritiesResult.value)
          : [];

      setFilterOptions({
        industries,
        departments,
        seniorities,
      });

      const failedEndpoints = [
        industriesResult.status === "rejected"
          ? "industries"
          : null,
        departmentsResult.status === "rejected"
          ? "job-functions"
          : null,
        senioritiesResult.status === "rejected"
          ? "seniorities"
          : null,
      ].filter(Boolean);

      if (failedEndpoints.length > 0) {
        setOptionsError(
          `Some filter options could not be loaded: ${failedEndpoints.join(", ")}.`
        );
      }

      setOptionsLoading(false);
    }

    loadFilterOptions();

    return () => {
      cancelled = true;
    };
  }, []);

  // --------------------------------------------------
  // STATE HELPERS
  // --------------------------------------------------

  function updateValue(
    name: string,
    value: string | boolean
  ) {
    const field = name.endsWith("__exclude")
      ? name.slice(0, -"__exclude".length)
      : name;
    const pairedField = PEOPLE_INCLUDE_EXCLUDE_FIELDS.includes(field);
    const nextValues = { ...values, [name]: value };

    if (pairedField) {
      const hasDuplicate = getIncludeExcludeDuplicates(
        nextValues[field],
        nextValues[`${field}__exclude`]
      ).length > 0;

      if (hasDuplicate) {
        nextValues[field] = "";
        nextValues[`${field}__exclude`] = "";
      }

      setConflictErrors((previous) => ({
        ...previous,
        [field]: hasDuplicate,
      }));
    }

    setValues(nextValues);
    setError("");
  }

  function toggleCategory(category: string) {
    setOpenCategories((previous) => ({
      ...previous,
      [category]: !previous[category],
    }));
  }

  function getExcludeFilters(): PeopleExcludeFilters {
    const excluded: PeopleExcludeFilters = {};

    PEOPLE_INCLUDE_EXCLUDE_FIELDS.forEach((field) => {
      const selected = splitValues(
        String(values[`${field}__exclude`] ?? "")
      );

      if (selected.length) {
        excluded[field] = selected;
      }
    });

    return excluded;
  }

  const pairedFieldProps = (name: string) => ({
    paired: true,
    excludeValue: values[`${name}__exclude`] ?? "",
    conflictError: Boolean(conflictErrors[name]),
  });

  // --------------------------------------------------
  // SEARCH
  // --------------------------------------------------

  async function handleSearch(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setError("");
    setSearchSummary("");

    const conflictingFields = PEOPLE_INCLUDE_EXCLUDE_FIELDS.filter((field) =>
      getIncludeExcludeDuplicates(
        values[field],
        values[`${field}__exclude`]
      ).length > 0
    );

    if (conflictingFields.length > 0) {
      const clearedValues = { ...values };
      conflictingFields.forEach((field) => {
        clearedValues[field] = "";
        clearedValues[`${field}__exclude`] = "";
      });
      setValues(clearedValues);
      setConflictErrors((previous) => ({
        ...previous,
        ...Object.fromEntries(conflictingFields.map((field) => [field, true])),
      }));
      setError("Duplicate Include/Exclude values were found. Both fields were cleared; enter distinct values to search.");
      return;
    }

    // const payload = buildPayload(values);
    // const excludeFilters = getExcludeFilters();

    // onSearchPayload(payload);
    // onExcludeFilters(excludeFilters);

    // console.log(
    //   "Saleshandy People Search - request payload:",
    //   JSON.stringify(payload, null, 2)
    // );

    // console.log("People exclusion filters:", excludeFilters);

    // setLoading(true);

    // try {
    //   const response = await fetch(
    //     `${BACKEND_URL}/api/people/search`,
    //     {
    //       method: "POST",
    //       headers: {
    //         "Content-Type": "application/json",
    //       },
    //       credentials: "include",
    //       body: JSON.stringify(payload),
    //     }
    //   );

    //   const result = await response.json();

    //   console.log(
    //     "Saleshandy People Search API response:",
    //     result
    //   );

    //   if (!response.ok || result?.success === false) {
    //     throw new Error(
    //       result?.message ||
    //         result?.error ||
    //         "People search failed."
    //     );
    //   }

    //   const saleshandyData = result?.data ?? result;
    //   const saleshandyPayload = saleshandyData?.payload;

    //   if (
    //     !saleshandyPayload ||
    //     !Array.isArray(saleshandyPayload.people)
    //   ) {
    //     console.error(
    //       "Unexpected Saleshandy response structure:",
    //       result
    //     );

    //     throw new Error(
    //       "The API response did not contain valid Saleshandy people results."
    //     );
    //   }

    //   onResults(saleshandyData as PeopleSearchResponse);

    //   const totalResults = saleshandyPayload.total_results;
    //   const peopleCount = saleshandyPayload.people.length;

    //   setSearchSummary(
    //     typeof totalResults === "number"
    //       ? `Search completed. ${totalResults.toLocaleString()} profiles found.`
    //       : `Search completed. ${peopleCount} profiles returned.`
    //   );
    // } catch (err) {
    //   const message =
    //     err instanceof Error
    //       ? err.message
    //       : "Something went wrong.";

    //   setError(message);

    //   console.error("People search error:", err);
    // } finally {
    //   setLoading(false);
    // }


const payload = buildPayload(values);
const excludeFilters: PeopleExcludeFilters = {};

if (!payload.name || !String(payload.name).trim()) {
  setError("Please enter a person's name.");
  return;
}

onSearchPayload(payload);
onExcludeFilters(excludeFilters);

console.log(
  "ContactOut People Search - request payload:",
  JSON.stringify(payload, null, 2)
);

setLoading(true);

try {
  const response = await fetch(
    `${BACKEND_URL}/api/people/search`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify(payload),
    }
  );

  const result = await response.json();

  console.log("ContactOut People Search API response:", result);

  if (!response.ok || result?.success === false) {
    throw new Error(
      result?.message ||
        result?.error ||
        "ContactOut people search failed."
    );
  }

  const contactOutData = result?.data ?? result;

  onResults(contactOutData as PeopleSearchResponse);

  const people =
    contactOutData?.payload?.people ??
    contactOutData?.people ??
    contactOutData?.data?.people ??
    [];

  const totalResults =
    contactOutData?.payload?.total_results ??
    contactOutData?.total_results;

  setSearchSummary(
    typeof totalResults === "number"
      ? `Search completed. ${totalResults.toLocaleString()} profiles found.`
      : `Search completed. ${people.length} profiles returned.`
  );
} catch (err) {
  const message =
    err instanceof Error
      ? err.message
      : "Something went wrong.";

  setError(message);
  console.error("ContactOut People Search error:", err);
} finally {
  setLoading(false);
}

  }

  // --------------------------------------------------
  // CLEAR FILTERS
  // --------------------------------------------------

  function clearFilters() {
    setValues({ ...initialValues });
    setConflictErrors({});
    setError("");
    setSearchSummary("");

    onSearchPayload({});
    onExcludeFilters({});

    onResults({
      profiles: [],
      metadata: {
        page: 1,
        page_size: PAGE_SIZE,
        total_results: 0,
      },
    });
  }

  // --------------------------------------------------
  // CATEGORY COUNTS
  // --------------------------------------------------

  const categoryCounts = {
    "Profile Information": 7,
    "Professional Details": 7,
    "Company Information": 9,
    "Experience & Compensation": 8,
    "LinkedIn & Network": 2,
    "Search Settings": 3,
  };

  // --------------------------------------------------
  // RENDER
  // --------------------------------------------------

  return (
    <form
      className="people-filters company-filters"
      onSubmit={handleSearch}
    >
      <div className="company-filter-categories">

        {/* PROFILE INFORMATION */}

        <FilterCategory
          title="Profile Information"
          count={categoryCounts["Profile Information"]}
          open={!!openCategories["Profile Information"]}
          onToggle={() => toggleCategory("Profile Information")}
        >
          <Field
            label="Full name"
            name="full_name"
            value={values.full_name}
            onChange={updateValue}
            placeholder="e.g. Jane Doe"
          />

          <Toggle
            label="Exact full name match"
            name="full_name_exact_match"
            checked={Boolean(values.full_name_exact_match)}
            onChange={updateValue}
          />

          <Field
            label="LinkedIn URL"
            name="linkedin_url"
            value={values.linkedin_url}
            onChange={updateValue}
            placeholder="https://linkedin.com/in/example"
          />

          <Field
            label="Location"
            name="location"
            value={values.location}
            onChange={updateValue}
            placeholder="e.g. California, United States"
            help="Separate multiple locations with commas."
            {...pairedFieldProps("location")}
          />

          <Toggle
            label="Exact location match"
            name="location_exact_match"
            checked={Boolean(values.location_exact_match)}
            onChange={updateValue}
          />

          <Field
            label="Certifications"
            name="certifications"
            value={values.certifications}
            onChange={updateValue}
            placeholder="e.g. PMP, AWS Solutions Architect"
          />

          <Field
            label="Social links"
            name="social_link"
            value={values.social_link}
            onChange={updateValue}
            placeholder="e.g. https://github.com/example"
          />

          <Field
            label="Keywords"
            name="keywords"
            value={values.keywords}
            onChange={updateValue}
            placeholder="e.g. artificial intelligence, growth marketing"
          />
        </FilterCategory>

        {/* PROFESSIONAL DETAILS */}

        <FilterCategory
          title="Professional Details"
          count={categoryCounts["Professional Details"]}
          open={!!openCategories["Professional Details"]}
          onToggle={() => toggleCategory("Professional Details")}
        >
          <Field
            label="Job title"
            name="job_title"
            value={values.job_title}
            onChange={updateValue}
            placeholder="e.g. VP of Sales, Head of Marketing"
            {...pairedFieldProps("job_title")}
          />

          <Toggle
            label="Exact job title match"
            name="job_title_exact_match"
            checked={Boolean(values.job_title_exact_match)}
            onChange={updateValue}
          />

          <Toggle
            label="Search past job titles"
            name="job_title_search_past"
            checked={Boolean(values.job_title_search_past)}
            onChange={updateValue}
          />

          <Toggle
            label="Search all active experiences"
            name="job_title_search_active"
            checked={Boolean(values.job_title_search_active)}
            onChange={updateValue}
          />

          <Field
            label="Department"
            name="department"
            value={values.department}
            onChange={updateValue}
            placeholder="Select departments"
            options={filterOptions.departments}
            {...pairedFieldProps("department")}
          />

          <Field
            label="Management level"
            name="management_level"
            value={values.management_level}
            onChange={updateValue}
            placeholder="Select management levels"
            options={filterOptions.seniorities}
            {...pairedFieldProps("management_level")}
          />

          <Field
            label="Skills"
            name="skills"
            value={values.skills}
            onChange={updateValue}
            placeholder="e.g. Python, React, Machine Learning"
            {...pairedFieldProps("skills")}
          />

          <Field
            label="Education degrees"
            name="education_degrees"
            value={values.education_degrees}
            onChange={updateValue}
            placeholder="e.g. MBA, BTech, Master"
            {...pairedFieldProps("education_degrees")}
          />
        </FilterCategory>

        {/* COMPANY INFORMATION */}

        <FilterCategory
          title="Company Information"
          count={categoryCounts["Company Information"]}
          open={!!openCategories["Company Information"]}
          onToggle={() => toggleCategory("Company Information")}
        >
          <Field
            label="Company name"
            name="company_name"
            value={values.company_name}
            onChange={updateValue}
            placeholder="e.g. HubSpot, Salesforce"
            {...pairedFieldProps("company_name")}
          />

          <Toggle
            label="Exact company name match"
            name="company_name_exact_match"
            checked={Boolean(values.company_name_exact_match)}
            onChange={updateValue}
          />

          <Toggle
            label="Search past companies"
            name="company_name_search_past"
            checked={Boolean(values.company_name_search_past)}
            onChange={updateValue}
          />

          <Toggle
            label="Search all active experiences"
            name="company_name_search_active"
            checked={Boolean(values.company_name_search_active)}
            onChange={updateValue}
          />

          <Field
            label="Company domain"
            name="company_domain"
            value={values.company_domain}
            onChange={updateValue}
            placeholder="e.g. hubspot.com, salesforce.com"
            {...pairedFieldProps("company_domain")}
          />

          <Toggle
            label="Search all active company experiences"
            name="company_domain_search_active"
            checked={Boolean(values.company_domain_search_active)}
            onChange={updateValue}
          />

          <Field
            label="Company industry"
            name="company_industry"
            value={values.company_industry}
            onChange={updateValue}
            placeholder="Select industries"
            options={filterOptions.industries}
            {...pairedFieldProps("company_industry")}
          />

          <Field
            label="Company HQ location"
            name="company_hq_location"
            value={values.company_hq_location}
            onChange={updateValue}
            placeholder="e.g. United States, United Kingdom"
            {...pairedFieldProps("company_hq_location")}
          />

          <Toggle
            label="Exact company HQ location match"
            name="company_hq_location_exact_match"
            checked={Boolean(values.company_hq_location_exact_match)}
            onChange={updateValue}
          />

          <SelectField
            label="Decision maker"
            name="decision_maker"
            value={String(values.decision_maker)}
            options={booleanOptions}
            onChange={updateValue}
          />

          <SelectField
            label="Company bootstrapped"
            name="company_bootstraped"
            value={String(values.company_bootstraped)}
            options={booleanOptions}
            onChange={updateValue}
          />

          <SelectField
            label="Is B2B"
            name="is_b2b"
            value={String(values.is_b2b)}
            options={booleanOptions}
            onChange={updateValue}
          />
        </FilterCategory>

        {/* EXPERIENCE & COMPENSATION */}

        <FilterCategory
          title="Experience & Compensation"
          count={categoryCounts["Experience & Compensation"]}
          open={!!openCategories["Experience & Compensation"]}
          onToggle={() =>
            toggleCategory("Experience & Compensation")
          }
        >
          <RangeField
            label="Jobs changed within"
            name="jobs_changed_within"
            values={values}
            onChange={updateValue}
            placeholderMin="Minimum"
            placeholderMax="Maximum"
          />

          <RangeField
            label="Current company experience (years)"
            name="current_company_experience"
            values={values}
            onChange={updateValue}
            placeholderMin="Minimum years"
            placeholderMax="Maximum years"
          />

          <RangeField
            label="Current role tenure (years)"
            name="current_role_tenure"
            values={values}
            onChange={updateValue}
            placeholderMin="Minimum years"
            placeholderMax="Maximum years"
          />

          <RangeField
            label="Total experience (years)"
            name="total_experience"
            values={values}
            onChange={updateValue}
            placeholderMin="Minimum years"
            placeholderMax="Maximum years"
          />

          <RangeField
            label="Projected base salary (USD)"
            name="projected_base_salary"
            values={values}
            onChange={updateValue}
            placeholderMin="Minimum salary"
            placeholderMax="Maximum salary"
          />

          <RangeField
            label="Company annual revenue (USD)"
            name="company_annual_revenue"
            values={values}
            onChange={updateValue}
            placeholderMin="Minimum revenue"
            placeholderMax="Maximum revenue"
          />

          <RangeField
            label="Company funding amount (USD)"
            name="company_funding_amount"
            values={values}
            onChange={updateValue}
            placeholderMin="Minimum funding"
            placeholderMax="Maximum funding"
          />

          <RangeField
            label="Company funding date"
            name="company_funding_date"
            values={values}
            onChange={updateValue}
            type="date"
          />

          <RangeField
            label="Company founded year"
            name="company_founded_year"
            values={values}
            onChange={updateValue}
            placeholderMin="From year"
            placeholderMax="To year"
          />

          <RangeField
            label="Company size (employees)"
            name="company_size"
            values={values}
            onChange={updateValue}
            placeholderMin="Minimum employees"
            placeholderMax="Maximum employees"
          />
        </FilterCategory>

        {/* LINKEDIN & NETWORK */}

        <FilterCategory
          title="LinkedIn & Network"
          count={categoryCounts["LinkedIn & Network"]}
          open={!!openCategories["LinkedIn & Network"]}
          onToggle={() => toggleCategory("LinkedIn & Network")}
        >
          <RangeField
            label="LinkedIn connection count"
            name="linkedin_connection_count"
            values={values}
            onChange={updateValue}
            placeholderMin="Minimum connections"
            placeholderMax="Maximum connections"
          />

          <RangeField
            label="LinkedIn followers count"
            name="linkedin_followers_count"
            values={values}
            onChange={updateValue}
            placeholderMin="Minimum followers"
            placeholderMax="Maximum followers"
          />
        </FilterCategory>

        {/* SEARCH SETTINGS */}

        <FilterCategory
          title="Search Settings"
          count={categoryCounts["Search Settings"]}
          open={!!openCategories["Search Settings"]}
          onToggle={() => toggleCategory("Search Settings")}
        >
          <SelectField
            label="Results tab"
            name="tab"
            value={String(values.tab)}
            options={tabOptions}
            onChange={updateValue}
          />

          <div className="people-filter-field">
            <label
              className="people-filter-label"
              htmlFor="people-page"
            >
              Page
            </label>

            <input
              id="people-page"
              className="people-filter-input"
              type="number"
              min={1}
              max={400}
              value={String(values.page)}
              onChange={(event) =>
                updateValue("page", event.target.value)
              }
            />
          </div>

          <div className="people-filter-field">
            <label
              className="people-filter-label"
              htmlFor="people-limitPerCompany"
            >
              Limit per company
            </label>

            <input
              id="people-limitPerCompany"
              className="people-filter-input"
              type="number"
              min={1}
              max={10000}
              value={String(values.limitPerCompany)}
              onChange={(event) =>
                updateValue("limitPerCompany", event.target.value)
              }
            />
          </div>
        </FilterCategory>
      </div>

      {/* API OPTION STATUS */}

      {optionsLoading && (
        <p className="people-filter-loading">
          Loading filter options...
        </p>
      )}

      {optionsError && (
        <p className="people-filter-error" role="alert">
          {optionsError}
        </p>
      )}

      {/* SEARCH STATUS */}

      {error && (
        <p className="people-filter-error" role="alert">
          {error}
        </p>
      )}

      {searchSummary && (
        <p className="people-filter-success" role="status">
          {searchSummary}
        </p>
      )}

      {/* ACTION BUTTONS */}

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
