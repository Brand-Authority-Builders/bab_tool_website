
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";


import SavedListsView from "@/components/lists/SavedListsView";
import BlueCircleLoader from "@/components/common/BlueCircleLoader";
import Sidebar from "@/components/sidebar/Sidebar";
import FilterSidebar from "@/components/filters/FilterSidebar";

// import DashboardHeader from "@/components/header/DashboardHeader";

import { createClient } from "@/lib/supabase/client";
import { startBulkEnrichment } from "@/lib/bulkEnrichment";

import CompanyResults, {
  type CompanySearchResponse,
  type SelectedCompany,
} from "@/components/companies/CompanyResults";

import PeopleSearchLanding from "@/components/people/PeopleSearchLanding";

import PeopleResults, {
  type PeopleSearchResponse,
  type SelectedPeopleProfile,
  type BulkCreditEligibility,
} from "@/components/filters/PeopleResults";

import SavedListsModal, {
  type SavedList,
  type ContactSaveOption,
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
interface CreditBalances { emailCredits: number; phoneCredits: number; }

interface ApiResponse {
  success?: boolean;
  message?: string;
  code?: string;
  data?: any;
  [key: string]: any;
}

function getBackendUrl() {
  return (
    process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:5001"
  ).replace(/\/+$/, "");
}

function encodeSearchPayload(payload: unknown): string {
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);

  let binary = "";

  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });

  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function decodeSearchPayload(encoded: string): unknown {
  const base64 = encoded
    .replace(/-/g, "+")
    .replace(/_/g, "/");

  const padded = base64.padEnd(
    Math.ceil(base64.length / 4) * 4,
    "="
  );

  const binary = atob(padded);

  const bytes = Uint8Array.from(
    binary,
    (character) => character.charCodeAt(0)
  );

  return JSON.parse(new TextDecoder().decode(bytes));
}

