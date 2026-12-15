
"use client";


import type { PeopleSearchResponse } from "./PeopleResults";
import { useEffect, useRef, useState } from "react";
import { Search, ChevronDown, X } from "lucide-react";
import IncludeExcludeLayout from "./IncludeExcludeLayout";
import BlueCircleLoader from "@/components/common/BlueCircleLoader";
import { createClient } from "@/lib/supabase/client";

export type PeopleSearchPayload = Record<string, unknown>;
export type PeopleExcludeFilters = Record<string, string[]>;

interface PeopleFiltersProps {
  onResults: (data: PeopleSearchResponse) => void;
  onSearchPayload: (payload: PeopleSearchPayload) => void;
  onSearchError: (code: string | null) => void;
  onSearchFailure: (message: string, code?: string) => void;
  onExcludeFilters: (filters: PeopleExcludeFilters) => void;
  clearFiltersRef: { current: () => void };
  restoredPayload?: PeopleSearchPayload | null;
  restorationKey?: number;
}

type FilterValues = Record<string, string>;

type CompanyApiFilterKey =
  | "industry"
  | "type"
  | "mx"
  | "last_funding_type";

type FilterType = "include" | "exclude";

interface ApiFilterOptions {
  include: string[];
  exclude: string[];
}

interface ApiFilterResponse {
  success?: boolean;
  data?: Array<{
    id: number;
    name: string;
  }>;
  message?: string;
}

const BACKEND_URL = (
  process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:5001"
).replace(/\/+$/, "");

const PAGE_SIZE = 25;
const MAX_ARRAY_LENGTH = 50;
const MAX_JOB_DESCRIPTION_EXCLUDE = 20;

const COMPANY_API_FILTERS: Record<CompanyApiFilterKey, string> = {
  industry: "industry",
  type: "type",
  mx: "mx",
  last_funding_type: "last-funding-type",
};

const EMPLOYEE_RANGES = [
  "1-10",
  "11-50",
  "51-200",
  "201-500",
  "501-1000",
  "1001-5000",
  "5001-10000",
  "10001+",
];

const JOB_FUNCTIONS = [
  "Advertising & Marketing",
  "Art, Culture and Creative Professionals",
  "Construction",
  "Customer/Client Service",
  "Education",
  "Engineering",
  "Finance & Accounting",
  "General Business & Management",
  "Healthcare & Human Services",
  "Human Resources",
  "Information Technology",
  "Legal",
  "Manufacturing & Production",
  "Operations",
  "Other",
  "Public Administration & Safety",
  "Purchasing",
  "Research & Development",
  "Sales & Business Development",
  "Science",
  "Supply Chain & Logistics",
  "Writing/Editing",
];

const JOB_LEVELS = [
  "C-Team",
  "Director",
  "Manager",
  "Other",
  "Staff",
  "VP",
];

const OBJECT_FILTERS = [
  { key: "name", label: "Company name", mode: "keywords" },
  { key: "industry", label: "Industry", mode: "exact" },
  { key: "type", label: "Company type", mode: "exact" },
  { key: "mx", label: "Company MX", mode: "exact" },
  { key: "revenue", label: "Revenue (USD)", mode: "range" },
  { key: "naics_code", label: "NAICS codes", mode: "exact" },
  { key: "sic_code", label: "SIC codes", mode: "exact" },
  { key: "web_traffic", label: "Monthly web traffic", mode: "range" },
  { key: "ad_spend", label: "Monthly Google ad spend", mode: "range" },
  { key: "total_funding", label: "Total funding (USD)", mode: "range" },
  {
    key: "last_funding_amount",
    label: "Last funding amount (USD)",
    mode: "range",
  },
  {
    key: "last_funding_year",
    label: "Last funding year",
    mode: "range",
  },
  {
    key: "last_funding_type",
    label: "Last funding type",
    mode: "exact",
  },
  { key: "lead_investors", label: "Lead investors", mode: "keywords" },
  { key: "keywords", label: "Company keywords", mode: "keywords" },
  { key: "founded_year", label: "Founded year", mode: "range" },
] as const;

