
"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import SavedListsView from "@/components/lists/SavedListsView";
import Sidebar from "@/components/sidebar/Sidebar";
import FilterSidebar from "@/components/filters/FilterSidebar";

// import DashboardHeader from "@/components/header/DashboardHeader";

import { createClient } from "@/lib/supabase/client";

import CompanyResults, {
  type CompanySearchResponse,
  type SelectedCompany,
} from "@/components/companies/CompanyResults";

import PeopleSearchLanding from "@/components/people/PeopleSearchLanding";

import PeopleResults, {
  type PeopleSearchResponse,
  type SelectedPeopleProfile,
} from "@/components/filters/PeopleResults";

import SavedListsModal, {
  type SavedList,
} from "@/components/filters/SavedListsModal";

import type {
  PeopleSearchPayload,
  PeopleExcludeFilters,
} from "@/components/filters/PeopleFilters";

import type {
  CompanySearchPayload,
  CompanyExcludeFilters,
} from "@/components/filters/CompanyFilters";

// ==========================================
// TYPES
// ==========================================

type ProfileRecord = Record<string, unknown>;

type ActiveSection = "search" | "lists";

interface ApiResponse {
  success?: boolean;
  message?: string;
  data?: any;
  [key: string]: any;
}

function getBackendUrl() {
  return (
    process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:5001"
  ).replace(/\/+$/, "");
}

// ==========================================
// SHARED NORMALIZATION
// ==========================================

function normalize(value: unknown): string {
  if (value === null || value === undefined) return "";

  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return String(value).toLowerCase().trim();
  }

  if (Array.isArray(value)) {
    return value.map(normalize).join(" ");
  }

  if (typeof value === "object") {
    return Object.values(value as ProfileRecord)
      .map(normalize)
      .join(" ");
  }

  return "";
}

// ==========================================
// COMPANY EXCLUSION HELPERS
// ==========================================

function getCompanyValues(
  company: ProfileRecord,
  filterKey: string
): string[] {
  const values: Record<string, unknown[]> = {
    name: [company.name],
    domain: [company.domain],
    size: [company.size],
    location: [
      company.location,
      company.country,
      company.headquarter,
    ],
    industry: [company.industry],
    technologies: Array.isArray(company.technologies)
      ? company.technologies
      : [],
  };

  return (values[filterKey] ?? [])
    .map(normalize)
    .filter(Boolean);
}

function parseRevenue(value: unknown): number | null {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }

  if (typeof value !== "string" || !value.trim()) return null;

  const cleaned = value
    .replace(/,/g, "")
    .replace(/usd/gi, "")
    .replace(/[$€£]/g, "")
    .trim()
    .toLowerCase();

  const match = cleaned.match(/^(-?\d+(?:\.\d+)?)\s*([kmb])?$/);

  if (!match) return null;

  const amount = Number(match[1]);

  if (!Number.isFinite(amount)) return null;

  const multiplier =
    match[2] === "k"
      ? 1_000
      : match[2] === "m"
        ? 1_000_000
        : match[2] === "b"
          ? 1_000_000_000
          : 1;

  return amount * multiplier;
}

function parseSelectedRange(
  selectedValue: string
): { min: number; max: number } | null {
  const parts = selectedValue.split(":");

  if (parts.length !== 2) return null;

  const min = parts[0].trim()
    ? Number(parts[0])
    : Number.NEGATIVE_INFINITY;

  const max = parts[1].trim()
    ? Number(parts[1])
    : Number.POSITIVE_INFINITY;

  if (Number.isNaN(min) || Number.isNaN(max) || min > max) {
    return null;
  }

  return { min, max };
}

function matchesRevenueExclusion(
  company: ProfileRecord,
  selectedValues: string[]
): boolean {
  const revenue = parseRevenue(company.revenue);

  if (revenue === null) return false;

  return selectedValues.some((selectedValue) => {
    const range = parseSelectedRange(selectedValue);

    return !!range && revenue >= range.min && revenue <= range.max;
  });
}

