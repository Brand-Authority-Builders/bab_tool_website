
"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Search, ChevronDown } from "lucide-react";
import IncludeExcludeLayout from "./IncludeExcludeLayout";
import BlueCircleLoader from "@/components/common/BlueCircleLoader";

export type CompanyExcludeFilters = Record<string, string[]>;

export interface CompanySearchPayload {
  page: number;
  company: Record<string, any>;
}

interface CompanyFiltersProps {
  onSearch: (payload: CompanySearchPayload) => void;
  onExcludeFilters: (filters: CompanyExcludeFilters) => void;
  loading: boolean;
  error: string;
  onClear: () => void;
  clearFiltersRef: { current: () => void };
  restoredPayload?: CompanySearchPayload | null;
  restorationKey?: number;
}

type ValueFilterDefinition = {
  key: string;
  label: string;
  placeholder?: string;
};

type RangeFilterDefinition = {
  key: string;
  label: string;
  minPlaceholder: string;
  maxPlaceholder: string;
  min?: number;
  max?: number;
};

type CompanyApiFilterKey =
  | "industry"
  | "type"
  | "mx.provider"
  | "last_funding_type";

type ApiFilterOptions = {
  include: string[];
  exclude: string[];
  loading: boolean;
  error: string;
};

type ApiFilterResponse = {
  success?: boolean;
  data?: Array<{
    id?: number;
    name: string;
  }>;
};

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5001"
).replace(/\/+$/, "");

const companyApiFilterKeys: Partial<
  Record<string, CompanyApiFilterKey>
> = {
  industry: "industry",
  type: "type",
  "mx.provider": "mx.provider",
  last_funding_type: "last_funding_type",
};

const companyFilterEndpoints: Record<
  CompanyApiFilterKey,
  string
> = {
  industry: "/api/company-filters/industry",
  type: "/api/company-filters/type",
  "mx.provider": "/api/company-filters/mx",
  last_funding_type: "/api/company-filters/last-funding-type",
};

const initialApiOptions: Record<
  CompanyApiFilterKey,
  ApiFilterOptions
> = {
  industry: {
    include: [],
    exclude: [],
    loading: true,
    error: "",
  },
  type: {
    include: [],
    exclude: [],
    loading: true,
    error: "",
  },
  "mx.provider": {
    include: [],
    exclude: [],
    loading: true,
    error: "",
  },
  last_funding_type: {
    include: [],
    exclude: [],
    loading: true,
    error: "",
  },
};

const valueFilters: ValueFilterDefinition[] = [
  {
    key: "name",
    label: "Company Name",
    placeholder: "Google, Microsoft, Amazon",
  },
  {
    key: "industry",
    label: "Industry",
    placeholder: "Select industries",
  },
  {
    key: "type",
    label: "Company Type",
    placeholder: "Select company types",
  },
  {
    key: "naics_code",
    label: "NAICS Code",
    placeholder: "511210, 541511",
  },
  {
    key: "sic_code",
    label: "SIC Code",
    placeholder: "7372, 3571",
  },
  {
    key: "mx.provider",
    label: "MX Mail Provider",
    placeholder: "Select MX providers",
  },
  {
    key: "last_funding_type",
    label: "Last Funding Type",
    placeholder: "Select funding types",
  },
  {
    key: "lead_investors",
    label: "Lead Investors",
    placeholder: "Sequoia Capital, Accel",
  },
  {
    key: "keywords",
    label: "Keywords",
    placeholder: "Artificial Intelligence, Machine Learning",
  },
  {
    key: "hq.city",
    label: "HQ City",
    placeholder: "New York, London",
  },
  {
    key: "hq.state",
    label: "HQ State",
    placeholder: "California, Maharashtra",
  },
  {
    key: "hq.country_code",
    label: "HQ Country Code",
    placeholder: "US, IN, GB",
  },
  {
    key: "hq.continent",
    label: "HQ Continent",
    placeholder: "North America, Asia",
  },
  {
    key: "hq.sales_region",
    label: "HQ Sales Region",
    placeholder: "North America, EMEA, APAC",
  },
];