const initialValues: FilterValues = {
  linkedin_url: "",
  employee_range: "",
  employee_count_min: "",
  employee_count_max: "",
  min_linkedin_followers: "",

  name_include: "",
  name_exclude: "",

  industry_include: "",
  industry_exclude: "",

  type_include: "",
  type_exclude: "",

  mx_include: "",
  mx_exclude: "",

  revenue_min: "",
  revenue_max: "",

  naics_code_include: "",
  naics_code_exclude: "",

  sic_code_include: "",
  sic_code_exclude: "",

  web_traffic_min: "",
  web_traffic_max: "",

  ad_spend_min: "",
  ad_spend_max: "",

  total_funding_min: "",
  total_funding_max: "",

  last_funding_amount_min: "",
  last_funding_amount_max: "",

  last_funding_year_min: "",
  last_funding_year_max: "",

  last_funding_type_include: "",
  last_funding_type_exclude: "",

  lead_investors_include: "",
  lead_investors_exclude: "",

  keywords_include: "",
  keywords_exclude: "",

  founded_year_min: "",
  founded_year_max: "",

  hq_city_include: "",
  hq_city_exclude: "",

  hq_state_include: "",
  hq_state_exclude: "",

  hq_country_code_include: "",
  hq_country_code_exclude: "",

  hq_continent_include: "",
  hq_continent_exclude: "",

  hq_sales_region_include: "",
  hq_sales_region_exclude: "",

  // People filters

  job_title_include: "",
  job_title_exclude: "",
  job_title_include_linkedin_headline: "false",

  job_description_include: "",
  job_description_exclude: "",

  job_function: "",
  job_level: "",

  min_connections: "0",
  is_recent_hire: "false",

  education_include: "",
  education_exclude: "",

  education_start_year_min: "",
  education_start_year_max: "",

  education_end_year_min: "",
  education_end_year_max: "",

  include_active_jobs: "true",
  include_past_jobs: "false",
};

function splitValues(value: string, limit = MAX_ARRAY_LENGTH): string[] {
  return [
    ...new Set(
      value
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean)
    ),
  ].slice(0, limit);
}

function filterValueKey(value: string) {
  return value.trim().toLocaleLowerCase();
}

function addIncludeExclude(
  target: Record<string, unknown>,
  key: string,
  values: FilterValues,
  maxInclude = MAX_ARRAY_LENGTH,
  maxExclude = MAX_ARRAY_LENGTH
) {
  const includes = splitValues(
    values[`${key}_include`] ?? "",
    maxInclude
  );

  const excludes = splitValues(
    values[`${key}_exclude`] ?? "",
    maxExclude
  );

  if (!includes.length && !excludes.length) return;

  target[key] = {
    ...(includes.length ? { include: includes } : {}),
    ...(excludes.length ? { exclude: excludes } : {}),
  };
}

function addRange(
  target: Record<string, unknown>,
  key: string,
  values: FilterValues
) {
  const min = values[`${key}_min`]?.trim();
  const max = values[`${key}_max`]?.trim();

  if (!min && !max) return;

  const minNumber = min ? Number(min) : undefined;
  const maxNumber = max ? Number(max) : undefined;

  if (
    (minNumber !== undefined && !Number.isFinite(minNumber)) ||
    (maxNumber !== undefined && !Number.isFinite(maxNumber))
  ) {
    return;
  }

  target[key] = {
    ...(minNumber !== undefined ? { min: minNumber } : {}),
    ...(maxNumber !== undefined ? { max: maxNumber } : {}),
  };
}

