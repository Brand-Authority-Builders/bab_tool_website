"use client";

import { useState } from "react";
import { Search } from "lucide-react";

import type { PeopleSearchResponse } from "./PeopleResults";

export type PeopleSearchPayload = Record<string, unknown>;

export type FilterMode = "include" | "exclude";

export type PeopleExcludeFilters = Record<string, string[]>;

type FormValues = Record<string, string | boolean>;

interface Option {
  label: string;
  value: string;
}

interface PeopleFiltersProps {
  onResults: (data: PeopleSearchResponse) => void;
  onSearchPayload: (payload: PeopleSearchPayload) => void;
  onExcludeFilters: (filters: PeopleExcludeFilters) => void;
}

const initialValues: FormValues = {
  // Include-only / array filters
  full_name: "",
  linkedin_url: "",
  certifications: "",
  social_link: "",
  keywords: "",

  // Include / exclude filters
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

  // Range filters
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

  // Boolean filters
  decision_maker: "",
  company_bootstraped: "",
  is_b2b: "",

  // Search options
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

  // Pagination and result options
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

/**
 * Adds an Include/Exclude filter to the Saleshandy payload.
 *
 * Include: { includes: [...] }
 * Exclude: { excludes: [...] }
 */
function addIncludeExclude(
  payload: Record<string, unknown>,
  field: string,
  value: string,
  mode: FilterMode,
  extraOptions: Record<string, unknown> = {}
) {
  const selectedValues = splitValues(value);

  if (!selectedValues.length) return;

  payload[field] = {
    [mode === "exclude" ? "excludes" : "includes"]:
      selectedValues,
    ...extraOptions,
  };
}

/**
 * Adds a range filter using string min/max values.
 */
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

function buildPayload(
  values: FormValues,
  modes: Record<string, FilterMode>
): PeopleSearchPayload {
  const payload: Record<string, unknown> = {
    page: Math.min(
      400,
      Math.max(1, Number(values.page) || 1)
    ),
    tab: values.tab || "total",
    limitPerCompany: Math.min(
      10000,
      Math.max(1, Number(values.limitPerCompany) || 5)
    ),
  };

  const getMode = (field: string): FilterMode =>
    modes[field] ?? "include";

  // --------------------------------------------------
  // 1. Full Name - Include only
  // --------------------------------------------------

  const fullNames = splitValues(
    String(values.full_name ?? "")
  );

  if (fullNames.length) {
    payload.full_name = {
      includes: fullNames,
      exactMatch: values.full_name_exact_match ? 1 : 0,
    };
  }

  // --------------------------------------------------
  // 2. Boolean filters
  // --------------------------------------------------

  const booleanFields = [
    "decision_maker",
    "company_bootstraped",
    "is_b2b",
  ];

  booleanFields.forEach((field) => {
    const value = String(values[field] ?? "");

    if (value === "true") {
      payload[field] = true;
    } else if (value === "false") {
      payload[field] = false;
    }
  });

  // --------------------------------------------------
  // 3. LinkedIn URL - Array of strings
  // --------------------------------------------------

  addArray(
    payload,
    "linkedin_url",
    String(values.linkedin_url ?? "")
  );

  // --------------------------------------------------
  // 4. Include / Exclude filters
  // --------------------------------------------------

  addIncludeExclude(
    payload,
    "location",
    String(values.location ?? ""),
    getMode("location"),
    {
      exactMatch: values.location_exact_match ? 1 : 0,
    }
  );

  addIncludeExclude(
    payload,
    "department",
    String(values.department ?? ""),
    getMode("department")
  );

  addIncludeExclude(
    payload,
    "company_hq_location",
    String(values.company_hq_location ?? ""),
    getMode("company_hq_location"),
    {
      exactMatch: values.company_hq_location_exact_match
        ? 1
        : 0,
    }
  );

  addIncludeExclude(
    payload,
    "job_title",
    String(values.job_title ?? ""),
    getMode("job_title"),
    {
      exactMatch: values.job_title_exact_match ? 1 : 0,
      shouldSearchPast: values.job_title_search_past ? 1 : 0,
      shouldSearchActiveExperiences:
        values.job_title_search_active ? 1 : 0,
    }
  );

  addIncludeExclude(
    payload,
    "management_level",
    String(values.management_level ?? ""),
    getMode("management_level")
  );

  addIncludeExclude(
    payload,
    "skills",
    String(values.skills ?? ""),
    getMode("skills"),
    {
      exactMatch: 0,
    }
  );

  addIncludeExclude(
    payload,
    "company_industry",
    String(values.company_industry ?? ""),
    getMode("company_industry")
  );

  addIncludeExclude(
    payload,
    "company_name",
    String(values.company_name ?? ""),
    getMode("company_name"),
    {
      exactMatch: values.company_name_exact_match ? 1 : 0,
      shouldSearchPast: values.company_name_search_past
        ? 1
        : 0,
      shouldSearchActiveExperiences:
        values.company_name_search_active ? 1 : 0,
    }
  );

  addIncludeExclude(
    payload,
    "education_degrees",
    String(values.education_degrees ?? ""),
    getMode("education_degrees")
  );

  addIncludeExclude(
    payload,
    "company_domain",
    String(values.company_domain ?? ""),
    getMode("company_domain"),
    {
      shouldSearchActiveExperiences:
        values.company_domain_search_active ? 1 : 0,
    }
  );

  // --------------------------------------------------
  // 5. Include-only object filters
  // --------------------------------------------------

  const includeOnlyFields = [
    "certifications",
    "social_link",
    "keywords",
  ];

  includeOnlyFields.forEach((field) => {
    const selected = splitValues(
      String(values[field] ?? "")
    );

    if (selected.length) {
      payload[field] = {
        includes: selected,
      };
    }
  });

  // --------------------------------------------------
  // 6. Range filters
  // --------------------------------------------------

  const rangeFields = [
    "jobs_changed_within",
    "company_annual_revenue",
    "company_funding_amount",
    "company_funding_date",
    "company_founded_year",
    "current_company_experience",
    "current_role_tenure",
    "total_experience",
    "projected_base_salary",
    "company_size",
    "linkedin_connection_count",
    "linkedin_followers_count",
  ];

  rangeFields.forEach((field) => {
    addRange(payload, field, values);
  });

  return payload;
}

// --------------------------------------------------
// Field component
// --------------------------------------------------

interface FieldProps {
  label: string;
  name: string;
  value: string | boolean;
  onChange: (name: string, value: string | boolean) => void;
  placeholder?: string;
  options?: Option[];
  type?: "text" | "select" | "number";
  help?: string;
  mode?: FilterMode;
  onModeChange?: (name: string, mode: FilterMode) => void;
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
  mode = "include",
  onModeChange,
}: FieldProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const selectedValues = String(value)
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  function updateMultiValues(nextValues: string[]) {
    onChange(name, [...new Set(nextValues)].join(", "));
  }

  function addValue(inputValue: string) {
    const newValues = inputValue
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);

    if (!newValues.length) return;

    updateMultiValues([...selectedValues, ...newValues]);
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
    <div className="people-filter-field">
      <label
        className="people-filter-label"
        htmlFor={`people-${name}`}
      >
        {label}
      </label>

      {onModeChange && (
        <div className="people-filter-mode">
          <button
            type="button"
            className={mode === "include" ? "active" : ""}
            onClick={() => onModeChange(name, "include")}
          >
            Include
          </button>

          <button
            type="button"
            className={mode === "exclude" ? "active" : ""}
            onClick={() => onModeChange(name, "exclude")}
          >
            Exclude
          </button>
        </div>
      )}

      {type === "select" && options ? (
        <select
          id={`people-${name}`}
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
          <input
            id={`people-${name}`}
            className="people-filter-input"
            type={type === "number" ? "number" : "text"}
            placeholder={placeholder}
            onKeyDown={(event) => {
              if (
                event.key === "Enter" ||
                event.key === ","
              ) {
                event.preventDefault();

                const input = event.currentTarget;
                addValue(input.value);
                input.value = "";
              }
            }}
            onBlur={(event) => {
              const input = event.currentTarget;

              if (input.value.trim()) {
                addValue(input.value);
                input.value = "";
              }
            }}
          />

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
        </>
      )}

      {help && <small>{help}</small>}
    </div>
  );
}