const rangeFilters: RangeFilterDefinition[] = [
  {
    key: "employee_count",
    label: "Employee Count",
    minPlaceholder: "Minimum employees",
    maxPlaceholder: "Maximum employees",
    min: 0,
    max: 1000000,
  },
  {
    key: "revenue",
    label: "Revenue (USD)",
    minPlaceholder: "Minimum revenue",
    maxPlaceholder: "Maximum revenue",
    min: 0,
    max: Number.MAX_SAFE_INTEGER,
  },
  {
    key: "web_traffic",
    label: "Monthly Web Traffic",
    minPlaceholder: "Minimum monthly visits",
    maxPlaceholder: "Maximum monthly visits",
    min: 0,
    max: 2147483647,
  },
  {
    key: "ad_spend",
    label: "Monthly Google Ad Spend",
    minPlaceholder: "Minimum spend",
    maxPlaceholder: "Maximum spend",
    min: 0,
    max: 1000000000000,
  },
  {
    key: "total_funding",
    label: "Total Funding (USD)",
    minPlaceholder: "Minimum funding",
    maxPlaceholder: "Maximum funding",
    min: 0,
    max: 1000000000000,
  },
  {
    key: "last_funding_amount",
    label: "Last Funding Amount (USD)",
    minPlaceholder: "Minimum amount",
    maxPlaceholder: "Maximum amount",
    min: 0,
    max: 1000000000000,
  },
  {
    key: "last_funding_year",
    label: "Last Funding Year",
    minPlaceholder: "From year",
    maxPlaceholder: "To year",
    min: 0,
    max: 2026,
  },
  {
    key: "founded_year",
    label: "Founded Year",
    minPlaceholder: "From year",
    maxPlaceholder: "To year",
    min: 0,
    max: 1000000000,
  },
];

const employeeRanges = [
  "1-10",
  "11-50",
  "51-200",
  "201-500",
  "501-1000",
  "1001-5000",
  "5001-10000",
  "10001+",
];

const categories = [
  {
    title: "Company Information",
    keys: [
      "name",
      "industry",
      "type",
      "founded_year",
      "hq.city",
      "hq.state",
      "hq.country_code",
      "hq.continent",
      "hq.sales_region",
    ],
  },
  {
    title: "Employees",
    keys: ["employee_range", "employee_count"],
  },
  {
    title: "Financials",
    keys: ["revenue", "ad_spend"],
  },
  {
    title: "Business Classification",
    keys: ["naics_code", "sic_code", "keywords"],
  },
  {
    title: "Online Presence",
    keys: ["min_linkedin_followers", "mx.provider", "web_traffic"],
  },
  {
    title: "Funding",
    keys: [
      "total_funding",
      "last_funding_amount",
      "last_funding_year",
      "last_funding_type",
      "lead_investors",
    ],
  },
];