function buildPayload(values: FilterValues): PeopleSearchPayload {
  const company: Record<string, unknown> = {};
  const people: Record<string, unknown> = {};

  // --------------------------------------------------
  // COMPANY FILTERS
  // --------------------------------------------------

  // Company LinkedIn URL: string[]
  const linkedinUrls = splitValues(values.linkedin_url);

  if (linkedinUrls.length) {
    company.linkedin_url = linkedinUrls;
  }

  // Employee range: string[]
  const employeeRanges = splitValues(values.employee_range).filter((range) =>
    EMPLOYEE_RANGES.includes(range)
  );

  if (employeeRanges.length) {
    company.employee_range = employeeRanges;
  }

  // Employee count range
  addRange(company, "employee_count", values);

  // Minimum LinkedIn followers
  const followers = values.min_linkedin_followers?.trim();

  if (followers) {
    const followerCount = Number(followers);

    if (Number.isFinite(followerCount) && followerCount >= 0) {
      company.min_linkedin_followers = followerCount;
    }
  }

  // Company object filters
  for (const filter of OBJECT_FILTERS) {
    if (filter.mode === "range") {
      addRange(company, filter.key, values);
    } else {
      addIncludeExclude(company, filter.key, values);
    }
  }

  // Headquarters
  const hq: Record<string, unknown> = {};

  for (const key of [
    "city",
    "state",
    "country_code",
    "continent",
    "sales_region",
  ]) {
    const include = splitValues(values[`hq_${key}_include`] ?? "");
    const exclude = splitValues(values[`hq_${key}_exclude`] ?? "");

    if (include.length || exclude.length) {
      hq[key] = {
        ...(include.length ? { include } : {}),
        ...(exclude.length ? { exclude } : {}),
      };
    }
  }

  if (Object.keys(hq).length) {
    company.hq = hq;
  }

  // --------------------------------------------------
  // PEOPLE FILTERS
  // --------------------------------------------------

  // Job title
  const jobTitleInclude = splitValues(values.job_title_include);
  const jobTitleExclude = splitValues(values.job_title_exclude);

  if (
    jobTitleInclude.length ||
    jobTitleExclude.length ||
    values.job_title_include_linkedin_headline === "true"
  ) {
    people.job_title = {
      ...(jobTitleInclude.length ? { include: jobTitleInclude } : {}),
      ...(jobTitleExclude.length ? { exclude: jobTitleExclude } : {}),
      include_linkedin_headline:
        values.job_title_include_linkedin_headline === "true",
    };
  }

  // Job description
  const descriptionInclude = splitValues(values.job_description_include);
  const descriptionExclude = splitValues(
    values.job_description_exclude,
    MAX_JOB_DESCRIPTION_EXCLUDE
  );

  if (descriptionInclude.length || descriptionExclude.length) {
    people.job_description = {
      ...(descriptionInclude.length ? { include: descriptionInclude } : {}),
      ...(descriptionExclude.length ? { exclude: descriptionExclude } : {}),
    };
  }

  // Job function
  const jobFunctions = splitValues(values.job_function).filter((item) =>
    JOB_FUNCTIONS.includes(item)
  );

  if (jobFunctions.length) {
    people.job_function = jobFunctions;
  }

  // Job level
  const jobLevels = splitValues(values.job_level).filter((item) =>
    JOB_LEVELS.includes(item)
  );

  if (jobLevels.length) {
    people.job_level = jobLevels;
  }

  // Minimum LinkedIn connections
  const connections = values.min_connections?.trim();

  if (connections !== "" && connections !== undefined) {
    const connectionCount = Number(connections);

    if (
      Number.isFinite(connectionCount) &&
      connectionCount >= 0 &&
      connectionCount <= 500
    ) {
      people.min_connections = connectionCount;
    }
  }

  // Recent hire
  people.is_recent_hire = values.is_recent_hire === "true";

  // Education
  const education: Record<string, unknown> = {};

  const educationInclude = splitValues(values.education_include);
  const educationExclude = splitValues(values.education_exclude);

  if (educationInclude.length) {
    education.include = educationInclude;
  }

  if (educationExclude.length) {
    education.exclude = educationExclude;
  }

  const educationStartMin = values.education_start_year_min?.trim();
  const educationStartMax = values.education_start_year_max?.trim();

  if (educationStartMin || educationStartMax) {
    const min = educationStartMin ? Number(educationStartMin) : undefined;
    const max = educationStartMax ? Number(educationStartMax) : undefined;

    if (
      (min === undefined || Number.isFinite(min)) &&
      (max === undefined || Number.isFinite(max))
    ) {
      education.start_year = {
        ...(min !== undefined ? { min } : {}),
        ...(max !== undefined ? { max } : {}),
      };
    }
  }

  const educationEndMin = values.education_end_year_min?.trim();
  const educationEndMax = values.education_end_year_max?.trim();

  if (educationEndMin || educationEndMax) {
    const min = educationEndMin ? Number(educationEndMin) : undefined;
    const max = educationEndMax ? Number(educationEndMax) : undefined;

    if (
      (min === undefined || Number.isFinite(min)) &&
      (max === undefined || Number.isFinite(max))
    ) {
      education.end_year = {
        ...(min !== undefined ? { min } : {}),
        ...(max !== undefined ? { max } : {}),
      };
    }
  }

  if (Object.keys(education).length) {
    people.education = education;
  }

  // Active and past jobs
  people.include_active_jobs = values.include_active_jobs === "true";
  people.include_past_jobs = values.include_past_jobs === "true";

  return {
    company,
    people,
    max_results: PAGE_SIZE,
    cursor: null,
  };
}

// --------------------------------------------------
// REUSABLE COMPONENTS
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
    <section className={`company-filter-category ${open ? "expanded" : ""}`}>
      <button
        type="button"
        className="company-filter-category-header"
        onClick={onToggle}
        aria-expanded={open}
      >
        <div className="company-filter-category-info">
          <span className="company-filter-category-title">{title}</span>
        </div>

        <div className="company-filter-category-right">
          <span className="company-filter-category-count">{count}</span>

          <ChevronDown
            size={18}
            className={`company-filter-category-chevron ${
              open ? "rotated" : ""
            }`}
          />
        </div>
      </button>

      {open && (
        <div className="company-filter-category-content">{children}</div>
      )}
    </section>
  );
}