function updateSearchUrl(
  searchType: "people" | "companies",
  payload: unknown | null
) {
  const url = new URL(window.location.href);

  if (!payload) {
    url.searchParams.delete("search");
    url.searchParams.delete("filters");
  } else {
    url.searchParams.set("search", searchType);
    url.searchParams.set(
      "filters",
      encodeSearchPayload(payload)
    );
  }

  window.history.replaceState({}, "", url.toString());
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



// ==========================================
// DASHBOARD COMPONENT
// ==========================================

export default function Dashboard() {

  const [creditBalances, setCreditBalances] = useState<CreditBalances | null>(null);

const [creditsLoading, setCreditsLoading] = useState(true);
const [creditsError, setCreditsError] = useState("");
  // ==========================================
  // NAVIGATION STATE
  // ==========================================

  const [sidebarCollapsed, setSidebarCollapsed] = useState(true);

  const [filtersCollapsed, setFiltersCollapsed] = useState(false);

  const [activeSection, setActiveSection] =
    useState<ActiveSection>("search");

  useEffect(() => {
    const requestedSection = new URLSearchParams(
      window.location.search
    ).get("section");
    if (requestedSection === "search" || requestedSection === "lists") {
      setActiveSection(requestedSection);
    }
  }, []);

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

  const getWorkspaceHeaders = useCallback(async (
    refreshSession = false
  ): Promise<HeadersInit> => {
    if (!workspaceId) {
      throw new Error(
        "Workspace is still initializing. Please try again."
      );
    }

    const supabase = createClient();

    const { data, error } = refreshSession
      ? await supabase.auth.refreshSession()
      : await supabase.auth.getSession();
    const session = data.session;

    if (error || !session?.access_token) {
      throw new Error("Your session has expired. Please sign in again.");
    }

    return {
      "Content-Type": "application/json",
      "X-Workspace-Id": workspaceId,
      Authorization: `Bearer ${session.access_token}`,
    };
  }, [workspaceId]);




  const fetchEnrichmentCredits = useCallback(async (): Promise<CreditBalances> => {
  if (!workspaceId) throw new Error("Workspace is still initializing. Please try again.");

  setCreditsLoading(true);
  setCreditsError("");

  try {
    const response = await fetch(
      `${getBackendUrl()}/api/enrichment/credits`,
      {
        method: "GET",
        headers: await getWorkspaceHeaders(),

        cache: "no-store",
      }
    );

    const result: unknown = await response.json().catch(() => null);

    if (!response.ok) {
      const message =
        result &&
        typeof result === "object" &&
        "message" in result &&
        typeof result.message === "string"
          ? result.message
          : "Unable to load credits.";

      throw new Error(message);
    }

    if (
      !result ||
      typeof result !== "object" ||
      !("success" in result) ||
      result.success !== true ||
      !("data" in result) ||
      !result.data ||
      typeof result.data !== "object"
    ) {
      throw new Error("Invalid credits response.");
    }

    const data = result.data as Record<string, unknown>;

    if (
      typeof data.emailCredits !== "number" ||
      !Number.isFinite(data.emailCredits) ||
      typeof data.phoneCredits !== "number" ||
      !Number.isFinite(data.phoneCredits)
    ) {
      throw new Error("Invalid credit balances received.");
    }

    const balances = {
      emailCredits: data.emailCredits,
      phoneCredits: data.phoneCredits,
    };
    setCreditBalances(balances);
    return balances;
  } catch (error) {
    console.error("Error fetching enrichment credits:", error);
    setCreditBalances(null);
    const message = error instanceof Error
        ? error.message
        : "Unable to load credits.";
    setCreditsError(message);
    throw new Error(message);
  } finally {
    setCreditsLoading(false);
  }
}, [workspaceId, getWorkspaceHeaders]);

  const validateBulkSelectionCredits = useCallback(async (requestedCount: number): Promise<BulkCreditEligibility> => {
    const balances = await fetchEnrichmentCredits();
    return {
      canSaveEmail: balances.emailCredits >= requestedCount,
      canSavePhone: balances.phoneCredits >= requestedCount,
      requestedCount,
    };
  }, [fetchEnrichmentCredits]);


useEffect(() => {
  if (workspaceId) {
    void fetchEnrichmentCredits().catch(() => undefined);
  }
}, [workspaceId, fetchEnrichmentCredits]);






  const handleRevealContact = useCallback(async (
    linkedinUrl: string,
    type: "email" | "phone",
    enrichmentId?: string
  ): Promise<string[] | { pending: true; enrichmentId: string; message?: string; status?: string } | void> => {
    const logPrefix = type === "phone" ? "[Phone Extraction]" : "[Email Extraction]";
    if (!linkedinUrl) throw new Error("A LinkedIn profile URL is required.");

    console.info(`${logPrefix} Button-triggered API request:`, {
      linkedinUrl,
      checkingExistingEnrichment: Boolean(enrichmentId),
      enrichmentId,
    });
    try {
      const requestBody = enrichmentId
        ? { linkedinUrl, enrichmentId }
        : { linkedinUrl };
      const response = await fetch(`${getBackendUrl()}/api/enrichment/fetch-${type}`, {
        method: "POST",
        headers: await getWorkspaceHeaders(),

        body: JSON.stringify(requestBody),
      });

      // Refresh credits only when starting a new enrichment.
// Do not refresh again when checking an existing enrichment ID.
if (!enrichmentId) {
  void fetchEnrichmentCredits().catch(() => undefined);
}
      const responseText = await response.text();
      let result: unknown;
      try {
        result = responseText ? JSON.parse(responseText) : null;
      } catch {
        result = responseText;
      }

      console.info(`${logPrefix} API response status:`, response.status, response.statusText);
      console.info(`${logPrefix} API response data:`, result);

      // if (
      //   response.status === 202 &&
      //   result && typeof result === "object" &&
      //   "enrichmentId" in result && typeof result.enrichmentId === "string"
      // ) {
      //   const pendingResult = result as {
      //     enrichmentId: string;
      //     status?: string;
      //     message?: string;
      //   };
      //   console.info(`${logPrefix} Enrichment pending:`, {
      //     enrichmentId: pendingResult.enrichmentId,
      //     status: pendingResult.status,
      //   });
      //   return {
      //     pending: true,
      //     enrichmentId: pendingResult.enrichmentId,
      //     status: pendingResult.status,
      //     message: pendingResult.message,
      //   };
      // }


      if (
  response.status === 202 &&
  result &&
  typeof result === "object" &&
  "enrichmentId" in result &&
  typeof result.enrichmentId === "string"
) {
  const pendingResult = result as {
    enrichmentId: string;
    status?: string;
    message?: string;
  };

  const currentStatus = pendingResult.status?.toUpperCase();

  // FAILED is a terminal state, not a pending state.
  if (
    currentStatus === "FAILED" ||
    currentStatus === "CANCELED" ||
    currentStatus === "CANCELLED"
  ) {
    console.info(`${logPrefix} Enrichment completed without a result.`, {
      enrichmentId: pendingResult.enrichmentId,
      status: currentStatus,
    });

    return [];
  }

  console.info(`${logPrefix} Enrichment still processing:`, {
    enrichmentId: pendingResult.enrichmentId,
    status: currentStatus,
  });

  return {
    pending: true,
    enrichmentId: pendingResult.enrichmentId,
    status: currentStatus,
    message: pendingResult.message,
  };
}


      if (!response.ok) {
  // Handle insufficient credits
  if (response.status === 402) {
    throw new Error(
      type === "email"
        ? "Not enough email credits. Please purchase additional credits to continue."
        : "Not enough phone credits. Please purchase additional credits to continue."
    );
  }

  const responseData =
  result && typeof result === "object"
    ? (result as Record<string, unknown>)
    : {};

const message =
  typeof responseData.message === "string"
    ? responseData.message
    : `${type === "phone" ? "Phone" : "Email"} extraction failed. Please try again.`;

const error = new Error(message) as Error & { code?: string };

if (typeof responseData.code === "string") {
  error.code = responseData.code;
}

throw error;
}
      if (!result || typeof result !== "object" || !("success" in result) || result.success !== true) {
        const message = result && typeof result === "object" && "message" in result && typeof result.message === "string"
          ? result.message
          : `The ${type} extraction response was empty or invalid.`;
        throw new Error(message);
      }

      // The backend forwards the enrichment provider body as `data` without
      // reshaping it, so inspect phone-named fields in that provider payload.
      const responseData = result as Record<string, unknown>;
      const resultEnrichmentId = typeof responseData.enrichmentId === "string" ? responseData.enrichmentId : undefined;
      const status = typeof responseData.status === "string" ? responseData.status : undefined;
      console.info(`${logPrefix} Enrichment ID and status:`, { enrichmentId: resultEnrichmentId, status });
      console.info(`${logPrefix} Status API profile result:`, {
        profileMatched: type === "phone" ? responseData.profileRecordFound === true : undefined,
        message: typeof responseData.message === "string" ? responseData.message : undefined,
      });

      const contactValues = type === "phone" ? responseData.phoneNumbers : responseData.emails;
      const extractedValues = Array.isArray(contactValues)
        ? Array.from(new Set(contactValues
            .filter((value): value is string => typeof value === "string")
            .map((value) => value.trim())
            .filter(Boolean)))
        : [];
      console.info(`${logPrefix} Extracted ${type === "phone" ? "phone number(s)" : "email address(es)"}:`, extractedValues);
      return extractedValues;
    } catch (error) {
      console.error(`${logPrefix} API request failed:`, {
        linkedinUrl,
        error,
        message: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
      });
      throw error;
    }
  }, [getWorkspaceHeaders, fetchEnrichmentCredits]);

  // ==========================================
  // SAVED LISTS STATE
  // ==========================================

  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [bulkSaveEligibility, setBulkSaveEligibility] = useState<BulkCreditEligibility | null>(null);

  const [selectedProfilesForSave, setSelectedProfilesForSave] =
    useState<SelectedPeopleProfile[]>([]);

  const [selectedCompaniesForSave, setSelectedCompaniesForSave] =
    useState<SelectedCompany[]>([]);

  const [saveType, setSaveType] =
    useState<"people" | "companies">("people");

  const [savedLists, setSavedLists] = useState<SavedList[]>([]);

  const [loadingSavedLists, setLoadingSavedLists] = useState(false);

  const [savingProfiles, setSavingProfiles] = useState(false);
  const saveOperationInProgress = useRef(false);

  const [savedListsError, setSavedListsError] = useState("");

  const [savedMessage, setSavedMessage] = useState("");
  useEffect(() => {
  if (!savedMessage) return;

  const timeoutId = setTimeout(() => {
    setSavedMessage("");
  }, 4000);

  return () => clearTimeout(timeoutId);
}, [savedMessage]);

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
  const message =
    result.data?.message ||
    result.data?.errors?.[0]?.message ||
    result.message ||
    `Request failed with status ${response.status}.`;

  const error = new Error(message) as Error & { code?: string };
  error.code = result.code;
  throw error;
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
      const requestLists = (headers: HeadersInit) => fetch(`${getBackendUrl()}/api/lists`, {
        method: "GET",
        headers,
        cache: "no-store",
      });
      let response = await requestLists(await getWorkspaceHeaders());

      // A page can remain open until its access token expires. Refresh it once
      // and retry so opening the save dialog does not fail on a stale token.
      if (response.status === 401) {
        response = await requestLists(await getWorkspaceHeaders(true));
      }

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
    profiles: SelectedPeopleProfile[], eligibility?: BulkCreditEligibility
  ) {
    if (!profiles.length) return;

    setSelectedCompaniesForSave([]);
    setSelectedProfilesForSave(profiles);
    setBulkSaveEligibility(eligibility ?? null);
    setSaveType("people");
    setSavedListsError("");
    setSavedMessage("");
    setSaveModalOpen(true);

    await fetchSavedLists();
  }

  async function handleOpenCompanySaveModal(
    companies: SelectedCompany[], eligibility?: BulkCreditEligibility
  ) {
    if (!companies.length) return;

    setSelectedProfilesForSave([]);
    setSelectedCompaniesForSave(companies);
    setBulkSaveEligibility(eligibility ?? null);
    setSaveType("companies");
    setSavedListsError("");
    setSavedMessage("");
    setSaveModalOpen(true);

    await fetchSavedLists();
  }

  // ==========================================
  // SAVE SELECTED ITEMS TO A LIST
  // ==========================================

  async function saveSelectedItemsToList(
    listId: string,
    contactOption?: ContactSaveOption
  ): Promise<ApiResponse> {
    const emailEnrichmentByProfileId = new Map<
      string,
      { enrichmentId: string; status: string }
    >();
    const phoneEnrichmentByProfileId = new Map<
      string,
      { enrichmentId: string; status: string }
    >();
    let bulkEnrichmentNotice = "";

    if (saveType === "people" && (contactOption === "email" || contactOption === "phone" || contactOption === "both")) {
      const selectedProfiles = selectedProfilesForSave;
      const enrichmentProfiles = selectedProfiles.map((selected) => ({
        profileId: selected.record_identifier,
        linkedinUrl: selected.linkedin_url?.trim() || "",
      }));
      if (!enrichmentProfiles.length || enrichmentProfiles.some((profile) => !profile.linkedinUrl)) {
        throw new Error("Every selected profile must have a LinkedIn URL to enrich contact information.");
      }

      const headers = await getWorkspaceHeaders();
      const startBulkEmail = () => startBulkEnrichment(
        "email", enrichmentProfiles, getBackendUrl(), headers, "[Bulk Email Enrichment]"
      );
      const startBulkPhone = () => startBulkEnrichment(
        "phone", enrichmentProfiles, getBackendUrl(), headers, "[Bulk Phone Enrichment]"
      );

      if (contactOption === "both") {
        const [emailResult, phoneResult] = await Promise.allSettled([
          startBulkEmail(),
          startBulkPhone(),
        ]);
        const outcomes: string[] = [];
        if (emailResult.status === "fulfilled") {
          emailResult.value.byProfileId.forEach((value, profileId) => emailEnrichmentByProfileId.set(profileId, value));
          if (emailEnrichmentByProfileId.size) outcomes.push("Email enrichment started");
          if (emailResult.value.failedProfileIds.length) outcomes.push("Email not found");
        } else {
          outcomes.push("Email not found");
        }
        if (phoneResult.status === "fulfilled") {
          phoneResult.value.byProfileId.forEach((value, profileId) => phoneEnrichmentByProfileId.set(profileId, value));
          if (phoneEnrichmentByProfileId.size) outcomes.push("Phone enrichment started");
          if (phoneResult.value.failedProfileIds.length) outcomes.push("Phone number not found");
        } else {
          outcomes.push("Phone number not found");
        }
        // Refresh credits if either bulk request succeeded.
  if (
    emailResult.status === "fulfilled" ||
    phoneResult.status === "fulfilled"
  ) {
        void fetchEnrichmentCredits().catch(() => undefined);
  }
        bulkEnrichmentNotice = outcomes.join(". ");
      } else if (contactOption === "email") {
  const result = await startBulkEmail();

  result.byProfileId.forEach((value, profileId) =>
    emailEnrichmentByProfileId.set(profileId, value)
  );

  if (result.failedProfileIds.length) bulkEnrichmentNotice = "Email not found";

  void fetchEnrichmentCredits().catch(() => undefined);
} else if (contactOption === "phone") {
  const result = await startBulkPhone();

  result.byProfileId.forEach((value, profileId) =>
    phoneEnrichmentByProfileId.set(profileId, value)
  );

  if (result.failedProfileIds.length) bulkEnrichmentNotice = "Phone number not found";

  void fetchEnrichmentCredits().catch(() => undefined);
}
    }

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
        : selectedProfilesForSave.map((selected) => {
            const profile: typeof selected.profile & {
              email_enrichment?: {
                enrichmentId: string;
                status: string;
                linkedinUrl: string;
                emails: string[];
                resultFetched: boolean;
                associationVerified: boolean;
              };
              phone_enrichment?: {
                enrichmentId: string;
                status: string;
                linkedinUrl: string;
                phoneNumbers: string[];
                resultFetched: boolean;
                associationVerified: boolean;
              };
            } = { ...selected.profile };
            const includeEmail = contactOption === "email" || contactOption === "both";
            const includePhone = contactOption === "phone" || contactOption === "both";

            if (profile.contact_availability) {
              profile.contact_availability = {
                ...profile.contact_availability,
                ...(includeEmail ? {} : { personal_email: false, work_email: false }),
                ...(includePhone ? {} : { phone: false }),
              };
            }

            if (profile.contact_info) {
              profile.contact_info = {
                ...profile.contact_info,
                ...(includeEmail ? {} : {
                  emails: [],
                  personal_emails: [],
                  work_emails: [],
                  work_email_status: {},
                }),
                ...(includePhone ? {} : { phones: [] }),
              };
            }

            const linkedinUrl = selected.linkedin_url?.trim() || "";
            const emailTask = emailEnrichmentByProfileId.get(selected.record_identifier);
            if (emailTask) {
              profile.linkedin_url = linkedinUrl;
              profile.email_enrichment = {
                enrichmentId: emailTask.enrichmentId,
                status: emailTask.status,
                linkedinUrl,
                emails: [],
                resultFetched: false,
                associationVerified: false,
              };
            }
            const phoneTask = phoneEnrichmentByProfileId.get(selected.record_identifier);
            if (phoneTask) {
              profile.linkedin_url = linkedinUrl;
              profile.phone_enrichment = {
                enrichmentId: phoneTask.enrichmentId,
                status: phoneTask.status,
                linkedinUrl,
                phoneNumbers: [],
                resultFetched: false,
                associationVerified: false,
              };
            }

            return {
              record_type: "person" as const,
              record_identifier: selected.record_identifier,
              linkedin_url: linkedinUrl || selected.linkedin_url,
              profile: profile as unknown as ProfileRecord,
            };
          })

    const response = await fetch(
      `${getBackendUrl()}/api/lists/${encodeURIComponent(listId)}/profiles`,
      {
        method: "POST",
        headers: await getWorkspaceHeaders(),
        body: JSON.stringify({ profiles }),
      }
    );

    const result = await readApiResponse(response);
    if (saveType === "people" && contactOption === "email") {
      console.info("[Bulk Email Enrichment] Profiles saved successfully:", {
        listId,
        count: profiles.length,
      });
    }
    if (saveType === "people" && contactOption === "phone") {
      console.info("[Bulk Phone Enrichment] Profiles saved successfully:", {
        listId,
        count: profiles.length,
      });
    }
    return { ...result, enrichmentNotice: bulkEnrichmentNotice };
  }

  // ==========================================
  // SAVE TO EXISTING LIST
  // ==========================================

  async function handleSaveToExistingList(
    listId: string,
    contactOption?: ContactSaveOption
  ) {
    const selectedCount =
      saveType === "companies"
        ? selectedCompaniesForSave.length
        : selectedProfilesForSave.length;

    if (!listId || !selectedCount || saveOperationInProgress.current) return;

    saveOperationInProgress.current = true;
    setSavingProfiles(true);
    setSavedListsError("");

    try {
      const result = await saveSelectedItemsToList(listId, contactOption);

      const savedCount =
        result.data?.saved_count ??
        result.saved_count ??
        selectedCount;

      const savedType = saveType;
      const enrichmentNotice = typeof result.enrichmentNotice === "string" && result.enrichmentNotice
        ? ` ${result.enrichmentNotice}.`
        : "";

      setSaveModalOpen(false);
      setBulkSaveEligibility(null);
      setSelectedProfilesForSave([]);
      setSelectedCompaniesForSave([]);
      setPendingCreatedList(null);
      setSelectionResetKey((previous) => previous + 1);

      setSavedMessage(
        `${savedCount} ${
          savedType === "companies" ? "company" : "profile"
        }(s) saved successfully.${enrichmentNotice}`
      );

      await fetchSavedLists();
    } catch (error) {
      setSavedListsError(
        error instanceof Error
          ? error.message
          : "Unable to save items to this list."
      );
    } finally {
      saveOperationInProgress.current = false;
      setSavingProfiles(false);
    }
  }

  // ==========================================
  // CREATE NEW LIST AND SAVE SELECTED ITEMS
  // ==========================================

  async function handleCreateListAndSave(
    name: string,
    contactOption?: ContactSaveOption
  ) {
    const trimmedName = name.trim();

    const selectedCount =
      saveType === "companies"
        ? selectedCompaniesForSave.length
        : selectedProfilesForSave.length;

    if (!trimmedName || !selectedCount || saveOperationInProgress.current) return;

    saveOperationInProgress.current = true;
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

      const saveResult = await saveSelectedItemsToList(newListId, contactOption);

      const savedCount =
        saveResult.data?.saved_count ??
        saveResult.saved_count ??
        selectedCount;

      const savedType = saveType;
      const enrichmentNotice = typeof saveResult.enrichmentNotice === "string" && saveResult.enrichmentNotice
        ? ` ${saveResult.enrichmentNotice}.`
        : "";

      setSaveModalOpen(false);
      setBulkSaveEligibility(null);
      setSelectedProfilesForSave([]);
      setSelectedCompaniesForSave([]);
      setPendingCreatedList(null);
      setSelectionResetKey((previous) => previous + 1);

      setSavedMessage(
        `${savedCount} ${
          savedType === "companies" ? "company" : "profile"
        }(s) saved to "${trimmedName}".${enrichmentNotice}`
      );

      await fetchSavedLists();
    } catch (error) {
      setSavedListsError(
        error instanceof Error
          ? error.message
          : "Unable to create the list and save items."
      );
    } finally {
      saveOperationInProgress.current = false;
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
  const [peopleFreeSearchLimitExceeded, setPeopleFreeSearchLimitExceeded] =
    useState(false);
  const [restoredPeoplePayload, setRestoredPeoplePayload] = useState<PeopleSearchPayload | null>(null);
  const [restoredCompanyPayload, setRestoredCompanyPayload] = useState<CompanySearchPayload | null>(null);
  const [restorationKey, setRestorationKey] = useState(0);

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
    setPeopleFreeSearchLimitExceeded(false);
  }

  function handlePeopleSearchPayload(
  payload: PeopleSearchPayload
) {
  updateSearchUrl(
  Object.keys(payload).length > 0 ? "people" : "people",
  Object.keys(payload).length > 0 ? payload : null
);
  setSelectedProfilesForSave([]);
  setSelectedCompaniesForSave([]);
  setBulkSaveEligibility(null);
  setSelectionResetKey((previous) => previous + 1);
  setPeoplePayload(payload);
  setPeopleResults(null);
  setPeopleError("");
  setPeopleFreeSearchLimitExceeded(false);
  setPeopleLoading(true);
  setHasSearched(true);
}

  function handlePeopleSearchError(code: string | null) {
    setPeopleFreeSearchLimitExceeded(
      code === "FREE_SEARCH_LIMIT_EXCEEDED"
    );
  }

  function handlePeopleSearchFailure(message: string, code?: string) {
    setPeopleError(message);
    setPeopleResults(null);
    setPeopleLoading(false);
    setHasSearched(true);
    if (code) setPeopleFreeSearchLimitExceeded(code === "FREE_SEARCH_LIMIT_EXCEEDED");
  }

  // ==========================================
  // PEOPLE SEARCH API - SALESHANDY
  // ==========================================

  
  async function searchPeople(
  payload: PeopleSearchPayload,
  cursor: string | null
) {
  if (cursor === null) {
    setSelectedProfilesForSave([]);
    setSelectedCompaniesForSave([]);
    setBulkSaveEligibility(null);
    setSelectionResetKey((previous) => previous + 1);
  }
  setPeopleLoading(true);
  setPeopleError("");
  setPeopleFreeSearchLimitExceeded(false);
  setPeopleResults(null);
  setPeoplePayload(payload);
  setHasSearched(true);

  try {
    const peopleFilters = (payload.people ?? {}) as {
  include_active_jobs?: boolean;
  include_past_jobs?: boolean;
};

const includeActive = peopleFilters.include_active_jobs === true;
const includePast = peopleFilters.include_past_jobs === true;

    const safePayload = {
      ...payload,
      people: {
        ...peopleFilters,
        ...(!includeActive && !includePast
          ? { include_active_jobs: true }
          : {}),
      },
      max_results: payload.max_results ?? 25,
      cursor,
    };

    console.log("BLITZ PEOPLE PAGINATION REQUEST:", safePayload);

    const response = await fetch(
      `${getBackendUrl()}/api/people/search`,
      {
        method: "POST",
        headers: await getWorkspaceHeaders(),


        body: JSON.stringify(safePayload),
      }
    );

    const result = await readApiResponse(response);

    console.log("BLITZ PEOPLE PAGINATION RESPONSE:", result);

    const blitzData = result.data ?? result;

    if (!Array.isArray(blitzData.results)) {
      console.error("Unexpected Blitz response:", result);

      throw new Error(
        "The API response did not contain valid Blitz people results."
      );
    }

    setPeopleResults(result as PeopleSearchResponse);
    setPeoplePayload(payload);
    setHasSearched(true);

  } catch (error) {
    const code = error instanceof Error ? (error as Error & { code?: string }).code : undefined;
    setPeopleResults(null);
    setHasSearched(true);
    setPeopleFreeSearchLimitExceeded(code === "FREE_SEARCH_LIMIT_EXCEEDED");
    setPeopleError(
      error instanceof Error
        ? error.message
        : "Something went wrong while searching people."
    );

    console.error("Blitz people search error:", error);

  } finally {
    setPeopleLoading(false);
  }
}

  function handlePeoplePageChange(cursor: string | null) {
    if (!peoplePayload) return;

    searchPeople(peoplePayload, cursor);
  }

  async function fetchPeopleProfilesByLimit(
  maxResults: number
): Promise<PeopleSearchResponse> {
  if (!peoplePayload) {
    throw new Error("Please perform a people search first.");
  }

  const peopleFilters = (peoplePayload.people ?? {}) as {
    include_active_jobs?: boolean;
    include_past_jobs?: boolean;
  };

  const includeActive = peopleFilters.include_active_jobs === true;
  const includePast = peopleFilters.include_past_jobs === true;

  const safePayload = {
    ...peoplePayload,
    people: {
      ...peopleFilters,
      ...(!includeActive && !includePast
        ? { include_active_jobs: true }
        : {}),
    },
    max_results: maxResults,
    cursor: null,
  };

  const response = await fetch(
    `${getBackendUrl()}/api/people/search`,
    {
      method: "POST",
      headers: await getWorkspaceHeaders(),

      body: JSON.stringify(safePayload),
    }
  );

  const result = await readApiResponse(response);
  const blitzData = result.data ?? result;

  if (!Array.isArray(blitzData.results)) {
    throw new Error(
      "The API response did not contain valid people results."
    );
  }

  return result as PeopleSearchResponse;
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
  const [companyFreeSearchLimitExceeded, setCompanyFreeSearchLimitExceeded] =
    useState(false);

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

  // ==========================================
  // COMPANY SEARCH API - BLITZ
  // ==========================================

  async function searchCompanies(
    payload: CompanySearchPayload,
    cursor: string | null = null
  ) {
    if (cursor === null) {
      setSelectedProfilesForSave([]);
      setSelectedCompaniesForSave([]);
      setBulkSaveEligibility(null);
      setSelectionResetKey((previous) => previous + 1);
    }
    setCompanyLoading(true);
    setCompanyError("");
    setCompanyFreeSearchLimitExceeded(false);
    setCompanyResults(null);
    setCompanyPayload(payload);
    setCompanyHasSearched(true);

    try {
      const safePayload = {
        company: payload.company,
        max_results: 25,
        ...(cursor ? { cursor } : {}),
      };

      console.log("BLITZ COMPANY SEARCH REQUEST:", safePayload);

      const response = await fetch(
        `${getBackendUrl()}/api/companies/search`,
        {
          method: "POST",
          headers: await getWorkspaceHeaders(),

          body: JSON.stringify(safePayload),
        }
      );

      const result = await readApiResponse(response);

      console.log("BLITZ COMPANY SEARCH RESPONSE:", result);

      const blitzData = result.data ?? result;

      if (!Array.isArray(blitzData.results)) {
        console.error("Unexpected Blitz company response:", result);

        throw new Error(
          "The API response did not contain valid Blitz company results."
        );
      }

      setCompanyResults(blitzData as CompanySearchResponse);
      setCompanyPayload(payload);
      setCompanyHasSearched(true);
    } catch (error) {
      const isFreeSearchLimitExceeded =
        error instanceof Error &&
        (error as Error & { code?: string }).code ===
          "FREE_SEARCH_LIMIT_EXCEEDED";
      setCompanyFreeSearchLimitExceeded(isFreeSearchLimitExceeded);
      if (isFreeSearchLimitExceeded) {
        setCompanyResults(null);
      }
      setCompanyResults(null);
      setCompanyHasSearched(true);
      setCompanyError(
        error instanceof Error
          ? error.message
          : "Something went wrong while searching companies."
      );

      console.error("Blitz company search error:", error);
    } finally {
      setCompanyLoading(false);
    }
  }

  function handleCompanySearch(payload: CompanySearchPayload) {
  updateSearchUrl("companies", payload);

  setActiveTab("Companies");

  searchCompanies(payload, null);
}

  function handleCompanyPageChange(cursor: string | null) {
    if (!companyPayload) return;

    searchCompanies(companyPayload, cursor);
  }

  async function fetchCompanyProfilesByLimit(maxResults: number): Promise<CompanySearchResponse> {
    if (!companyPayload) throw new Error("Please perform a company search first.");
    const response = await fetch(`${getBackendUrl()}/api/companies/search`, {
      method: "POST",
      headers: await getWorkspaceHeaders(),

      body: JSON.stringify({ company: companyPayload.company, max_results: maxResults, cursor: null }),
    });
    const result = await readApiResponse(response);
    const blitzData = result.data ?? result;
    if (!Array.isArray(blitzData.results)) throw new Error("The API response did not contain valid company results.");
    return blitzData as CompanySearchResponse;
  }

  function clearCompanySearch() {
    updateSearchUrl("companies", null);
    setCompanyResults(null);
    setCompanyPayload(null);
    setCompanyError("");
    setCompanyFreeSearchLimitExceeded(false);
    setCompanyHasSearched(false);
    setSelectedProfilesForSave([]);
    setSelectedCompaniesForSave([]);
    setBulkSaveEligibility(null);
    setSelectionResetKey((previous) => previous + 1);
    companyExcludeFiltersRef.current = {};
  }

  // ==========================================
// RESTORE SEARCH FROM URL
// ==========================================

const searchRestoredFromUrl = useRef(false);

useEffect(() => {
  if (!workspaceId || searchRestoredFromUrl.current) return;

  const params = new URLSearchParams(window.location.search);

  const searchType = params.get("search");
  const encodedFilters = params.get("filters");

  if (!searchType && !encodedFilters) {
    return;
  }

  if (!encodedFilters || (searchType !== "people" && searchType !== "companies")) {
    const message = "This shared search URL is missing valid search filters.";
    if (searchType === "companies") {
      setActiveTab("Companies");
      setCompanyError(message);
      setCompanyHasSearched(true);
    } else {
      setPeopleError(message);
      setHasSearched(true);
    }
    searchRestoredFromUrl.current = true;
    return;
  }

  try {
    const decoded = decodeSearchPayload(encodedFilters);

    if (
      !decoded ||
      typeof decoded !== "object" ||
      Array.isArray(decoded)
    ) {
      throw new Error("Invalid search filters in URL.");
    }

    const inspectKeys = (value: unknown) => {
      if (!value || typeof value !== "object") return;
      for (const [key, child] of Object.entries(value)) {
        if (/(token|password|secret|authorization|api[_-]?key|credential)/i.test(key)) {
          throw new Error("Shared search URL contains unsupported sensitive data.");
        }
        inspectKeys(child);
      }
    };
    inspectKeys(decoded);

    if (searchType === "people") {
      const payload = decoded as PeopleSearchPayload;
      if (!payload.people || typeof payload.people !== "object" || Array.isArray(payload.people) || !payload.company || typeof payload.company !== "object" || Array.isArray(payload.company)) {
        throw new Error("Invalid people filters in URL.");
      }

      searchRestoredFromUrl.current = true;
      setRestorationKey((previous) => previous + 1);
      setRestoredPeoplePayload(payload);
      setRestoredCompanyPayload(null);

      setActiveTab("People");

      setPeoplePayload(payload);

      searchPeople(payload, null);
    }

    if (searchType === "companies") {
      const decodedPayload = decoded as {
        page?: number;
        company?: Record<string, any>;
      };

      if (
        !decodedPayload.company ||
        typeof decodedPayload.company !== "object"
      ) {
        throw new Error("Invalid company filters in URL.");
      }

      searchRestoredFromUrl.current = true;

      const payload: CompanySearchPayload = {
        page: decodedPayload.page ?? 1,
        company: decodedPayload.company,
      };

      setRestorationKey((previous) => previous + 1);
      setRestoredCompanyPayload(payload);
      setRestoredPeoplePayload(null);

      setActiveTab("Companies");

      setCompanyPayload(payload);

      searchCompanies(payload, null);
    }
  } catch (error) {
    console.error("Unable to restore search from URL:", error);
    const message = error instanceof Error ? error.message : "Unable to restore search from URL.";
    if (searchType === "companies") {
      setActiveTab("Companies");
      setCompanyError(message);
      setCompanyHasSearched(true);
    } else {
      setActiveTab("People");
      setPeopleError(message);
      setHasSearched(true);
    }
    searchRestoredFromUrl.current = true;
  }
}, [workspaceId]);

  // ==========================================
  // DASHBOARD UI
  // ==========================================

  return (
    <>
      <style jsx>{`
        /* Main dashboard layout */
        .dashboard {
          display: flex;
          width: 100%;
          height: 100vh;
          min-height: 0;
          overflow: hidden;
          background: #ffffff;
        }

        /* Main content area */
        .dashboard-main {
          display: flex;
          flex: 1;
          min-width: 0;
          height: 100%;
          position: relative;
          overflow: hidden;
          background: #ffffff;
        }

        /* Saved lists page */
        .dashboard-main-lists {
          display: block;
          overflow-y: auto;
        }

        .filter-wrapper {
  flex: 0 0 300px;
  width: 300px;
  min-width: 300px;
  max-width: 300px;

  height: 100%;
  min-height: 0;

  position: relative;
  overflow: hidden;
  box-sizing: border-box;

  transition:
    width 0.25s ease,
    min-width 0.25s ease,
    flex-basis 0.25s ease;
}

.filter-wrapper.filters-collapsed {
  flex: 0 0 0;
  width: 0;
  min-width: 0;
  max-width: 0;
  padding: 0;
  border: none;
  overflow: hidden;
}

        /* Results section */
        .results-section {
          flex: 1;
          min-width: 0;
          height: 100%;
          overflow-x: hidden;
          overflow-y: auto;
          position: relative;
          background: #ffffff;
        }

        /* Saved lists results */
        .saved-lists-results {
          width: 100%;
          height: 100%;
          overflow-y: auto;
        }

        /* People search error */
        .people-filter-error {
          margin: 16px;
          padding: 12px 16px;
          border: 1px solid #fecaca;
          border-radius: 8px;
          background: #fef2f2;
          color: #b91c1c;
          font-size: 13px;
        }

        /* Success notification */
        .saved-success-message {
          position: fixed;
          right: 24px;
          bottom: 24px;
          z-index: 1000;

          display: flex;
          align-items: center;
          gap: 16px;

          padding: 12px 16px;
          border: 1px solid #bbf7d0;
          border-radius: 8px;
          background: #f0fdf4;
          color: #166534;
          font-size: 13px;
          font-weight: 500;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
        }

        .saved-success-message button {
          border: none;
          background: transparent;
          color: #166534;
          font-size: 20px;
          cursor: pointer;
          line-height: 1;
        }

        /* Responsive layout */
        @media (max-width: 768px) {
          .filter-wrapper {
            width: 280px;
            min-width: 280px;
            max-width: 280px;
            flex-basis: 280px;
          }

          .filter-wrapper.filters-collapsed {
            width: 0;
            min-width: 0;
            max-width: 0;
            flex-basis: 0;
          }

          .saved-success-message {
            right: 12px;
            bottom: 12px;
            left: 12px;
          }
        }


        .credits-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  width: 100%;
  padding: 14px 22px;

  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 10px;
  box-sizing: border-box;
}

.credits-header-title {
  font-size: 14px;
  font-weight: 600;
  color: #1f2937;
}

.credits-header-items {
  display: flex;
  align-items: center;
  gap: 24px;
}

.credits-header-item {
  display: flex;
  align-items: center;
  gap: 9px;
}

.credits-header-label {
  font-size: 13px;
  color: #64748b;
}

.credits-header-value {
  font-size: 15px;
  font-weight: 700;
  color: #111827;
}

.credits-header-divider {
  height: 24px;
  width: 1px;
  background: #e5e7eb;
}

.credits-header-error {
  font-size: 12px;
  color: #dc2626;
}

@media (max-width: 640px) {
  .credits-header {
    align-items: flex-start;
    flex-direction: column;
    gap: 12px;
  }

  .credits-header-items {
    width: 100%;
    justify-content: space-between;
    gap: 12px;
  }
}

      `}</style>

      <div className="dashboard">
        <Sidebar
          collapsed={sidebarCollapsed}
          onToggle={() => setSidebarCollapsed(false)}
          onCollapse={() => setSidebarCollapsed(true)}
          activeSection={activeSection}
          onSectionChange={setActiveSection}
        />

        <main
  className={`dashboard-main ${
    activeSection === "lists" ? "dashboard-main-lists" : ""
  } ${filtersCollapsed ? "filters-is-collapsed" : ""}`}
>
          {activeSection === "search" ? (
            <>
              {/* FILTER SIDEBAR */}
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
                  onPeopleSearchError={handlePeopleSearchError}
                  onPeopleSearchFailure={handlePeopleSearchFailure}
                  onPeopleExcludeFilters={handlePeopleExcludeFilters}
                  onCompanySearch={handleCompanySearch}
                  onCompanyExcludeFilters={handleCompanyExcludeFilters}
                  companyLoading={companyLoading}
                  companyError={companyError}
                  onClearCompany={clearCompanySearch}
                  restoredPeoplePayload={restoredPeoplePayload}
                  restoredCompanyPayload={restoredCompanyPayload}
                  restorationKey={restorationKey}
                />
              </div>

              {/* FILTER COLLAPSE / EXPAND BUTTON */}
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
                {filtersCollapsed ? (
                  <ChevronRight size={18} />
                ) : (
                  <ChevronLeft size={18} />
                )}
              </button>

              {/* RESULTS */}
              <section className="results-section">

                {/* Credits Header */}
<div className="credits-header">
  <div className="credits-header-title">
  {activeTab === "People" ? "People Search" : "Company Search"}
</div>



  <div className="credits-header-items">
    <div className="credits-header-item">
      <span className="credits-header-label">
        Email Credits
      </span>

      <span className="credits-header-value">
  {creditsLoading ? (
    <BlueCircleLoader size={12} label="Loading email credits" />
  ) : creditBalances ? (
    creditBalances.emailCredits
  ) : (
    "--"
  )}
</span>
    </div>

    <div className="credits-header-divider" />

    <div className="credits-header-item">
      <span className="credits-header-label">
        Phone Credits
      </span>

      <span className="credits-header-value">
  {creditsLoading ? (
    <BlueCircleLoader size={12} label="Loading phone credits" />
  ) : creditBalances ? (
    creditBalances.phoneCredits
  ) : (
    "--"
  )}
</span>
    </div>
  </div>

  {creditsError && (
    <span className="credits-header-error">
      {creditsError}
    </span>
  )}
</div>


                {activeTab === "People" ? (
                  peopleFreeSearchLimitExceeded ? (
                    <section className="people-results">
                      <div className="people-results-state" role="alert">
                        <p>You don't have any credits. Please add credits.</p>
                      </div>
                    </section>
                  ) : hasSearched ? (
                    <>
                      {peopleError && (
                        <p className="people-filter-error" role="alert">
                          {peopleError}
                        </p>
                      )}

                      {/* <PeopleResults
                        data={peopleResults}
                        loading={peopleLoading}
                        onPageChange={handlePeoplePageChange}
                        onRevealContact={handleRevealContact}
                        onSaveSelected={handleOpenSaveModal}
                        selectionResetKey={selectionResetKey}
                      /> */}

                      <PeopleResults
  data={peopleResults}
  loading={peopleLoading}
  onPageChange={handlePeoplePageChange}
  onFetchProfilesByLimit={fetchPeopleProfilesByLimit}
  onValidateBulkSelection={validateBulkSelectionCredits}
  onRevealContact={handleRevealContact}
  onSaveSelected={handleOpenSaveModal}
  selectedProfiles={selectedProfilesForSave}
  onSelectedProfilesChange={setSelectedProfilesForSave}
  selectionResetKey={selectionResetKey}
  emailCredits={creditBalances?.emailCredits ?? null}
  phoneCredits={creditBalances?.phoneCredits ?? null}
/>

                    </>
                  ) : (
                    <PeopleSearchLanding />
                  )
                ) : (
                  <CompanyResults
  data={companyHasSearched ? companyResults : null}
  loading={companyLoading}
  error={companyError}
  freeSearchLimitExceeded={companyFreeSearchLimitExceeded}
  onPageChange={handleCompanyPageChange}
  onFetchCompaniesByLimit={fetchCompanyProfilesByLimit}
  onValidateBulkSelection={validateBulkSelectionCredits}
  onSaveSelected={handleOpenCompanySaveModal}
  selectedCompanies={selectedCompaniesForSave}
  onSelectedCompaniesChange={setSelectedCompaniesForSave}
  selectionResetKey={selectionResetKey}
  emailCredits={creditBalances?.emailCredits ?? null}
  phoneCredits={creditBalances?.phoneCredits ?? null}
  onRevealContact={handleRevealContact}
/>
                )}
              </section>
            </>
          ) : (
            /* SAVED LISTS */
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
            fixedContactOption={bulkSaveEligibility && bulkSaveEligibility.canSaveEmail !== bulkSaveEligibility.canSavePhone ? (bulkSaveEligibility.canSaveEmail ? "email" : "phone") : undefined}
            canSaveEmail={bulkSaveEligibility?.canSaveEmail}
            canSavePhone={bulkSaveEligibility?.canSavePhone}
            open={saveModalOpen}
            lists={savedLists}
            selectedCount={
              saveType === "companies"
                ? selectedCompaniesForSave.length
                : selectedProfilesForSave.length
            }
            isCompanySave={saveType === "companies"}
            loadingLists={loadingSavedLists}
            saving={savingProfiles}
            error={savedListsError}
            onClose={() => {
              if (!savingProfiles) {
                setSaveModalOpen(false);
                setBulkSaveEligibility(null);
                setSavedListsError("");
              }
            }}
            onSaveExisting={handleSaveToExistingList}
            onCreateAndSave={handleCreateListAndSave}
          />
        </main>
      </div>
    </>
  );

}