function matchesFoundedYearExclusion(
  company: ProfileRecord,
  selectedValues: string[]
): boolean {
  const foundedValue = company.founded_at;

  if (foundedValue === null || foundedValue === undefined) {
    return false;
  }

  const yearMatch = String(foundedValue).match(/\b(19|20)\d{2}\b/);

  if (!yearMatch) return false;

  const foundedYear = Number(yearMatch[0]);

  return selectedValues.some((selectedValue) => {
    const range = parseSelectedRange(selectedValue);

    return (
      !!range &&
      foundedYear >= range.min &&
      foundedYear <= range.max
    );
  });
}

function matchesHeadquarterExclusion(
  company: ProfileRecord
): boolean {
  const headquarter = company.headquarter;

  if (typeof headquarter === "boolean") return headquarter;

  if (headquarter && typeof headquarter === "object") {
    const record = headquarter as ProfileRecord;

    const explicitFlag =
      record.is_headquarter ?? record.isHeadquarter;

    if (typeof explicitFlag === "boolean") return explicitFlag;
  }

  return false;
}

function matchesCompanyExclusion(
  company: ProfileRecord,
  filterKey: string,
  selectedValues: string[]
): boolean {
  if (!Array.isArray(selectedValues) || !selectedValues.length) {
    return false;
  }

  if (filterKey === "revenue") {
    return matchesRevenueExclusion(company, selectedValues);
  }

  if (filterKey === "founded_at") {
    return matchesFoundedYearExclusion(company, selectedValues);
  }

  if (filterKey === "hq_only") {
    return (
      selectedValues.includes("true") &&
      matchesHeadquarterExclusion(company)
    );
  }

  const companyValues = getCompanyValues(company, filterKey);

  if (!companyValues.length) return false;

  const normalizedSelections = selectedValues
    .map(normalize)
    .filter(Boolean);

  return normalizedSelections.some((selectedValue) =>
    companyValues.some((companyValue) =>
      companyValue.includes(selectedValue)
    )
  );
}

function applyCompanyExclusions(
  data: CompanySearchResponse,
  exclusions: CompanyExcludeFilters
): CompanySearchResponse {
  if (
    !Array.isArray(data.companies) ||
    Object.keys(exclusions).length === 0
  ) {
    return data;
  }

  const filteredCompanies = data.companies.filter((company) => {
    if (!company || typeof company !== "object") return true;

    const companyRecord = company as unknown as ProfileRecord;

    return !Object.entries(exclusions).some(
      ([filterKey, selectedValues]) =>
        matchesCompanyExclusion(
          companyRecord,
          filterKey,
          selectedValues
        )
    );
  });

  return {
    ...data,
    companies: filteredCompanies,
  };
}

// ==========================================
// DASHBOARD COMPONENT
// ==========================================