function splitValues(value: string): string[] {
  return [
    ...new Set(
      value
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  ];
}

function filterValueKey(value: string) {
  return value.trim().toLocaleLowerCase();
}

function setNested(
  target: Record<string, any>,
  path: string,
  value: any,
) {
  const parts = path.split(".");
  let current = target;

  for (let index = 0; index < parts.length - 1; index += 1) {
    current[parts[index]] ??= {};
    current = current[parts[index]];
  }

  current[parts[parts.length - 1]] = value;
}

/**
 * Fetches Include or Exclude values from a Company Search filter API.
 * Expected response:
 * { success: true, data: [{ id: 1, name: "Example" }] }
 */
async function fetchCompanyFilterOptions(
  endpoint: string,
  filterType: "include" | "exclude",
): Promise<string[]> {
  const response = await fetch(
    `${API_BASE_URL}${endpoint}/${filterType}`,
    {
      method: "GET",
      cache: "no-store",
    },
  );

  if (!response.ok) {
    throw new Error(
      `Failed to load ${filterType} options (${response.status}).`,
    );
  }

  const result = (await response.json()) as ApiFilterResponse;

  if (result.success === false) {
    throw new Error(`Unable to load ${filterType} options.`);
  }

  if (!Array.isArray(result.data)) {
    throw new Error(
      `Invalid ${filterType} options response from the server.`,
    );
  }

  return result.data
    .map((item) => String(item.name ?? "").trim())
    .filter(Boolean);
}

function MultiValueInput({
  id,
  value,
  placeholder,
  options,
  optionsLoading = false,
  optionsError = "",
  excludedValues = [],
  tone,
  onChange,
}: {
  id: string;
  value: string;
  placeholder?: string;
  options?: string[];
  optionsLoading?: boolean;
  optionsError?: string;
  excludedValues?: string[];
  tone: "include" | "exclude";
  onChange: (value: string) => void;
}) {
  const [draft, setDraft] = useState("");

  const selected = splitValues(value);
  const selectedKeys = new Set(selected.map(filterValueKey));
  const excludedKeys = new Set(excludedValues.map(filterValueKey));

  function add(raw: string) {
    const additions = splitValues(raw).filter((item) => {
      const key = filterValueKey(item);

      return (
        !selectedKeys.has(key) &&
        !excludedKeys.has(key)
      );
    });

    const next = [...selected, ...additions];

    if (next.length > selected.length) {
      onChange(next.join(", "));
    }

    setDraft("");
  }

  return (
    <div className={options !== undefined ? "company-options-loading-wrap" : undefined}>
      {options !== undefined ? (
        <>
        <select
          id={id}
          className="people-filter-input"
          value=""
          disabled={
            optionsLoading ||
            !!optionsError ||
            options.length === 0
          }
          onChange={(event) => {
            if (event.target.value) {
              add(event.target.value);
            }
          }}
        >
          <option value="">
            {optionsLoading
              ? ""
              : optionsError
                ? "Unable to load options"
                : options.length === 0
                  ? "No options available"
                  : placeholder || "Select an option"}
          </option>

          {options
            .filter((option) => {
              const key = filterValueKey(option);

              return (
                !selectedKeys.has(key) &&
                !excludedKeys.has(key)
              );
            })
            .map((option) => (
              <option value={option} key={option}>
                {option}
              </option>
            ))}
        </select>
        {optionsLoading && <BlueCircleLoader size={10} label="Loading company filter options" className="company-filter-loading-circle" />}
        </>
      ) : (
        <input
          id={id}
          className="people-filter-input"
          type="text"
          value={draft}
          placeholder={
            placeholder || "Enter values and press Enter"
          }
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (
              event.key === "Enter" ||
              event.key === ","
            ) {
              event.preventDefault();
              add(draft);
            }
          }}
          onBlur={() => {
            if (draft.trim()) {
              add(draft);
            }
          }}
        />
      )}

      {selected.length > 0 && (
        <div className="people-filter-selected-values">
          {selected.map((item) => (
            <span
              className={`people-filter-value-chip company-filter-value-chip-${tone}`}
              key={item}
              title={item}
            >
              <span className="company-filter-value-text" title={item}>
                {item}
              </span>

              <button
                type="button"
                aria-label={`Remove ${item}`}
                onClick={() =>
                  onChange(
                    selected
                      .filter((value) => value !== item)
                      .join(", "),
                  )
                }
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

function RangeInput({
  value,
  definition,
  onChange,
}: {
  value: { min?: string; max?: string };
  definition: RangeFilterDefinition;
  onChange: (value: { min: string; max: string }) => void;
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
        type="number"
        min={definition.min}
        max={definition.max}
        placeholder={definition.minPlaceholder}
        value={value.min ?? ""}
        onChange={(event) =>
          onChange({
            min: event.target.value,
            max: value.max ?? "",
          })
        }
      />

      <input
        className="people-filter-input"
        type="number"
        min={definition.min}
        max={definition.max}
        placeholder={definition.maxPlaceholder}
        value={value.max ?? ""}
        onChange={(event) =>
          onChange({
            min: value.min ?? "",
            max: event.target.value,
          })
        }
      />
    </div>
  );
}

export default function CompanyFilters({
  onSearch,
  onExcludeFilters,
  loading,
  error,
  onClear,
  clearFiltersRef,
  restoredPayload,
  restorationKey,
}: CompanyFiltersProps) {
  const [values, setValues] = useState<Record<string, any>>(
    {},
  );

  const [apiOptions, setApiOptions] = useState<
    Record<CompanyApiFilterKey, ApiFilterOptions>
  >(initialApiOptions);

  const [openCategories, setOpenCategories] = useState<
    Record<string, boolean>
  >({
    "Company Information": true,
  });

  const [validationError, setValidationError] = useState("");

  useEffect(() => {
    if (!restoredPayload || restorationKey === undefined) return;
    const company = restoredPayload.company ?? {};
    const restored: Record<string, any> = {};
    const join = (value: unknown) => Array.isArray(value) ? value.filter((item) => typeof item === "string").join(", ") : "";
    for (const definition of valueFilters) {
      const path = definition.key.split(".");
      let filter: any = company;
      for (const key of path) filter = filter?.[key];
      restored[definition.key] = join(filter?.include);
      restored[`${definition.key}__exclude`] = join(filter?.exclude);
    }
    for (const definition of rangeFilters) {
      const range = company[definition.key];
      if (range && typeof range === "object") {
        restored[definition.key] = {
          min: range.min == null ? "" : String(range.min),
          max: range.max == null ? "" : String(range.max),
        };
      }
    }
    restored.employee_range = Array.isArray(company.employee_range) ? company.employee_range : [];
    restored.min_linkedin_followers = company.min_linkedin_followers == null ? "" : String(company.min_linkedin_followers);
    setValues(restored);
  }, [restoredPayload, restorationKey]);

  // Load all four global Company Search filter APIs.
  useEffect(() => {
    let cancelled = false;

    async function loadFilterOptions() {
      const filterKeys = Object.keys(
        companyFilterEndpoints,
      ) as CompanyApiFilterKey[];

      await Promise.all(
        filterKeys.map(async (filterKey) => {
          const endpoint = companyFilterEndpoints[filterKey];

          try {
            const [include, exclude] = await Promise.all([
              fetchCompanyFilterOptions(endpoint, "include"),
              fetchCompanyFilterOptions(endpoint, "exclude"),
            ]);

            if (cancelled) return;

            setApiOptions((previous) => ({
              ...previous,
              [filterKey]: {
                include,
                exclude,
                loading: false,
                error: "",
              },
            }));

            console.log(
              `Company filter options loaded: ${filterKey}`,
              {
                include: include.length,
                exclude: exclude.length,
              },
            );
          } catch (err) {
            if (cancelled) return;

            const message =
              err instanceof Error
                ? err.message
                : "Unable to load filter options.";

            setApiOptions((previous) => ({
              ...previous,
              [filterKey]: {
                include: [],
                exclude: [],
                loading: false,
                error: message,
              },
            }));

            console.error(
              `Company filter API error (${filterKey}):`,
              err,
            );
          }
        }),
      );
    }

    loadFilterOptions();

    return () => {
      cancelled = true;
    };
  }, []);

  function updateValue(key: string, value: any) {
    setValues((previous) => ({
      ...previous,
      [key]: value,
    }));

    setValidationError("");
  }

  function buildPayload(): CompanySearchPayload {
    const company: Record<string, any> = {};

    for (const definition of valueFilters) {
      const include = splitValues(
        String(values[definition.key] ?? ""),
      );

      const exclude = splitValues(
        String(values[`${definition.key}__exclude`] ?? ""),
      );

      if (!include.length && !exclude.length) continue;

      const filter: Record<string, string[]> = {};

      if (include.length) {
        filter.include = include;
      }

      if (exclude.length) {
        filter.exclude = exclude;
      }

      setNested(company, definition.key, filter);
    }

    if (
      Array.isArray(values.employee_range) &&
      values.employee_range.length
    ) {
      company.employee_range = values.employee_range;
    }

    for (const definition of rangeFilters) {
      const raw = values[definition.key] ?? {};

      const minText = String(raw.min ?? "").trim();
      const maxText = String(raw.max ?? "").trim();

      if (!minText && !maxText) continue;

      const min = minText ? Number(minText) : 0;
      const max = maxText ? Number(maxText) : 0;

      if (
        (minText && !Number.isFinite(min)) ||
        (maxText && !Number.isFinite(max))
      ) {
        throw new Error(
          `${definition.label}: enter valid numbers.`,
        );
      }

      if (
        minText &&
        (min < (definition.min ?? 0) ||
          min > (definition.max ?? Number.MAX_SAFE_INTEGER))
      ) {
        throw new Error(
          `${definition.label}: minimum is outside the allowed range.`,
        );
      }

      if (
        maxText &&
        (max < (definition.min ?? 0) ||
          max > (definition.max ?? Number.MAX_SAFE_INTEGER))
      ) {
        throw new Error(
          `${definition.label}: maximum is outside the allowed range.`,
        );
      }

      if (minText && maxText && min > max) {
        throw new Error(
          `${definition.label}: minimum cannot exceed maximum.`,
        );
      }

      company[definition.key] = { min, max };
    }

    const followers = String(
      values.min_linkedin_followers ?? "",
    ).trim();

    if (followers) {
      const number = Number(followers);

      if (
        !Number.isInteger(number) ||
        number < 0 ||
        number > 10000000
      ) {
        throw new Error(
          "LinkedIn followers must be a whole number between 0 and 10,000,000.",
        );
      }

      company.min_linkedin_followers = number;
    }

    return {
      page: 1,
      company,
    };
  }

  function getExcludeFilters(): CompanyExcludeFilters {
    const exclusions: CompanyExcludeFilters = {};

    for (const definition of valueFilters) {
      const excluded = splitValues(
        String(values[`${definition.key}__exclude`] ?? ""),
      );

      if (excluded.length) {
        exclusions[`company.${definition.key}`] = excluded;
      }
    }

    return exclusions;
  }

  function handleSearch(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    setValidationError("");

    try {
      const payload = buildPayload();

      console.log(
        "Company Search - request payload:",
        JSON.stringify(payload, null, 2),
      );

      onExcludeFilters(getExcludeFilters());
      onSearch(payload);
    } catch (err) {
      setValidationError(
        err instanceof Error
          ? err.message
          : "Unable to build company search filters.",
      );
    }
  }

  function clearFilters() {
    setValues({});
    setValidationError("");
    onExcludeFilters({});
    onClear();
  }

  useEffect(() => {
    clearFiltersRef.current = clearFilters;
    return () => {
      clearFiltersRef.current = () => {};
    };
  });

  function renderValueFilter(key: string) {
    const definition = valueFilters.find(
      (item) => item.key === key,
    );

    if (!definition) return null;

    const apiFilterKey = companyApiFilterKeys[key];

    const apiFilterState = apiFilterKey
      ? apiOptions[apiFilterKey]
      : undefined;

    // API-backed filters use their respective Include/Exclude options.
    // Other filters continue to use free-text inputs.
    const includeOptions = apiFilterState
      ? apiFilterState.include
      : undefined;

    const excludeOptions = apiFilterState
      ? apiFilterState.exclude
      : undefined;

    const includeValues = splitValues(
      String(values[key] ?? ""),
    );

    const excludeValues = splitValues(
      String(values[`${key}__exclude`] ?? ""),
    );

    return (
      <div className="people-filter-field" key={key}>
        <label className="people-filter-label">
          {definition.label}
        </label>

        <IncludeExcludeLayout
          hasExcludedValues={excludeValues.length > 0}
          label={definition.label}
          include={
            <div className="company-filter-value-group include-filter-control">
              <MultiValueInput
                id={`company-${key}-include`}
                value={includeValues.join(", ")}
                placeholder="Include"
                options={includeOptions}
                optionsLoading={apiFilterState?.loading ?? false}
                optionsError={apiFilterState?.error ?? ""}
                excludedValues={excludeValues}
                tone="include"
                onChange={(next) => updateValue(key, next)}
              />
            </div>
          }
          exclude={
            <div className="company-filter-value-group exclude-filter-control">
              <MultiValueInput
                id={`company-${key}-exclude`}
                value={excludeValues.join(", ")}
                placeholder="Exclude"
                options={excludeOptions}
                optionsLoading={apiFilterState?.loading ?? false}
                optionsError={apiFilterState?.error ?? ""}
                excludedValues={includeValues}
                tone="exclude"
                onChange={(next) =>
                  updateValue(`${key}__exclude`, next)
                }
              />
            </div>
          }
        />

        {apiFilterState?.error && (
          <p
            className="people-filter-error"
            role="alert"
          >
            {apiFilterState.error}
          </p>
        )}
      </div>
    );
  }

  return (
    <form
      className="people-filters company-filters"
      onSubmit={handleSearch}
    >
      <div className="company-filter-categories">
        {categories.map((category) => {
          const isOpen = !!openCategories[category.title];

          return (
            <div
              className={`company-filter-category ${
                isOpen ? "expanded" : ""
              }`}
              key={category.title}
            >
              <button
                type="button"
                className="company-filter-category-header"
                onClick={() =>
                  setOpenCategories((previous) => ({
                    ...previous,
                    [category.title]: !previous[category.title],
                  }))
                }
                aria-expanded={isOpen}
              >
                <div className="company-filter-category-info">
                  <span className="company-filter-category-title">
                    {category.title}
                  </span>
                </div>

                <div className="company-filter-category-right">
                  <span className="company-filter-category-count">
                    {category.keys.length}
                  </span>

                  <ChevronDown
                    size={18}
                    className={`company-filter-category-chevron ${
                      isOpen ? "rotated" : ""
                    }`}
                  />
                </div>
              </button>

              {isOpen && (
                <div className="company-filter-category-content">
                  {category.keys.map((key) => {
                    if (key === "employee_range") {
                      const selected: string[] =
                        values.employee_range ?? [];

                      return (
                        <div
                          className="people-filter-field"
                          key={key}
                        >
                          

                          <div className="company-multi-select-menu company-employee-range-options">
                            {employeeRanges.map((range) => (
                              <label
                                className="company-multi-select-option"
                                key={range}
                              >
                                <input
                                  type="checkbox"
                                  checked={selected.includes(range)}
                                  onChange={(event) =>
                                    updateValue(
                                      "employee_range",
                                      event.target.checked
                                        ? [...selected, range]
                                        : selected.filter(
                                            (item) => item !== range,
                                          ),
                                    )
                                  }
                                />

                                {range}
                              </label>
                            ))}
                          </div>
                        </div>
                      );
                    }

                    if (key === "min_linkedin_followers") {
                      return (
                        <div
                          className="people-filter-field"
                          key={key}
                        >
                          <label
                            className="people-filter-label"
                            htmlFor="company-min-linkedin-followers"
                          >
                            Minimum LinkedIn Followers
                          </label>

                          <input
                            id="company-min-linkedin-followers"
                            className="people-filter-input"
                            type="number"
                            min={0}
                            max={10000000}
                            value={
                              values.min_linkedin_followers ?? ""
                            }
                            placeholder="Minimum followers"
                            onChange={(event) =>
                              updateValue(
                                "min_linkedin_followers",
                                event.target.value,
                              )
                            }
                          />
                        </div>
                      );
                    }

                    const rangeDefinition = rangeFilters.find(
                      (item) => item.key === key,
                    );

                    if (rangeDefinition) {
                      return (
                        <div
                          className="people-filter-field"
                          key={key}
                        >
                          <label className="people-filter-label">
                            {rangeDefinition.label}
                          </label>

                          <RangeInput
                            definition={rangeDefinition}
                            value={values[key] ?? {}}
                            onChange={(next) =>
                              updateValue(key, next)
                            }
                          />
                        </div>
                      );
                    }

                    return renderValueFilter(key);
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {(validationError || error) && (
        <p
          className="people-filter-error"
          role="alert"
        >
          {validationError || error}
        </p>
      )}

      <div className="people-filter-actions filter-search-actions">
        <button
          type="submit"
          className="search-button"
          disabled={loading}
        >
          {loading ? <BlueCircleLoader size={14} label="Searching companies" /> : <><Search size={18} />Search</>}
        </button>
      </div>
    </form>
  );
}