// --------------------------------------------------
// Range filter component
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

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: "8px",
        }}
      >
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
// Toggle component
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
// Select component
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
// Main PeopleFilters component
// --------------------------------------------------

export default function PeopleFilters({
  onResults,
  onSearchPayload,
  onExcludeFilters,
}: PeopleFiltersProps) {
  const [values, setValues] = useState<FormValues>(initialValues);

  const [filterModes, setFilterModes] = useState<
    Record<string, FilterMode>
  >({});

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [searchSummary, setSearchSummary] = useState("");

  function updateValue(
    name: string,
    value: string | boolean
  ) {
    setValues((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  function updateFilterMode(name: string, mode: FilterMode) {
    setFilterModes((previous) => ({
      ...previous,
      [name]: mode,
    }));
  }

  function getExcludeFilters(): PeopleExcludeFilters {
    const excluded: PeopleExcludeFilters = {};

    Object.entries(filterModes).forEach(([field, mode]) => {
      if (mode !== "exclude") return;

      const selected = splitValues(
        String(values[field] ?? "")
      );

      if (selected.length) {
        excluded[field] = selected;
      }
    });

    return excluded;
  }

 async function handleSearch(
  event: React.FormEvent<HTMLFormElement>
) {
  event.preventDefault();

  setError("");
  setSearchSummary("");

  const payload = buildPayload(values, filterModes);
  const excludeFilters = getExcludeFilters();

  onSearchPayload(payload);
  onExcludeFilters(excludeFilters);

  console.log(
    "Saleshandy People Search - request payload:",
    JSON.stringify(payload, null, 2)
  );

  console.log("People exclusion filters:", excludeFilters);

  setLoading(true);

  try {
    const backendUrl =
      process.env.NEXT_PUBLIC_BACKEND_URL ||
      "http://localhost:5001";

    const response = await fetch(
      `${backendUrl}/api/people/search`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      }
    );

    const result = await response.json();

    console.log(
      "Saleshandy People Search API response:",
      result
    );

    if (!response.ok || result?.success === false) {
      throw new Error(
        result?.message ||
          result?.error ||
          "People search failed."
      );
    }

    // Support both wrapped and direct Saleshandy responses.
    const saleshandyData = result?.data ?? result;
    const saleshandyPayload = saleshandyData?.payload;

    if (
      !saleshandyPayload ||
      !Array.isArray(saleshandyPayload.people)
    ) {
      console.error(
        "Unexpected Saleshandy response structure:",
        result
      );

      throw new Error(
        "The API response did not contain valid Saleshandy people results."
      );
    }

    // Pass the Saleshandy results to the results component.
    onResults(saleshandyData as PeopleSearchResponse);

    const totalResults = saleshandyPayload.total_results;
    const peopleCount = saleshandyPayload.people.length;

    setSearchSummary(
      typeof totalResults === "number"
        ? `Search completed. ${totalResults.toLocaleString()} profiles found.`
        : `Search completed. ${peopleCount} profiles returned.`
    );
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Something went wrong.";

    setError(message);

    console.error("People search error:", err);
  } finally {
    setLoading(false);
  }
}

  function clearFilters() {
    setValues({ ...initialValues });
    setFilterModes({});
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

  const modeProps = (name: string) => ({
    mode: filterModes[name] ?? "include",
    onModeChange: updateFilterMode,
  });

  return (
    <form className="people-filters" onSubmit={handleSearch}>
      {/* Name and LinkedIn */}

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

      {/* Profile filters */}

      <Field
        label="Location"
        name="location"
        value={values.location}
        onChange={updateValue}
        placeholder="e.g. California, United States"
        help="Separate multiple locations with commas."
        {...modeProps("location")}
      />

      <Toggle
        label="Exact location match"
        name="location_exact_match"
        checked={Boolean(values.location_exact_match)}
        onChange={updateValue}
      />

      <Field
        label="Department"
        name="department"
        value={values.department}
        onChange={updateValue}
        placeholder="e.g. Sales, Marketing, Engineering"
        {...modeProps("department")}
      />

      <Field
        label="Job title"
        name="job_title"
        value={values.job_title}
        onChange={updateValue}
        placeholder="e.g. VP of Sales, Head of Marketing"
        {...modeProps("job_title")}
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
        label="Management level"
        name="management_level"
        value={values.management_level}
        onChange={updateValue}
        placeholder="e.g. Director, Manager, Founder"
        {...modeProps("management_level")}
      />

      <Field
        label="Skills"
        name="skills"
        value={values.skills}
        onChange={updateValue}
        placeholder="e.g. Python, React, Machine Learning"
        {...modeProps("skills")}
      />

      <Field
        label="Certifications"
        name="certifications"
        value={values.certifications}
        onChange={updateValue}
        placeholder="e.g. PMP, AWS Solutions Architect"
      />

      <Field
        label="Education degrees"
        name="education_degrees"
        value={values.education_degrees}
        onChange={updateValue}
        placeholder="e.g. MBA, BTech, Master"
        {...modeProps("education_degrees")}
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

      {/* Company filters */}

      <Field
        label="Company name"
        name="company_name"
        value={values.company_name}
        onChange={updateValue}
        placeholder="e.g. HubSpot, Salesforce"
        {...modeProps("company_name")}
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
        {...modeProps("company_domain")}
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
        placeholder="e.g. Software Development"
        {...modeProps("company_industry")}
      />

      <Field
        label="Company HQ location"
        name="company_hq_location"
        value={values.company_hq_location}
        onChange={updateValue}
        placeholder="e.g. United States, United Kingdom"
        {...modeProps("company_hq_location")}
      />

      <Toggle
        label="Exact company HQ location match"
        name="company_hq_location_exact_match"
        checked={Boolean(values.company_hq_location_exact_match)}
        onChange={updateValue}
      />

      {/* Boolean filters */}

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

      {/* Range filters */}

      <RangeField
        label="Jobs changed within"
        name="jobs_changed_within"
        values={values}
        onChange={updateValue}
        placeholderMin="Minimum"
        placeholderMax="Maximum"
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
        label="Company size (employees)"
        name="company_size"
        values={values}
        onChange={updateValue}
        placeholderMin="Minimum employees"
        placeholderMax="Maximum employees"
      />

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

      {/* Search settings */}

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

      {/* Status messages */}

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