function TagInput({
  id,
  label,
  value,
  onChange,
  placeholder = "Type and press Enter",
  color = "green",
  options = [],
  dropdown = false,
  loading = false,
  excludedValues = [],
}: {
  id: string;
  label?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  color?: "green" | "red";
  options?: string[];
  dropdown?: boolean;
  loading?: boolean;
  excludedValues?: string[];
}) {
  const [input, setInput] = useState("");
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(0);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const selected = splitValues(value);
  const selectedKeys = new Set(selected.map(filterValueKey));
  const excludedKeys = new Set(excludedValues.map(filterValueKey));
  const available = options.filter(
    (option) =>
      !selectedKeys.has(filterValueKey(option)) &&
      !excludedKeys.has(filterValueKey(option)) &&
      (!input.trim() ||
        option.toLowerCase().includes(input.trim().toLowerCase()))
  );

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handleOutsideClick);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, []);

  function addValue(rawValue: string) {
    const nextValue = rawValue.trim();

    const nextValueKey = filterValueKey(nextValue);
    if (
      !nextValue ||
      selectedKeys.has(nextValueKey) ||
      excludedKeys.has(nextValueKey)
    ) {
      setInput("");
      return;
    }

    if (selected.length >= MAX_ARRAY_LENGTH) {
      setInput("");
      return;
    }

    onChange([...selected, nextValue].join(", "));
    setInput("");
    setHighlighted(0);
    setOpen(false);
  }

  function removeValue(item: string) {
    onChange(selected.filter((value) => value !== item).join(", "));
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      event.stopPropagation();

      if (dropdown && open && available.length > 0) {
        addValue(available[highlighted] ?? available[0]);
      } else {
        addValue(input);
      }

      return;
    }

    if (event.key === "ArrowDown" && dropdown) {
      event.preventDefault();
      setOpen(true);
      setHighlighted((previous) =>
        Math.min(previous + 1, Math.max(available.length - 1, 0))
      );
    }

    if (event.key === "ArrowUp" && dropdown) {
      event.preventDefault();
      setHighlighted((previous) => Math.max(previous - 1, 0));
    }

    if (
      event.key === "Backspace" &&
      !input &&
      selected.length > 0
    ) {
      removeValue(selected[selected.length - 1]);
    }
  }

  return (
    <div className="people-filter-field">
      {label && (
        <label className="people-filter-label" htmlFor={id}>
          {label}
        </label>
      )}

      <div className="tag-input-wrapper" ref={wrapperRef}>
        {/* Input bar stays separate from the selected-value tags. */}
        <div
          className={`tag-input-control ${color}`}
          onClick={() => {
            if (dropdown) setOpen(true);
            document.getElementById(id)?.focus();
          }}
        >
          <input
            id={id}
            type="text"
            className="tag-input-text"
            value={input}
            placeholder={placeholder}
            onChange={(event) => {
              setInput(event.target.value);
              if (dropdown) {
                setOpen(true);
                setHighlighted(0);
              }
            }}
            onFocus={() => {
              if (dropdown) setOpen(true);
            }}
            onKeyDown={handleKeyDown}
          />

          {loading && <BlueCircleLoader size={10} label="Loading filter options" />}

          {dropdown && (
            <button
              type="button"
              className="tag-dropdown-toggle"
              onClick={(event) => {
                event.stopPropagation();
                setOpen((previous) => !previous);
                document.getElementById(id)?.focus();
              }}
              aria-label="Show options"
            >
              <ChevronDown
                size={16}
                className={open ? "rotated" : ""}
              />
            </button>
          )}
        </div>

        {/* Selected values render underneath the input bar. */}
        {selected.length > 0 && (
          <div className="tag-input-tags">
            {selected.map((item) => (
              <span
                key={item}
                className={`filter-tag ${color}`}
                title={item}
              >
                <span className="filter-tag-value" title={item}>
                  {item}
                </span>
                <button
                  type="button"
                  aria-label={`Remove ${item}`}
                  onClick={() => removeValue(item)}
                >
                  <X size={12} />
                </button>
              </span>
            ))}
          </div>
        )}

        {dropdown && open && (
          <div className="tag-dropdown-options">
            {available.length > 0 ? (
              available.map((option, index) => (
                <button
                  type="button"
                  key={option}
                  className={`tag-dropdown-option ${
                    highlighted === index ? "active" : ""
                  }`}
                  onMouseEnter={() => setHighlighted(index)}
                  onClick={() => addValue(option)}
                >
                  {option}
                </button>
              ))
            ) : loading ? (
              <div className="tag-dropdown-empty"><BlueCircleLoader size={12} label="Loading filter options" /></div>
            ) : (
              <div className="tag-dropdown-empty">
                No options available
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function ArrayField({
  label,
  name,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  name: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <TagInput
      id={`company-${name}`}
      label={label}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      color="green"
    />
  );
}

function IncludeExcludeField({
  label,
  name,
  values,
  setValue,
  placeholder = "",
  maxExclude = MAX_ARRAY_LENGTH,
}: {
  label: string;
  name: string;
  values: FilterValues;
  setValue: (name: string, value: string) => void;
  placeholder?: string;
  maxExclude?: number;
}) {
  const includeValues = splitValues(values[`${name}_include`] ?? "");
  const excludeValues = splitValues(values[`${name}_exclude`] ?? "");

  return (
    <div className="people-filter-field">
      <span className="people-filter-label">{label}</span>

      <IncludeExcludeLayout
        hasExcludedValues={excludeValues.length > 0}
        label={label}
        include={
          <TagInput
            id={`${name}-include`}
            value={includeValues.join(", ")}
            onChange={(value) => setValue(`${name}_include`, value)}
            excludedValues={excludeValues}
            placeholder="Include"
            color="green"
          />
        }
        exclude={
          <TagInput
            id={`${name}-exclude`}
            value={excludeValues.join(", ")}
            onChange={(value) => setValue(`${name}_exclude`, value)}
            excludedValues={includeValues}
            placeholder="Exclude"
            color="red"
          />
        }
      />
    </div>
  );
}

function ApiIncludeExcludeField({
  label,
  name,
  values,
  setValue,
  options,
  loading,
}: {
  label: string;
  name: string;
  values: FilterValues;
  setValue: (name: string, value: string) => void;
  options: ApiFilterOptions;
  loading: boolean;
}) {
  const includeValues = splitValues(values[`${name}_include`] ?? "");
  const excludeValues = splitValues(values[`${name}_exclude`] ?? "");

  return (
    <div className="people-filter-field">
      <span className="people-filter-label">{label}</span>

      <IncludeExcludeLayout
        hasExcludedValues={excludeValues.length > 0}
        label={label}
        include={
          <TagInput
            id={`${name}-include`}
            value={includeValues.join(", ")}
            onChange={(value) => setValue(`${name}_include`, value)}
            excludedValues={excludeValues}
            placeholder="Include"
            options={options.include}
            dropdown
            loading={loading}
            color="green"
          />
        }
        exclude={
          <TagInput
            id={`${name}-exclude`}
            value={excludeValues.join(", ")}
            onChange={(value) => setValue(`${name}_exclude`, value)}
            excludedValues={includeValues}
            placeholder="Exclude"
            options={options.exclude}
            dropdown
            loading={loading}
            color="red"
          />
        }
      />
    </div>
  );
}

function MultiSelectField({
  label,
  id,
  options,
  value,
  onChange,
}: {
  label: string;
  id: string;
  options: string[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <TagInput
      id={id}
      label={label}
      value={value}
      onChange={onChange}
      options={options}
      dropdown
      color="green"
      placeholder="Select options..."
    />
  );
}
interface TextInputProps {
  id: string;
  type?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

function TextInput({
  id,
  type = "text",
  value,
  onChange,
  placeholder,
}: TextInputProps) {
  return (
    <input
      id={id}
      type={type}
      className="people-filter-input"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
    />
  );
}

function RangeField({
  label,
  name,
  values,
  setValue,
  year = false,
}: {
  label: string;
  name: string;
  values: FilterValues;
  setValue: (name: string, value: string) => void;
  year?: boolean;
}) {
  return (
    <div className="people-filter-field">
      <span className="people-filter-label">{label}</span>

      <div className="people-filter-range">
        <input
          id={`company-${name}-min`}
          className="people-filter-input"
          type="number"
          value={values[`${name}_min`] ?? ""}
          onChange={(event) =>
            setValue(`${name}_min`, event.target.value)
          }
          placeholder={year ? "From year" : "Minimum"}
        />

        <input
          id={`company-${name}-max`}
          className="people-filter-input"
          type="number"
          value={values[`${name}_max`] ?? ""}
          onChange={(event) =>
            setValue(`${name}_max`, event.target.value)
          }
          placeholder={year ? "To year" : "Maximum"}
        />
      </div>
    </div>
  );
}



// --------------------------------------------------
// MAIN COMPONENT
// --------------------------------------------------

export default function PeopleFilters({
  onResults,
  onSearchPayload,
  onSearchError,
  onSearchFailure,
  onExcludeFilters,
  clearFiltersRef,
  restoredPayload,
  restorationKey,
}: PeopleFiltersProps) {
  const [values, setValues] = useState<FilterValues>(initialValues);

  useEffect(() => {
    if (!restoredPayload || restorationKey === undefined) return;
    const company = (restoredPayload.company ?? {}) as Record<string, any>;
    const people = (restoredPayload.people ?? {}) as Record<string, any>;
    const restored: FilterValues = { ...initialValues };
    const join = (value: unknown) => Array.isArray(value) ? value.filter((item) => typeof item === "string").join(", ") : "";
    const includes = (value: any, key: string) => {
      const filter = value?.[key];
      restored[`${key}_include`] = join(filter?.include);
      restored[`${key}_exclude`] = join(filter?.exclude);
    };
    const ranges = (value: any, key: string) => {
      restored[`${key}_min`] = value?.[key]?.min == null ? "" : String(value[key].min);
      restored[`${key}_max`] = value?.[key]?.max == null ? "" : String(value[key].max);
    };

    restored.linkedin_url = join(company.linkedin_url);
    restored.employee_range = join(company.employee_range);
    ranges(company, "employee_count");
    restored.min_linkedin_followers = company.min_linkedin_followers == null ? "" : String(company.min_linkedin_followers);
    for (const filter of OBJECT_FILTERS) {
      if (filter.mode === "range") ranges(company, filter.key);
      else includes(company, filter.key);
    }
    for (const key of ["city", "state", "country_code", "continent", "sales_region"]) {
      const filter = company.hq?.[key];
      restored[`hq_${key}_include`] = join(filter?.include);
      restored[`hq_${key}_exclude`] = join(filter?.exclude);
    }
    includes(people, "job_title");
    restored.job_title_include_linkedin_headline = String(people.job_title?.include_linkedin_headline === true);
    includes(people, "job_description");
    restored.job_function = join(people.job_function);
    restored.job_level = join(people.job_level);
    restored.min_connections = people.min_connections == null ? "0" : String(people.min_connections);
    restored.is_recent_hire = String(people.is_recent_hire === true);
    includes(people, "education");
    restored.education_start_year_min = people.education?.start_year?.min == null ? "" : String(people.education.start_year.min);
    restored.education_start_year_max = people.education?.start_year?.max == null ? "" : String(people.education.start_year.max);
    restored.education_end_year_min = people.education?.end_year?.min == null ? "" : String(people.education.end_year.min);
    restored.education_end_year_max = people.education?.end_year?.max == null ? "" : String(people.education.end_year.max);
    restored.include_active_jobs = String(people.include_active_jobs !== false);
    restored.include_past_jobs = String(people.include_past_jobs === true);
    setValues(restored);
  }, [restoredPayload, restorationKey]);

  const [openCompany, setOpenCompany] = useState(true);
  const [openPeople, setOpenPeople] = useState(true);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [searchSummary, setSearchSummary] = useState("");

  const [companyFilterOptions, setCompanyFilterOptions] = useState<
    Record<CompanyApiFilterKey, ApiFilterOptions>
  >({
    industry: { include: [], exclude: [] },
    type: { include: [], exclude: [] },
    mx: { include: [], exclude: [] },
    last_funding_type: { include: [], exclude: [] },
  });

  const [loadingCompanyOptions, setLoadingCompanyOptions] = useState(true);

  // Load Include and Exclude options from the backend.
  useEffect(() => {
    let cancelled = false;

    async function loadCompanyFilterOptions() {
      setLoadingCompanyOptions(true);

      try {
        const filterKeys = Object.keys(
          COMPANY_API_FILTERS
        ) as CompanyApiFilterKey[];

        const requests = filterKeys.flatMap((key) =>
          (["include", "exclude"] as FilterType[]).map(
            async (type) => {
              const endpoint = COMPANY_API_FILTERS[key];

              const response = await fetch(
                `${BACKEND_URL}/api/filters/company/${endpoint}/${type}`,
                {
                  method: "GET",
                  credentials: "include",
                  headers: {
                    Accept: "application/json",
                  },
                }
              );

              const result =
                (await response.json()) as ApiFilterResponse;

              if (!response.ok || result.success === false) {
                throw new Error(
                  result.message ||
                    `Unable to load ${key} ${type} options.`
                );
              }

              const options = (result.data ?? [])
                .map((item) => item.name)
                .filter(
                  (name): name is string =>
                    typeof name === "string" && name.trim().length > 0
                );

              return {
                key,
                type,
                options: [...new Set(options)],
              };
            }
          )
        );

        const results = await Promise.all(requests);

        if (cancelled) return;

        setCompanyFilterOptions((previous) => {
          const updated = {
            ...previous,
          };

          for (const result of results) {
            updated[result.key as CompanyApiFilterKey] = {
              ...updated[result.key as CompanyApiFilterKey],
              [result.type]: result.options,
            };
          }

          return updated;
        });
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? `Filter options: ${err.message}`
              : "Unable to load company filter options."
          );
        }
      } finally {
        if (!cancelled) {
          setLoadingCompanyOptions(false);
        }
      }
    }

    loadCompanyFilterOptions();

    return () => {
      cancelled = true;
    };
  }, []);

  function updateValue(name: string, value: string) {
    setValues((previous) => ({
      ...previous,
      [name]: value,
    }));

    setError("");
  }

  function clearFilters() {
    setValues({ ...initialValues });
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

  useEffect(() => {
    clearFiltersRef.current = clearFilters;
    return () => {
      clearFiltersRef.current = () => {};
    };
  });

  async function handleSearch(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (
  values.include_active_jobs !== "true" &&
  values.include_past_jobs !== "true"
) {
  setError("You have to select at least one job type.");
  return;
}

    setError("");
    setSearchSummary("");

    const payload = buildPayload(values);

    console.group("BLITZ PEOPLE SEARCH");
    console.log("Request URL:", `${BACKEND_URL}/api/people/search`);
    console.log("Request payload:", JSON.stringify(payload, null, 2));
    console.groupEnd();

    const hasCompanyFilters = Object.keys(
      payload.company as Record<string, unknown>
    ).length > 0;

    const hasPeopleFilters = Object.keys(
      payload.people as Record<string, unknown>
    ).length > 0;

    if (!hasCompanyFilters && !hasPeopleFilters) {
      setError("Please enter at least one search criterion.");
      return;
    }

    onSearchPayload(payload);
    onExcludeFilters({});

    setLoading(true);

    try {
      // const response = await fetch(`${BACKEND_URL}/api/people/search`, {
      //   method: "POST",
      //   headers: {
      //     "Content-Type": "application/json",
      //   },
      //   credentials: "include",
      //   body: JSON.stringify(payload),
      // });

const supabase = createClient();

const {
  data: { session },
  error: sessionError,
} = await supabase.auth.getSession();
console.log("[People Search Auth]", {
  sessionExists: !!session,
  accessTokenExists: !!session?.access_token,
  sessionError: sessionError?.message ?? null,
});

if (sessionError || !session?.access_token) {
  throw new Error(
    "Your session has expired. Please sign in again."
  );
}

const response = await fetch(`${BACKEND_URL}/api/people/search`, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    Authorization: `Bearer ${session.access_token}`,
  },
  credentials: "include",
  body: JSON.stringify(payload),
});

      const result = await response.json();

      console.group("BLITZ PEOPLE SEARCH RESPONSE");
      console.log("HTTP status:", response.status);
      console.log("Raw response:", result);
      console.groupEnd();

      if (!response.ok || result?.success === false) {
        if (result?.code === "FREE_SEARCH_LIMIT_EXCEEDED") {
          onSearchError("FREE_SEARCH_LIMIT_EXCEEDED");
        }

        const message = result?.message || result?.error || "People search failed.";
        throw new Error(message);
      }

      const data = result?.data ?? result;

      onResults(data as PeopleSearchResponse);

      const people =
        data?.payload?.people ??
        data?.people ??
        data?.data?.people ??
        [];

      const total =
        data?.payload?.total_results ??
        data?.total_results;

      setSearchSummary(
        typeof total === "number"
          ? `Search completed. ${total.toLocaleString()} profiles found.`
          : `Search completed. ${people.length} profiles returned.`
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : "Something went wrong.";
      onSearchFailure(message);
      setError(
        message
      );
    } finally {
      setLoading(false);
    }
  }

  const set = updateValue;

  return (
    <form
      className="people-filters company-filters"
      onSubmit={handleSearch}
      onKeyDown={(event) => {
        if (
          event.key === "Enter" &&
          (event.target as HTMLElement).tagName !== "BUTTON"
        ) {
          event.preventDefault();
        }
      }}
    >
      <div className="company-filter-categories">
        {/* =========================================
            COMPANY FILTERS
        ========================================= */}

        <FilterCategory
          title="Company"
          count={21}
          open={openCompany}
          onToggle={() =>
            setOpenCompany((previous) => !previous)
          }
        >
          <ArrayField
            label="Company LinkedIn URL"
            name="linkedin-url"
            value={values.linkedin_url}
            onChange={(value: string) => set("linkedin_url", value)}
            placeholder="Enter URLs separated by commas"
          />

          <IncludeExcludeField
            label="Company name"
            name="name"
            values={values}
            setValue={set}
          />

          <ApiIncludeExcludeField
            label="Industry"
            name="industry"
            values={values}
            setValue={set}
            options={companyFilterOptions.industry}
            loading={loadingCompanyOptions}
          />

          <ApiIncludeExcludeField
            label="Company type"
            name="type"
            values={values}
            setValue={set}
            options={companyFilterOptions.type}
            loading={loadingCompanyOptions}
          />

          <ApiIncludeExcludeField
            label="Company MX"
            name="mx"
            values={values}
            setValue={set}
            options={companyFilterOptions.mx}
            loading={loadingCompanyOptions}
          />

          <MultiSelectField
            label="Employee range"
            id="company-employee-range"
            options={EMPLOYEE_RANGES}
            value={values.employee_range}
            onChange={(value: string) => set("employee_range", value)}
          />

          <RangeField
            label="Employee count"
            name="employee_count"
            values={values}
            setValue={set}
          />

          <div className="people-filter-field">
            <label
              className="people-filter-label"
              htmlFor="company-min-linkedin-followers"
            >
              Minimum LinkedIn followers
            </label>

            <TextInput
              id="company-min-linkedin-followers"
              type="number"
              value={values.min_linkedin_followers}
              onChange={(value: string) =>
                set("min_linkedin_followers", value)
              }
              placeholder="0"
            />
          </div>

          <RangeField
            label="Revenue (USD)"
            name="revenue"
            values={values}
            setValue={set}
          />

          <IncludeExcludeField
            label="NAICS codes"
            name="naics_code"
            values={values}
            setValue={set}
          />

          <IncludeExcludeField
            label="SIC codes"
            name="sic_code"
            values={values}
            setValue={set}
          />

          <RangeField
            label="Monthly web traffic"
            name="web_traffic"
            values={values}
            setValue={set}
          />

          <RangeField
            label="Monthly Google ad spend"
            name="ad_spend"
            values={values}
            setValue={set}
          />

          <RangeField
            label="Total funding (USD)"
            name="total_funding"
            values={values}
            setValue={set}
          />

          <RangeField
            label="Last funding amount (USD)"
            name="last_funding_amount"
            values={values}
            setValue={set}
          />

          <RangeField
            label="Last funding year"
            name="last_funding_year"
            values={values}
            setValue={set}
            year
          />

          <ApiIncludeExcludeField
            label="Last funding type"
            name="last_funding_type"
            values={values}
            setValue={set}
            options={companyFilterOptions.last_funding_type}
            loading={loadingCompanyOptions}
          />

          <IncludeExcludeField
            label="Lead investors"
            name="lead_investors"
            values={values}
            setValue={set}
          />

          <IncludeExcludeField
            label="Company keywords"
            name="keywords"
            values={values}
            setValue={set}
          />

          <RangeField
            label="Founded year"
            name="founded_year"
            values={values}
            setValue={set}
            year
          />

          <IncludeExcludeField
            label="HQ city"
            name="hq_city"
            values={values}
            setValue={set}
          />

          <IncludeExcludeField
            label="HQ state / province"
            name="hq_state"
            values={values}
            setValue={set}
          />

          <IncludeExcludeField
            label="HQ country code"
            name="hq_country_code"
            values={values}
            setValue={set}
          />

          <IncludeExcludeField
            label="HQ continent"
            name="hq_continent"
            values={values}
            setValue={set}
          />

          <IncludeExcludeField
            label="HQ sales region"
            name="hq_sales_region"
            values={values}
            setValue={set}
          />
        </FilterCategory>

        {/* =========================================
            PEOPLE FILTERS
        ========================================= */}

        <FilterCategory
          title="People"
          count={10}
          open={openPeople}
          onToggle={() =>
            setOpenPeople((previous) => !previous)
          }
        >
          <IncludeExcludeField
            label="Job title"
            name="job_title"
            values={values}
            setValue={set}
          placeholder="Include"
          />

          <div className="people-filter-field">
            <label className="people-filter-label">
              Include LinkedIn headline in job title search
            </label>

            <input
              type="checkbox"
              checked={
                values.job_title_include_linkedin_headline === "true"
              }
              onChange={(event) =>
                set(
                  "job_title_include_linkedin_headline",
                  String(event.target.checked)
                )
              }
            />
          </div>

          <IncludeExcludeField
            label="Job description"
            name="job_description"
            values={values}
            setValue={set}
            placeholder="Include"
            maxExclude={MAX_JOB_DESCRIPTION_EXCLUDE}
          />

          <MultiSelectField
            label="Job function"
            id="people-job-function"
            options={JOB_FUNCTIONS}
            value={values.job_function}
            onChange={(value: string) => set("job_function", value)}
          />

          <MultiSelectField
            label="Job level"
            id="people-job-level"
            options={JOB_LEVELS}
            value={values.job_level}
            onChange={(value: string) => set("job_level", value)}
          />

          <div className="people-filter-field">
            <label
              className="people-filter-label"
              htmlFor="people-min-connections"
            >
              Minimum LinkedIn connections
            </label>

            <TextInput
              id="people-min-connections"
              type="number"
              value={values.min_connections}
              onChange={(value: string) =>
                set("min_connections", value)
              }
              placeholder="0–500"
            />
          </div>

          <div className="people-filter-field">
            <label className="people-filter-label">
              Recent hire (last 90 days)
            </label>

            <input
              type="checkbox"
              checked={values.is_recent_hire === "true"}
              onChange={(event) =>
                set(
                  "is_recent_hire",
                  String(event.target.checked)
                )
              }
            />
          </div>

          <IncludeExcludeField
            label="Education"
            name="education"
            values={values}
            setValue={set}
            placeholder="Include"
          />

          <RangeField
            label="Education start year"
            name="education_start_year"
            values={values}
            setValue={set}
            year
          />

          <RangeField
            label="Education end year"
            name="education_end_year"
            values={values}
            setValue={set}
            year
          />

          

          <div className="people-filter-field">
  <label className="people-filter-label">
    Include active jobs
  </label>

  <input
    type="checkbox"
    checked={values.include_active_jobs === "true"}
    onChange={(event) =>
      set("include_active_jobs", String(event.target.checked))
    }
  />
</div>

<div className="people-filter-field">
  <label className="people-filter-label">
    Include past jobs
  </label>

  <input
    type="checkbox"
    checked={values.include_past_jobs === "true"}
    onChange={(event) =>
      set("include_past_jobs", String(event.target.checked))
    }
  />
</div>

{values.include_active_jobs !== "true" &&
  values.include_past_jobs !== "true" && (
    <p className="job-type-validation-error">
      You have to select at least one job type.
    </p>
  )}
        </FilterCategory>
      </div>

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

      <div className="people-filter-actions filter-search-actions">
        <button
          type="submit"
          className="search-button"
          disabled={loading}
        >
          {loading ? <BlueCircleLoader size={14} label="Searching profiles" /> : <><Search size={18} />Search</>}
        </button>
      </div>
    </form>
  );
}