export default function Dashboard() {
  // ==========================================
  // NAVIGATION STATE
  // ==========================================

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const [filtersCollapsed, setFiltersCollapsed] = useState(false);

  const [activeSection, setActiveSection] =
    useState<ActiveSection>("search");

  const [activeTab, setActiveTab] =
    useState<"People" | "Companies">("People");

  // ==========================================
  // WORKSPACE
  // ==========================================

  const [workspaceId, setWorkspaceId] = useState("");

  useEffect(() => {
    let id = localStorage.getItem("bab_workspace_id");

    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem("bab_workspace_id", id);
    }

    setWorkspaceId(id);
  }, []);

  const getWorkspaceHeaders = useCallback(async (): Promise<HeadersInit> => {
    if (!workspaceId) {
      throw new Error(
        "Workspace is still initializing. Please try again."
      );
    }

    const supabase = createClient();

    const {
      data: { session },
      error,
    } = await supabase.auth.getSession();

    if (error || !session?.access_token) {
      throw new Error("Your session has expired. Please sign in again.");
    }

    return {
      "Content-Type": "application/json",
      "X-Workspace-Id": workspaceId,
      Authorization: `Bearer ${session.access_token}`,
    };
  }, [workspaceId]);

  // ==========================================
  // SAVED LISTS STATE
  // ==========================================

  const [saveModalOpen, setSaveModalOpen] = useState(false);

  const [selectedProfilesForSave, setSelectedProfilesForSave] =
    useState<SelectedPeopleProfile[]>([]);

  const [selectedCompaniesForSave, setSelectedCompaniesForSave] =
    useState<SelectedCompany[]>([]);

  const [saveType, setSaveType] =
    useState<"people" | "companies">("people");

  const [savedLists, setSavedLists] = useState<SavedList[]>([]);

  const [loadingSavedLists, setLoadingSavedLists] = useState(false);

  const [savingProfiles, setSavingProfiles] = useState(false);

  const [savedListsError, setSavedListsError] = useState("");

  const [savedMessage, setSavedMessage] = useState("");

  const [selectionResetKey, setSelectionResetKey] = useState(0);

  const [pendingCreatedList, setPendingCreatedList] =
    useState<{ id: string; name: string } | null>(null);

  // ==========================================
  // API RESPONSE HELPER
  // ==========================================

  async function readApiResponse(
    response: Response
  ): Promise<ApiResponse> {
    const result = await response.json().catch(() => ({}));

    if (!response.ok || result.success === false) {
      throw new Error(
        result.message ||
          `Request failed with status ${response.status}.`
      );
    }

    return result;
  }

  // ==========================================
  // FETCH SAVED LISTS
  // ==========================================

  const fetchSavedLists = useCallback(async () => {
    if (!workspaceId) return;

    setLoadingSavedLists(true);
    setSavedListsError("");

    try {
      const response = await fetch(`${getBackendUrl()}/api/lists`, {
        method: "GET",
        headers: await getWorkspaceHeaders(),
        cache: "no-store",
      });

      const result = await readApiResponse(response);

      const lists = Array.isArray(result.data)
        ? result.data
        : Array.isArray(result.lists)
          ? result.lists
          : Array.isArray(result.data?.lists)
            ? result.data.lists
            : [];

      setSavedLists(lists);
    } catch (error) {
      setSavedListsError(
        error instanceof Error
          ? error.message
          : "Unable to load saved lists."
      );

      setSavedLists([]);
    } finally {
      setLoadingSavedLists(false);
    }
  }, [workspaceId, getWorkspaceHeaders]);

  useEffect(() => {
    if (activeSection === "lists" && workspaceId) {
      fetchSavedLists();
    }
  }, [activeSection, workspaceId, fetchSavedLists]);

  // ==========================================
  // OPEN SAVE MODAL
  // ==========================================

  async function handleOpenSaveModal(
    profiles: SelectedPeopleProfile[]
  ) {
    if (!profiles.length) return;

    setSelectedCompaniesForSave([]);
    setSelectedProfilesForSave(profiles);
    setSaveType("people");
    setSavedListsError("");
    setSavedMessage("");
    setSaveModalOpen(true);

    await fetchSavedLists();
  }

  async function handleOpenCompanySaveModal(
    companies: SelectedCompany[]
  ) {
    if (!companies.length) return;

    setSelectedProfilesForSave([]);
    setSelectedCompaniesForSave(companies);
    setSaveType("companies");
    setSavedListsError("");
    setSavedMessage("");
    setSaveModalOpen(true);

    await fetchSavedLists();
  }

  // ==========================================
  // SAVE SELECTED ITEMS TO A LIST
  // ==========================================

  async function saveSelectedItemsToList(listId: string) {
    const profiles =
      saveType === "companies"
        ? selectedCompaniesForSave.map((selected) => {
            const profile = selected.profile as unknown as ProfileRecord;

            const identifier =
              profile.linkedin_company_id ??
              profile.id ??
              profile.url ??
              profile.linkedin_url ??
              profile.domain ??
              profile.website ??
              selected.linkedin_url;

            if (
              identifier === null ||
              identifier === undefined ||
              !String(identifier).trim()
            ) {
              throw new Error(
                `Unable to identify company "${String(
                  profile.name ?? "Unknown"
                )}".`
              );
            }

            return {
              record_type: "company" as const,
              record_identifier: String(identifier),
              profile,
            };
          })
        : selectedProfilesForSave.map((selected) => ({
  record_type: "person" as const,
  record_identifier: selected.record_identifier,
  linkedin_url: selected.linkedin_url,
  profile: selected.profile as unknown as ProfileRecord,
}))

    const response = await fetch(
      `${getBackendUrl()}/api/lists/${encodeURIComponent(listId)}/profiles`,
      {
        method: "POST",
        headers: await getWorkspaceHeaders(),
        body: JSON.stringify({ profiles }),
      }
    );

    return readApiResponse(response);
  }

  // ==========================================
  // SAVE TO EXISTING LIST
  // ==========================================

  async function handleSaveToExistingList(listId: string) {
    const selectedCount =
      saveType === "companies"
        ? selectedCompaniesForSave.length
        : selectedProfilesForSave.length;

    if (!listId || !selectedCount) return;

    setSavingProfiles(true);
    setSavedListsError("");

    try {
      const result = await saveSelectedItemsToList(listId);

      const savedCount =
        result.data?.saved_count ??
        result.saved_count ??
        selectedCount;

      const savedType = saveType;

      setSaveModalOpen(false);
      setSelectedProfilesForSave([]);
      setSelectedCompaniesForSave([]);
      setPendingCreatedList(null);
      setSelectionResetKey((previous) => previous + 1);

      setSavedMessage(
        `${savedCount} ${
          savedType === "companies" ? "company" : "profile"
        }(s) saved successfully.`
      );

      await fetchSavedLists();
    } catch (error) {
      setSavedListsError(
        error instanceof Error
          ? error.message
          : "Unable to save items to this list."
      );
    } finally {
      setSavingProfiles(false);
    }
  }

  // ==========================================
  // CREATE NEW LIST AND SAVE SELECTED ITEMS
  // ==========================================

  async function handleCreateListAndSave(name: string) {
    const trimmedName = name.trim();

    const selectedCount =
      saveType === "companies"
        ? selectedCompaniesForSave.length
        : selectedProfilesForSave.length;

    if (!trimmedName || !selectedCount) return;

    setSavingProfiles(true);
    setSavedListsError("");

    try {
      let newListId: string;

      if (
        pendingCreatedList &&
        pendingCreatedList.name.toLowerCase() ===
          trimmedName.toLowerCase()
      ) {
        newListId = pendingCreatedList.id;
      } else {
        const createResponse = await fetch(
          `${getBackendUrl()}/api/lists`,
          {
            method: "POST",
            headers: await getWorkspaceHeaders(),
            body: JSON.stringify({ name: trimmedName }),
          }
        );

        const createResult = await readApiResponse(createResponse);

        const createdList =
          createResult.data?.list ??
          createResult.data ??
          createResult.list ??
          createResult;

        newListId = createdList?.id;

        if (!newListId) {
          throw new Error(
            "The list was created, but the API did not return its ID."
          );
        }

        setPendingCreatedList({
          id: newListId,
          name: trimmedName,
        });
      }

      const saveResult = await saveSelectedItemsToList(newListId);

      const savedCount =
        saveResult.data?.saved_count ??
        saveResult.saved_count ??
        selectedCount;

      const savedType = saveType;

      setSaveModalOpen(false);
      setSelectedProfilesForSave([]);
      setSelectedCompaniesForSave([]);
      setPendingCreatedList(null);
      setSelectionResetKey((previous) => previous + 1);

      setSavedMessage(
        `${savedCount} ${
          savedType === "companies" ? "company" : "profile"
        }(s) saved to "${trimmedName}".`
      );

      await fetchSavedLists();
    } catch (error) {
      setSavedListsError(
        error instanceof Error
          ? error.message
          : "Unable to create the list and save items."
      );
    } finally {
      setSavingProfiles(false);
    }
  }

  // ==========================================
  // PEOPLE STATE
  // ==========================================

  const [hasSearched, setHasSearched] = useState(false);

  const [peopleResults, setPeopleResults] =
    useState<PeopleSearchResponse | null>(null);

  const [peoplePayload, setPeoplePayload] =
    useState<PeopleSearchPayload | null>(null);

  const [peopleLoading, setPeopleLoading] = useState(false);

  const [peopleError, setPeopleError] = useState("");

  // ADDED: Store People exclusion filters
  const peopleExcludeFiltersRef = useRef<PeopleExcludeFilters>({});

  // ADDED: Handle People exclusion filters from FilterSidebar
  function handlePeopleExcludeFilters(filters: PeopleExcludeFilters) {
    peopleExcludeFiltersRef.current = filters;
  }

  function handlePeopleResults(results: PeopleSearchResponse) {
    setPeopleResults(results);
    setHasSearched(true);
    setPeopleLoading(false);
    setPeopleError("");
  }

  function handlePeopleSearchPayload(
    payload: PeopleSearchPayload
  ) {
    setPeoplePayload(payload);
  }

  // ==========================================
  // PEOPLE SEARCH API - SALESHANDY
  // ==========================================

  async function searchPeople(
    payload: PeopleSearchPayload,
    page: number
  ) {
    setPeopleLoading(true);
    setPeopleError("");

    try {
      const response = await fetch(
        `${getBackendUrl()}/api/people/search`,
        {
          method: "POST",
          headers: await getWorkspaceHeaders(),
          body: JSON.stringify({
            ...payload,
            page,
          }),
        }
      );

      const result = await readApiResponse(response);

      console.log("Saleshandy People Search API response:", result);

      const saleshandyData = result.data ?? result;

      if (
        !saleshandyData ||
        !saleshandyData.payload ||
        !Array.isArray(saleshandyData.payload.people)
      ) {
        console.error("Unexpected Saleshandy response:", saleshandyData);

        throw new Error(
          "The API response did not contain valid Saleshandy people results."
        );
      }

      setPeopleResults(saleshandyData as PeopleSearchResponse);
      setPeoplePayload(payload);
      setHasSearched(true);
    } catch (error) {
      setPeopleError(
        error instanceof Error
          ? error.message
          : "Something went wrong while searching people."
      );

      console.error("Saleshandy people search error:", error);
    } finally {
      setPeopleLoading(false);
    }
  }

  function handlePeoplePageChange(page: number) {
    if (!peoplePayload) return;

    searchPeople(peoplePayload, page);
  }

  // ==========================================
  // COMPANY STATE
  // ==========================================

  const [companyResults, setCompanyResults] =
    useState<CompanySearchResponse | null>(null);

  const [companyPayload, setCompanyPayload] =
    useState<CompanySearchPayload | null>(null);

  const [companyLoading, setCompanyLoading] = useState(false);

  const [companyError, setCompanyError] = useState("");

  const [companyHasSearched, setCompanyHasSearched] =
    useState(false);

  const companyExcludeFiltersRef =
    useRef<CompanyExcludeFilters>({});

  function handleCompanyExcludeFilters(
    filters: CompanyExcludeFilters
  ) {
    companyExcludeFiltersRef.current = filters;
  }

  // ==========================================
  // COMPANY SEARCH API
  // ==========================================

  async function searchCompanies(payload: CompanySearchPayload) {
  setCompanyLoading(true);
  setCompanyError("");

  try {
    const response = await fetch(
      `${getBackendUrl()}/api/companies/search`,
      {
        method: "POST",
        headers: await getWorkspaceHeaders(),
        body: JSON.stringify(payload),
      }
    );

    const result = await readApiResponse(response);

    console.log("Saleshandy Company Search API response:", result);

    const saleshandyData = result.data ?? result;

    if (!Array.isArray(saleshandyData.companies)) {
      console.error(
        "Unexpected Saleshandy company response:",
        saleshandyData
      );

      throw new Error(
        "The API response did not contain valid Saleshandy company results."
      );
    }

    const filteredResults = applyCompanyExclusions(
      saleshandyData as CompanySearchResponse,
      companyExcludeFiltersRef.current
    );

    setCompanyResults(filteredResults);
    setCompanyPayload(payload);
    setCompanyHasSearched(true);
  } catch (error) {
    setCompanyError(
      error instanceof Error
        ? error.message
        : "Something went wrong while searching companies."
    );

    console.error("Saleshandy company search error:", error);
  } finally {
    setCompanyLoading(false);
  }
}

  function handleCompanySearch(payload: CompanySearchPayload) {
    searchCompanies(payload);
  }

  function handleCompanyPageChange(page: number) {
    if (!companyPayload) return;

    searchCompanies({
      ...companyPayload,
      page,
    });
  }

  function clearCompanySearch() {
    setCompanyResults(null);
    setCompanyPayload(null);
    setCompanyError("");
    setCompanyHasSearched(false);
    companyExcludeFiltersRef.current = {};
  }

  // ==========================================
  // DASHBOARD UI
  // ==========================================

  return (
    <div className="dashboard">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggle={() =>
          setSidebarCollapsed((previous) => !previous)
        }
        activeSection={activeSection}
        onSectionChange={setActiveSection}
      />

      <main
        className={`dashboard-main ${
          activeSection === "lists" ? "dashboard-main-lists" : ""
        }`}
      >
        {activeSection === "search" ? (
          <>
            <div
              className={`filter-wrapper ${
                filtersCollapsed ? "filters-collapsed" : ""
              }`}
            >
              <FilterSidebar
                activeTab={activeTab}
                onTabChange={setActiveTab}
                onPeopleResults={handlePeopleResults}
                onPeopleSearchPayload={handlePeopleSearchPayload}
                onPeopleExcludeFilters={handlePeopleExcludeFilters}
                onCompanySearch={handleCompanySearch}
                onCompanyExcludeFilters={handleCompanyExcludeFilters}
                companyLoading={companyLoading}
                companyError={companyError}
                onClearCompany={clearCompanySearch}
              />

              <button
                type="button"
                className="filter-collapse-toggle"
                onClick={() =>
                  setFiltersCollapsed((previous) => !previous)
                }
                aria-label={
                  filtersCollapsed ? "Expand filters" : "Collapse filters"
                }
                title={
                  filtersCollapsed ? "Expand filters" : "Collapse filters"
                }
              >
                {filtersCollapsed ? "›" : "‹"}
              </button>
            </div>

            <section className="results-section">
              {activeTab === "People" ? (
                hasSearched ? (
                  <>
                    {peopleError && (
                      <p
                        className="people-filter-error"
                        role="alert"
                      >
                        {peopleError}
                      </p>
                    )}

                    <PeopleResults
                      data={peopleResults}
                      loading={peopleLoading}
                      onPageChange={handlePeoplePageChange}
                      onSaveSelected={handleOpenSaveModal}
                      selectionResetKey={selectionResetKey}
                    />
                  </>
                ) : (
                  <PeopleSearchLanding />
                )
              ) : (
                <>
                  {/* <DashboardHeader /> */}

                  <CompanyResults
                    data={companyHasSearched ? companyResults : null}
                    loading={companyLoading}
                    error={companyError}
                    onPageChange={handleCompanyPageChange}
                    onSaveSelected={handleOpenCompanySaveModal}
                    selectionResetKey={selectionResetKey}
                  />
                </>
              )}
            </section>
          </>
        ) : (
          <section className="results-section saved-lists-results">
            <SavedListsView
              lists={savedLists}
              loading={loadingSavedLists}
              error={savedListsError}
              backendUrl={getBackendUrl()}
              workspaceId={workspaceId}
              onRefresh={fetchSavedLists}
            />
          </section>
        )}

        {/* SAVED LISTS SUCCESS MESSAGE */}
        {savedMessage && (
          <div
            role="status"
            className="saved-success-message"
          >
            <span>{savedMessage}</span>

            <button
              type="button"
              onClick={() => setSavedMessage("")}
              aria-label="Dismiss notification"
            >
              ×
            </button>
          </div>
        )}

        {/* SAVED LISTS MODAL */}
        <SavedListsModal
          open={saveModalOpen}
          lists={savedLists}
          selectedCount={
            saveType === "companies"
              ? selectedCompaniesForSave.length
              : selectedProfilesForSave.length
          }
          loadingLists={loadingSavedLists}
          saving={savingProfiles}
          error={savedListsError}
          onClose={() => {
            if (!savingProfiles) {
              setSaveModalOpen(false);
              setSavedListsError("");
            }
          }}
          onSaveExisting={handleSaveToExistingList}
          onCreateAndSave={handleCreateListAndSave}
        />
      </main>
    </div>
  );
}
