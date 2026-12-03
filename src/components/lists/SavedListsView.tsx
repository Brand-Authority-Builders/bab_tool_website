
"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import CopyContactButton from "@/components/common/CopyContactButton";
import { startBulkEnrichment } from "@/lib/bulkEnrichment";
import {
  Trash2,
  X,
  ArrowLeft,
  Folder,
  Users,
  UserRound,
  Building2,
  RefreshCw,
  Search,
  ExternalLink,
  MapPin,
  BriefcaseBusiness,
  Check,
  Download,
  Link2,
  Mail,
  Phone,
  ChevronDown,
} from "lucide-react";
import BlueCircleLoader from "@/components/common/BlueCircleLoader";

// ==========================================
// TYPES
// ==========================================

export interface SavedListItem {
  id: string;
  name: string;
  profile_count?: number;
  created_at?: string;
  updated_at?: string;
  last_updated?: string;
  created_by?: string;
  sharing?: string;
}

interface SavedRecord {
  id?: string;
  record_type?: "person" | "company";
  record_identifier?: string;
  display_name?: string;
  linkedin_company_id?: number | string;
  company_domain?: string;
  industry?: string;
  country?: string;
  employee_count?: number;
  revenue?: number;
  linkedin_url?: string;
  full_name?: string;
  profile_data?: Record<string, any> | string;
  [key: string]: any;
}

type SavedEmailState = {
  state: "loading" | "pending" | "retrying" | "complete" | "not_found";
  emails: string[];
};

type SavedPhoneState = {
  state: "loading" | "pending" | "retrying" | "complete" | "not_found";
  phoneNumbers: string[];
};

const STATUS_INITIAL_RETRY_DELAY_MS = 2_000;
const STATUS_MAX_RETRY_DELAY_MS = 30_000;
const STATUS_REQUEST_TIMEOUT_MS = 20_000;

class RetryableStatusRequestError extends Error {
  constructor(message: string, readonly httpStatus?: number) {
    super(message);
    this.name = "RetryableStatusRequestError";
  }
}

function getStatusRetryDelay(retryCount: number): number {
  return Math.min(STATUS_INITIAL_RETRY_DELAY_MS * (2 ** retryCount), STATUS_MAX_RETRY_DELAY_MS);
}

function waitForStatusRetry(delayMs: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve();
      return;
    }
    const finish = () => {
      window.clearTimeout(timer);
      signal.removeEventListener("abort", finish);
      resolve();
    };
    const timer = window.setTimeout(finish, delayMs);
    signal.addEventListener("abort", finish, { once: true });
  });
}

async function requestEnrichmentStatus(
  backendUrl: string,
  enrichmentId: string,
  headers: HeadersInit,
  parentSignal: AbortSignal
): Promise<{ response: Response; data: unknown }> {
  const requestController = new AbortController();
  let timedOut = false;
  const abortWithParent = () => requestController.abort();
  parentSignal.addEventListener("abort", abortWithParent, { once: true });
  const timeout = window.setTimeout(() => {
    timedOut = true;
    requestController.abort();
  }, STATUS_REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(
      `${backendUrl.replace(/\/+$/, "")}/api/enrichment/status/${encodeURIComponent(enrichmentId)}`,
      { method: "GET", headers, cache: "no-store", signal: requestController.signal }
    );
    if ([408, 429, 500, 502, 503, 504].includes(response.status)) {
      throw new RetryableStatusRequestError(`Retryable status API response (HTTP ${response.status}).`, response.status);
    }
    if (!response.ok) {
      const data = await response.json().catch(() => null);
      return { response, data };
    }
    try {
      return { response, data: await response.json() as unknown };
    } catch {
      throw new RetryableStatusRequestError("Status API response could not be parsed.", response.status);
    }
  } catch (error) {
    if (error instanceof RetryableStatusRequestError) throw error;
    if (parentSignal.aborted) throw error;
    throw new RetryableStatusRequestError(
      timedOut ? "Status API request timed out." : "Status API network request failed."
    );
  } finally {
    window.clearTimeout(timeout);
    parentSignal.removeEventListener("abort", abortWithParent);
  }
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function getEmailStatusData(response: unknown): Record<string, unknown> | null {
  const root = asRecord(response);
  return asRecord(root?.data) ?? root;
}

function mergeContactStrings(existing: unknown, incoming: string[], type: "email" | "phone"): string[] {
  const previous = Array.isArray(existing)
    ? existing.filter((value): value is string => typeof value === "string" && Boolean(value.trim()))
    : [];
  const values = [...previous, ...incoming].map((value) => value.trim()).filter(Boolean);
  return Array.from(new Map(values.map((value) => [
    type === "email" ? value.toLowerCase() : value.replace(/\D/g, ""),
    value,
  ])).values());
}

function findStatusValue(value: unknown): string | null {
  if (Array.isArray(value)) {
    for (const entry of value) {
      const status = findStatusValue(entry);
      if (status) return status;
    }
    return null;
  }
  const object = asRecord(value);
  if (!object) return null;
  if (typeof object.status === "string") return object.status;
  for (const child of Object.values(object)) {
    const status = findStatusValue(child);
    if (status) return status;
  }
  return null;
}

function getSavedLinkedInUrl(record: SavedRecord) {
  const profile = getProfileData(record);
  const metadata = profile.email_enrichment;
  return metadata?.linkedinUrl || record.linkedin_url || profile.linkedin_url ||
    (profile.li_vanity ? `https://www.linkedin.com/in/${profile.li_vanity}` : "") ||
    record.record_identifier || "";
}

function getSavedPhoneLinkedInUrl(record: SavedRecord) {
  const profile = getProfileData(record);
  const metadata = profile.phone_enrichment;
  return metadata?.linkedinUrl || record.linkedin_url || profile.linkedin_url ||
    (profile.li_vanity ? `https://www.linkedin.com/in/${profile.li_vanity}` : "") ||
    record.record_identifier || "";
}

function extractEmailsFromStatus(data: Record<string, unknown>): string[] {
  const result = asRecord(data.result) ?? {};
  const rawProfile = asRecord(result.rawProfile) ?? {};
  const getList = (value: unknown) => Array.isArray(value) ? value : [];
  const getEntryEmail = (entry: unknown) => asRecord(entry)?.email;
  const entries: unknown[] = [
    result.email,
    ...getList(result.allEmails).map(getEntryEmail),
    ...getList(rawProfile.emails),
    ...getList(rawProfile.work_emails),
    ...getList(rawProfile.personal_emails),
    ...getList(data.emails).map(getEntryEmail),
  ];
  const unique = new Map<string, string>();
  for (const value of entries) {
    if (typeof value !== "string" || !value.trim()) continue;
    const email = value.trim();
    unique.set(email.toLowerCase(), email);
  }
  return Array.from(unique.values());
}

function getPhoneNumberValue(value: unknown): string | null {
  const candidate = typeof value === "string" || typeof value === "number"
    ? String(value).trim()
    : (() => {
        const entry = asRecord(value);
        const number = entry?.number ?? entry?.phone ?? entry?.value;
        return typeof number === "string" || typeof number === "number" ? String(number).trim() : "";
      })();
  if (!candidate || candidate.includes("@") || !/^[+()\d\s./-]+$/.test(candidate)) return null;
  const digitCount = candidate.replace(/\D/g, "").length;
  return digitCount >= 5 && digitCount <= 20 ? candidate : null;
}

function extractPhoneNumbersFromStatus(data: Record<string, unknown>): string[] {
  const result = asRecord(data.result) ?? {};
  const rawProfile = asRecord(result.rawProfile) ?? {};
  const values: unknown[] = [];
  const add = (value: unknown) => {
    if (Array.isArray(value)) values.push(...value);
    else if (value !== null && value !== undefined) values.push(value);
  };
  add(result.phone);
  add(result.allPhones);
  add(rawProfile.phone);
  add(rawProfile.phones);
  add(data.phone);
  add(data.allPhones);
  add(data.phones);

  const unique = new Map<string, string>();
  for (const value of values) {
    const phone = getPhoneNumberValue(value);
    if (!phone) continue;
    const key = phone.replace(/\D/g, "");
    if (!unique.has(key)) unique.set(key, phone);
  }
  return Array.from(unique.values());
}

function findExplicitNoPhoneReason(value: unknown): string | null {
  const noPhoneText = /(?:\bno\b.{0,35}\b(?:phone|telephone|mobile)\b|\b(?:does not have|doesn't have|has no|without)\b.{0,40}\b(?:phone|telephone|mobile)\b|\b(?:phone|telephone|mobile)\b.{0,35}\b(?:not found|not available|unavailable|missing|none)\b|\b(?:phone|telephone|mobile)(?:_number)?_(?:not_found|not_available|unavailable|missing)\b|\b(?:no|without|missing)_(?:phone|telephone|mobile)(?:_number)?(?:_found|_available|_data)?\b)/i;
  const detailKeys = new Set([
    "message",
    "reason",
    "reasoncode",
    "statusreason",
    "error",
    "errormessage",
    "errorcode",
    "error_code",
    "failure_code",
    "failurecode",
    "code",
    "statusmessage",
    "description",
    "detail",
    "failurereason",
  ]);
  const visit = (node: unknown): string | null => {
    if (Array.isArray(node)) {
      for (const entry of node) {
        const reason = visit(entry);
        if (reason) return reason;
      }
      return null;
    }
    const object = asRecord(node);
    if (!object) return null;
    for (const [key, entry] of Object.entries(object)) {
      if (detailKeys.has(key.toLowerCase()) && typeof entry === "string" && noPhoneText.test(entry)) {
        return entry;
      }
      if (entry && typeof entry === "object") {
        const reason = visit(entry);
        if (reason) return reason;
      }
    }
    return null;
  };
  return visit(value);
}

function findExplicitNoEmailReason(value: unknown): string | null {
  const noEmailText = /(?:\bno\b.{0,35}\b(?:email|e-mail)\b|\b(?:does not have|doesn't have|has no|without)\b.{0,40}\b(?:email|e-mail)\b|\b(?:email|e-mail)\b.{0,35}\b(?:not found|not available|unavailable|missing|none)\b|\b(?:email|e-mail)_(?:not_found|not_available|unavailable|missing)\b|\bno_(?:email|e-mail)(?:_found|_available|_data)?\b)/i;
  const detailKeys = new Set([
    "message", "reason", "reasoncode", "statusreason", "error", "errormessage",
    "errorcode", "error_code", "failure_code", "failurecode", "code",
    "statusmessage", "description", "detail", "failurereason",
  ]);
  const visit = (node: unknown): string | null => {
    if (Array.isArray(node)) {
      for (const entry of node) {
        const reason = visit(entry);
        if (reason) return reason;
      }
      return null;
    }
    const object = asRecord(node);
    if (!object) return null;
    for (const [key, entry] of Object.entries(object)) {
      if (detailKeys.has(key.toLowerCase()) && typeof entry === "string" && noEmailText.test(entry)) return entry;
      if (entry && typeof entry === "object") {
        const reason = visit(entry);
        if (reason) return reason;
      }
    }
    return null;
  };
  return visit(value);
}

interface SavedListsViewProps {
  lists: SavedListItem[];
  loading: boolean;
  error: string;
  backendUrl: string;
  workspaceId: string;
  onRefresh: () => void;
}

// ==========================================
// HELPERS
// ==========================================

function getProfileData(record: SavedRecord): Record<string, any> {
  if (
    record.profile_data &&
    typeof record.profile_data === "object" &&
    !Array.isArray(record.profile_data)
  ) {
    return record.profile_data;
  }

  if (typeof record.profile_data === "string") {
    try {
      const parsed = JSON.parse(record.profile_data);

      return parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? parsed
        : {};
    } catch {
      return {};
    }
  }

  return {};
}

function getExternalUrl(value?: string | number | null) {
  if (value === null || value === undefined) return "";

  const cleaned = String(value).trim();

  if (!cleaned) return "";

  if (/^https?:\/\//i.test(cleaned)) return cleaned;

  return `https://${cleaned}`;
}

function getDisplayValue(value: any): string {
  if (value === null || value === undefined) return "";

  if (typeof value === "string" || typeof value === "number") {
    return String(value);
  }

  if (Array.isArray(value)) {
    return value.map(getDisplayValue).filter(Boolean).join(", ");
  }

  if (typeof value === "object") {
    return (
      value.name ||
      value.city ||
      value.location ||
      value.country ||
      value.display_name ||
      ""
    );
  }

  return "";
}

function formatDate(value?: string) {
  if (!value) return "--";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "--";

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function isCompanyRecord(record: SavedRecord) {
  if (record.record_type) {
    return record.record_type === "company";
  }

  const profile = getProfileData(record);

  return Boolean(
    profile.industry ||
      profile.domain ||
      profile.email_domain ||
      profile.overview ||
      profile.employees !== undefined ||
      profile.funding ||
      profile.logo_url ||
      profile.website
  );
}

function getImageUrl(
  record: SavedRecord,
  profile: Record<string, any>,
  type: "person" | "company"
) {
  const fields =
    type === "person"
      ? [
          "profile_picture_url",
          "profile_picture",
          "profile_image_url",
          "profile_image",
          "photo_url",
          "photo",
          "avatar_url",
          "image_url",
          "picture_url",
          "picture",
          "image",
          "avatar",
          "linkedin_profile_picture",
          "profile_pic",
          "pictureUrl",
        ]
      : [
          "logo_url",
          "logo",
          "logoUrl",
          "company_logo",
          "company_logo_url",
          "image_url",
          "image",
          "avatar_url",
          "company_image",
        ];

  const sources = [profile, record];

  for (const source of sources) {
    for (const field of fields) {
      const value = source[field];

      if (typeof value === "string" && value.trim()) {
        return value.trim();
      }

      if (value && typeof value === "object") {
        const url = value.url || value.src || value.original;

        if (typeof url === "string" && url.trim()) {
          return url.trim();
        }
      }
    }
  }

  return "";
}

function getInitials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);

  if (!words.length) return "?";

  return words
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join("");
}

// ==========================================
// AVATAR
// ==========================================

function SavedRecordAvatar({
  src,
  name,
  type,
}: {
  src: string;
  name: string;
  type: "person" | "company";
}) {
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
  }, [src]);

  return (
    <div className={`bab-lv-avatar bab-lv-avatar-${type}`}>
      {src && !imageFailed ? (
        <img
          src={src}
          alt={`${name} ${type === "person" ? "profile" : "logo"}`}
          loading="lazy"
          onError={() => setImageFailed(true)}
        />
      ) : (
        <span>{getInitials(name)}</span>
      )}
    </div>
  );
}

// ==========================================
// COMPONENT
// ==========================================

export default function SavedListsView({
  lists,
  loading,
  error,
  backendUrl,
  workspaceId,
  onRefresh,
}: SavedListsViewProps) {
  const [selectedList, setSelectedList] =
    useState<SavedListItem | null>(null);
  const [selectedListIds, setSelectedListIds] = useState<string[]>([]);

  const [profiles, setProfiles] = useState<SavedRecord[]>([]);
  const [savedEmailStates, setSavedEmailStates] = useState<Record<string, SavedEmailState>>({});
  const [savedPhoneStates, setSavedPhoneStates] = useState<Record<string, SavedPhoneState>>({});
  const listLoadGeneration = useRef(0);
  const emailPollController = useRef<AbortController | null>(null);
  const phonePollController = useRef<AbortController | null>(null);
  const activeEmailPolls = useRef(new Map<string, number>());
  const profileEmailControllers = useRef(new Map<string, AbortController>());
  const emailPollTokens = useRef(new Map<string, symbol>());
  const activePhonePolls = useRef(new Map<string, number>());
  const profilePhoneControllers = useRef(new Map<string, AbortController>());
  const phonePollTokens = useRef(new Map<string, symbol>());
  const [loadingProfiles, setLoadingProfiles] = useState(false);
  const [profileError, setProfileError] = useState("");

  const [deletingListId, setDeletingListId] = useState<string | null>(null);
  const [downloadingListId, setDownloadingListId] = useState<string | null>(
    null
  );

  const [deletingRecordId, setDeletingRecordId] = useState<string | null>(
    null
  );

  const [deletingSelected, setDeletingSelected] = useState(false);

  const [selectedRecordIds, setSelectedRecordIds] = useState<string[]>([]);
  const [deleteError, setDeleteError] = useState("");
  const [startingEnrichment, setStartingEnrichment] = useState(false);
  const startEnrichmentInProgress = useRef(false);
  const [enrichmentMenuOpen, setEnrichmentMenuOpen] = useState(false);
  const enrichmentDropdownRef = useRef<HTMLDivElement | null>(null);

  // ==========================================
  // SELECTED RECORD HELPERS
  // ==========================================

  const selectableRecordIds = profiles
    .map((record) => record.id)
    .filter((id): id is string => Boolean(id));

  const allRecordsSelected =
    selectableRecordIds.length > 0 &&
    selectableRecordIds.every((id) => selectedRecordIds.includes(id));

  const selectedCount = selectedRecordIds.length;
  const allListsSelected = lists.length > 0 && lists.every((list) => selectedListIds.includes(list.id));
  const selectedListsCount = lists.filter((list) => selectedListIds.includes(list.id)).length;

  function toggleListSelection(id: string) {
    setSelectedListIds((current) =>
      current.includes(id)
        ? current.filter((selectedId) => selectedId !== id)
        : [...current, id]
    );
  }

  function toggleAllListSelections() {
    setSelectedListIds(allListsSelected ? [] : lists.map((list) => list.id));
  }

  const selectedRecordsForActions = profiles.filter((record) =>
    Boolean(record.id && selectedRecordIds.includes(record.id))
  );
  const canEnrichSelected = selectedRecordsForActions.length > 0 &&
    selectedRecordsForActions.every((record) => record.record_type === "person");

  function toggleRecordSelection(id: string) {
    setSelectedRecordIds((current) =>
      current.includes(id)
        ? current.filter((selectedId) => selectedId !== id)
        : [...current, id]
    );
  }

  function toggleSelectAll() {
    if (allRecordsSelected) {
      setSelectedRecordIds([]);
    } else {
      setSelectedRecordIds(selectableRecordIds);
    }
  }

  // ==========================================
  // AUTHENTICATED REQUEST HELPER
  // ==========================================

  async function getAuthHeaders() {
    const supabase = createClient();

    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();

    if (sessionError) {
      throw new Error(sessionError.message);
    }

    if (!session?.access_token) {
      throw new Error("Your session has expired. Please sign in again.");
    }

    return {
      "Content-Type": "application/json",
      "X-Workspace-Id": workspaceId,
      Authorization: `Bearer ${session.access_token}`,
    };
  }

  async function handleSavedListEnrichment(kind: "email" | "phone" | "both") {
    if (!selectedList || startEnrichmentInProgress.current) return;
    const selectedRecords = profiles.filter((record) =>
      Boolean(record.id && selectedRecordIds.includes(record.id))
    );
    if (!selectedRecords.length || selectedRecords.some((record) => record.record_type !== "person")) return;

    const requestedProfiles = selectedRecords.map((record) => {
      const profile = getProfileData(record);
      const linkedinUrl = String(
        profile.linkedin_url || record.linkedin_url || getSavedLinkedInUrl(record)
      ).trim();
      return { record, profile, linkedinUrl };
    });
    if (requestedProfiles.some((item) => !item.linkedinUrl)) {
      for (const { record } of requestedProfiles) {
        const key = record.id || record.record_identifier || "";
        if (kind === "email" || kind === "both") setSavedEmailStates((current) => ({ ...current, [key]: { state: "not_found", emails: [] } }));
        if (kind === "phone" || kind === "both") setSavedPhoneStates((current) => ({ ...current, [key]: { state: "not_found", phoneNumbers: [] } }));
      }
      return;
    }

    startEnrichmentInProgress.current = true;
    setStartingEnrichment(true);
    const enrichmentProfiles = requestedProfiles.map(({ record, linkedinUrl }) => ({
      profileId: record.id || "",
      linkedinUrl,
    }));

    try {
      for (const { record } of requestedProfiles) {
        const recordId = record.id || "";
        if (!recordId) continue;
        if (kind === "email" || kind === "both") {
          const previousId = getProfileData(record).email_enrichment?.enrichmentId;
          if (typeof previousId === "string") {
            profileEmailControllers.current.get(previousId)?.abort();
            profileEmailControllers.current.delete(previousId);
            activeEmailPolls.current.delete(previousId);
          }
          emailPollTokens.current.delete(recordId);
        }
        if (kind === "phone" || kind === "both") {
          const previousId = getProfileData(record).phone_enrichment?.enrichmentId;
          if (typeof previousId === "string") {
            profilePhoneControllers.current.get(previousId)?.abort();
            profilePhoneControllers.current.delete(previousId);
            activePhonePolls.current.delete(previousId);
          }
          phonePollTokens.current.delete(recordId);
        }
      }

      const headers = await getAuthHeaders();
      const starts: Array<{
        kind: "email" | "phone";
        promise: ReturnType<typeof startBulkEnrichment>;
      }> = [];
      if (kind === "email" || kind === "both") {
        starts.push({
          kind: "email",
          promise: startBulkEnrichment("email", enrichmentProfiles, backendUrl, headers, "[Saved List Enrichment] Email"),
        });
      }
      if (kind === "phone" || kind === "both") {
        starts.push({
          kind: "phone",
          promise: startBulkEnrichment("phone", enrichmentProfiles, backendUrl, headers, "[Saved List Enrichment] Phone"),
        });
      }
      const outcomes = await Promise.allSettled(starts.map((request) => request.promise));
      const emailIndex = starts.findIndex((request) => request.kind === "email");
      const phoneIndex = starts.findIndex((request) => request.kind === "phone");
      const emailOutcome = emailIndex < 0 ? undefined : outcomes[emailIndex];
      const phoneOutcome = phoneIndex < 0 ? undefined : outcomes[phoneIndex];
      const emailResult = emailOutcome?.status === "fulfilled" ? emailOutcome.value : null;
      const phoneResult = phoneOutcome?.status === "fulfilled" ? phoneOutcome.value : null;
      const emailFailures = new Set(emailResult?.failedProfileIds ?? []);
      const phoneFailures = new Set(phoneResult?.failedProfileIds ?? []);
      if (emailOutcome?.status === "rejected") selectedRecords.forEach((record) => record.id && emailFailures.add(record.id));
      if (phoneOutcome?.status === "rejected") selectedRecords.forEach((record) => record.id && phoneFailures.add(record.id));

      const emailUpdatedById = new Map<string, SavedRecord>();
      const phoneUpdatedById = new Map<string, SavedRecord>();
      const updatesByRecordId = new Map<string, SavedRecord>();

      requestedProfiles.forEach(({ record, profile, linkedinUrl }) => {
        const updatedProfile: Record<string, any> = { ...profile };
        const emailTask = record.id ? emailResult?.byProfileId.get(record.id) : undefined;
        if (emailTask) {
          const oldMetadata = asRecord(profile.email_enrichment) ?? {};
          updatedProfile.email_enrichment = {
            ...oldMetadata,
            enrichmentId: emailTask.enrichmentId,
            status: emailTask.status,
            linkedinUrl,
            emails: [],
            resultFetched: false,
            associationVerified: false,
            enrichmentCandidateIds: undefined,
          };
        }
        const phoneTask = record.id ? phoneResult?.byProfileId.get(record.id) : undefined;
        if (phoneTask) {
          const oldMetadata = asRecord(profile.phone_enrichment) ?? {};
          updatedProfile.phone_enrichment = {
            ...oldMetadata,
            enrichmentId: phoneTask.enrichmentId,
            status: phoneTask.status,
            linkedinUrl,
            phoneNumbers: [],
            resultFetched: false,
            associationVerified: false,
            enrichmentCandidateIds: undefined,
          };
        }
        const updatedRecord: SavedRecord = { ...record, profile_data: updatedProfile };
        if (emailTask && record.id) emailUpdatedById.set(record.id, updatedRecord);
        if (phoneTask && record.id) phoneUpdatedById.set(record.id, updatedRecord);
        if (record.id) updatesByRecordId.set(record.id, updatedRecord);
        const key = record.id || record.record_identifier || "";
        if ((kind === "email" || kind === "both") && !emailTask) {
          setSavedEmailStates((current) => ({ ...current, [key]: { state: "not_found", emails: [] } }));
        }
        if ((kind === "phone" || kind === "both") && !phoneTask) {
          setSavedPhoneStates((current) => ({ ...current, [key]: { state: "not_found", phoneNumbers: [] } }));
        }
      });

      const updates = requestedProfiles.flatMap(({ record }) => {
        if (!record.id) return [];
        const hasEmailTask = Boolean(record.id && emailResult?.byProfileId.has(record.id));
        const hasPhoneTask = Boolean(record.id && phoneResult?.byProfileId.has(record.id));
        const updatedRecord = updatesByRecordId.get(record.id);
        return hasEmailTask || hasPhoneTask ? (updatedRecord ? [updatedRecord] : []) : [];
      });
      if (updates.length) {
        const response = await fetch(`${backendUrl}/api/lists/${encodeURIComponent(selectedList.id)}/profiles`, {
          method: "POST",
          headers,
          body: JSON.stringify({ profiles: updates.map((record) => ({
            record_type: "person",
            record_identifier: record.record_identifier || record.linkedin_url,
            linkedin_url: getSavedLinkedInUrl(record),
            profile: getProfileData(record),
          })) }),
        });
        const saveResult = await response.json().catch(() => ({}));
        if (!response.ok || saveResult.success === false) {
          updates.forEach((record) => {
            const key = record.id || record.record_identifier || "";
            if (emailUpdatedById.has(key)) setSavedEmailStates((current) => ({ ...current, [key]: { state: "not_found", emails: [] } }));
            if (phoneUpdatedById.has(key)) setSavedPhoneStates((current) => ({ ...current, [key]: { state: "not_found", phoneNumbers: [] } }));
          });
          return;
        }
      }

      const persistedIds = new Set(updates.flatMap((record) => record.id ? [record.id] : []));
      setSelectedRecordIds((current) => current.filter((id) => !persistedIds.has(id)));
      setProfiles((current) => current.map((record) =>
        record.id && updatesByRecordId.has(record.id) ? updatesByRecordId.get(record.id)! : record
      ));
      for (const [recordId, record] of emailUpdatedById) {
        const metadata = getProfileData(record).email_enrichment;
        setSavedEmailStates((current) => ({
          ...current,
          [recordId]: { state: "loading", emails: metadata.emails ?? [] },
        }));
      }
      for (const [recordId, record] of phoneUpdatedById) {
        const metadata = getProfileData(record).phone_enrichment;
        setSavedPhoneStates((current) => ({
          ...current,
          [recordId]: { state: "loading", phoneNumbers: metadata.phoneNumbers ?? [] },
        }));
      }

      const emailController = emailPollController.current && !emailPollController.current.signal.aborted
        ? emailPollController.current
        : new AbortController();
      const phoneController = phonePollController.current && !phonePollController.current.signal.aborted
        ? phonePollController.current
        : new AbortController();
      emailPollController.current = emailController;
      phonePollController.current = phoneController;
      const currentRecords = profiles.map((record) => record.id && updatesByRecordId.has(record.id)
        ? updatesByRecordId.get(record.id)!
        : record);
      for (const updatedRecord of emailUpdatedById.values()) {
        if (!emailFailures.has(updatedRecord.id || "")) {
          void pollSavedProfileEmail(updatedRecord, selectedList, listLoadGeneration.current, emailController);
        }
      }
      for (const updatedRecord of phoneUpdatedById.values()) {
        if (!phoneFailures.has(updatedRecord.id || "")) {
          void pollSavedProfilePhone(updatedRecord, selectedList, listLoadGeneration.current, phoneController);
        }
      }
    } catch {
      for (const { record } of requestedProfiles) {
        const key = record.id || record.record_identifier || "";
        if (kind === "email" || kind === "both") setSavedEmailStates((current) => ({ ...current, [key]: { state: "not_found", emails: [] } }));
        if (kind === "phone" || kind === "both") setSavedPhoneStates((current) => ({ ...current, [key]: { state: "not_found", phoneNumbers: [] } }));
      }
    } finally {
      startEnrichmentInProgress.current = false;
      setStartingEnrichment(false);
    }
  }

  async function pollSavedProfileEmail(
    record: SavedRecord,
    list: SavedListItem,
    generation: number,
    controller: AbortController
  ) {
    const key = record.id || record.record_identifier || "";
    const profile = getProfileData(record);
    const metadata = profile.email_enrichment;
    const previousEmails = mergeContactStrings(metadata?.emails, [], "email");
    const linkedinUrl = getSavedLinkedInUrl(record);
    const enrichmentId = typeof metadata?.enrichmentId === "string" ? metadata.enrichmentId : "";
    if (!key || !enrichmentId || !linkedinUrl || activeEmailPolls.current.get(enrichmentId) === generation) return;

    activeEmailPolls.current.set(enrichmentId, generation);
    const pollToken = Symbol();
    emailPollTokens.current.set(key, pollToken);
    setSavedEmailStates((current) => ({ ...current, [key]: { state: "loading", emails: current[key]?.emails ?? [] } }));

    const profilePollController = new AbortController();
    profileEmailControllers.current.set(enrichmentId, profilePollController);
    const abortProfilePoll = () => profilePollController.abort();
    controller.signal.addEventListener("abort", abortProfilePoll, { once: true });
    const isCurrentPoll = () =>
      emailPollTokens.current.get(key) === pollToken &&
      generation === listLoadGeneration.current &&
      !controller.signal.aborted &&
      !profilePollController.signal.aborted;
    let attempt = 0;
    let retryCount = 0;
    try {
      while (isCurrentPoll()) {
        attempt += 1;
        const headers = await getAuthHeaders();
        let response: Response;
        let result: unknown;
        try {
          ({ response, data: result } = await requestEnrichmentStatus(backendUrl, enrichmentId, headers, profilePollController.signal));
        } catch (requestError) {
          if (profilePollController.signal.aborted || controller.signal.aborted) return;
          if (!(requestError instanceof RetryableStatusRequestError)) throw requestError;
          const delayMs = getStatusRetryDelay(retryCount++);
          setSavedEmailStates((current) => ({
            ...current,
            [key]: { state: "retrying", emails: current[key]?.emails ?? previousEmails },
          }));
          await waitForStatusRetry(delayMs, profilePollController.signal);
          continue;
        }
        const responseData = asRecord(result) ?? {};
        if (!isCurrentPoll()) return;

        const statusData = getEmailStatusData(result);
        const enrichmentStatus = typeof statusData?.status === "string"
          ? statusData.status.toUpperCase()
          : typeof responseData.status === "string" ? responseData.status.toUpperCase() : "UNKNOWN";
        const pendingStatuses = ["IN_PROGRESS", "PENDING", "QUEUED", "PROCESSING", "STARTED"];
        const pending = response.status === 202 || responseData.pending === true || statusData?.pending === true || pendingStatuses.includes(enrichmentStatus);
        if (pending) {
          setSavedEmailStates((current) => ({ ...current, [key]: { state: "pending", emails: current[key]?.emails ?? previousEmails } }));
          const delayMs = getStatusRetryDelay(retryCount++);
          await waitForStatusRetry(delayMs, profilePollController.signal);
          continue;
        }

        const noEmailReason = findExplicitNoEmailReason(result);
        const failedStatus = ["FAILED", "ERROR", "CANCELLED"].includes(enrichmentStatus);
        if (failedStatus && !noEmailReason) {
          throw new Error(
            (typeof responseData.message === "string" && responseData.message) ||
            (typeof statusData?.message === "string" && statusData.message) ||
            `Email enrichment failed (status: ${enrichmentStatus}).`
          );
        }
        if (!response.ok) {
          throw new Error(
            (typeof responseData.message === "string" && responseData.message) ||
            `Status request failed with HTTP ${response.status}.`
          );
        }
        const completedData = asRecord(statusData?.result);
        const completedRawProfile = asRecord(completedData?.rawProfile);
        const hasEmailResultFields = Boolean(
          completedData && (
            Object.prototype.hasOwnProperty.call(completedData, "email") ||
            Array.isArray(completedData.allEmails) ||
            ["emails", "work_emails", "personal_emails"].some((field) =>
              Array.isArray(completedRawProfile?.[field])
            )
          ) || Array.isArray(statusData?.emails)
        );
        const hasCompletedData = Boolean(statusData && hasEmailResultFields);
        if (!statusData || (!noEmailReason && responseData.success !== true) || (!failedStatus && enrichmentStatus !== "FINISHED") || (!hasCompletedData && !noEmailReason)) {
          throw new Error(
            (typeof responseData.message === "string" && responseData.message) ||
            "The status API returned an unexpected response."
          );
        }

        const returnedId = typeof statusData.id === "string"
          ? statusData.id
          : typeof responseData.enrichmentId === "string" ? responseData.enrichmentId : "";
        if (returnedId && returnedId !== enrichmentId) {
          throw new Error("Unmatched enrichment result");
        }
        const targetRecord = record;
        const targetLinkedinUrl = linkedinUrl;
        const targetKey = key;
        const targetProfile = getProfileData(targetRecord);
        const targetMetadata = targetProfile.email_enrichment || {};

        const emails = noEmailReason ? [] : extractEmailsFromStatus(statusData);
        if (!isCurrentPoll()) return;
        setSavedEmailStates((current) => ({
          ...current,
          [targetKey]: { state: emails.length ? "complete" : "not_found", emails },
        }));

        const updatedProfile = {
          ...targetProfile,
          email_enrichment: {
            ...targetMetadata,
            enrichmentId,
            linkedinUrl: targetLinkedinUrl,
            status: "FINISHED",
            emails,
            resultFetched: true,
            associationVerified: true,
            noEmailFound: !emails.length && Boolean(noEmailReason),
            noEmailReason: !emails.length ? noEmailReason || undefined : undefined,
            enrichmentCandidateIds: undefined,
          },
        };
        setProfiles((current) => current.map((item) =>
          (item.id || item.record_identifier) === targetKey &&
          getProfileData(item).email_enrichment?.enrichmentId === enrichmentId
            ? { ...item, profile_data: updatedProfile }
            : item
        ));

        try {
          if (!isCurrentPoll()) return;
          const persistHeaders = await getAuthHeaders();
          const persistResponse = await fetch(`${backendUrl}/api/lists/${encodeURIComponent(list.id)}/profiles`, {
            method: "POST",
            headers: persistHeaders,
            signal: profilePollController.signal,
            body: JSON.stringify({ profiles: [{
              record_type: "person",
              record_identifier: targetRecord.record_identifier || targetLinkedinUrl,
              linkedin_url: targetLinkedinUrl,
              profile: updatedProfile,
            }] }),
          });
          if (!persistResponse.ok) throw new Error("Unable to persist enrichment result");
        } catch (persistError) {
          if (profilePollController.signal.aborted) return;
        }

        return;
      }
    } catch (pollError) {
      if (!isCurrentPoll()) return;
      setSavedEmailStates((current) => ({
        ...current,
        [key]: {
          state: "not_found",
          emails: [],
        },
      }));
    } finally {
      controller.signal.removeEventListener("abort", abortProfilePoll);
      if (activeEmailPolls.current.get(enrichmentId) === generation) {
        activeEmailPolls.current.delete(enrichmentId);
      }
      if (emailPollTokens.current.get(key) === pollToken) emailPollTokens.current.delete(key);
      if (profileEmailControllers.current.get(enrichmentId) === profilePollController) {
        profileEmailControllers.current.delete(enrichmentId);
      }
    }
  }

  async function pollSavedProfilePhone(
    record: SavedRecord,
    list: SavedListItem,
    generation: number,
    controller: AbortController
  ) {
    const key = record.id || record.record_identifier || "";
    const profile = getProfileData(record);
    const metadata = profile.phone_enrichment;
    const previousPhoneNumbers = mergeContactStrings(metadata?.phoneNumbers, [], "phone");
    const linkedinUrl = getSavedPhoneLinkedInUrl(record);
    const enrichmentId = typeof metadata?.enrichmentId === "string" ? metadata.enrichmentId : "";
    if (!key || !enrichmentId || !linkedinUrl || activePhonePolls.current.get(enrichmentId) === generation) return;

    activePhonePolls.current.set(enrichmentId, generation);
    const pollToken = Symbol();
    phonePollTokens.current.set(key, pollToken);
    setSavedPhoneStates((current) => ({ ...current, [key]: { state: "loading", phoneNumbers: current[key]?.phoneNumbers ?? previousPhoneNumbers } }));

    const profilePollController = new AbortController();
    profilePhoneControllers.current.set(enrichmentId, profilePollController);
    const abortProfilePoll = () => profilePollController.abort();
    controller.signal.addEventListener("abort", abortProfilePoll, { once: true });
    const isCurrentPoll = () =>
      phonePollTokens.current.get(key) === pollToken &&
      generation === listLoadGeneration.current &&
      !controller.signal.aborted &&
      !profilePollController.signal.aborted;
    let attempt = 0;
    let retryCount = 0;
    try {
      while (isCurrentPoll()) {
        attempt += 1;
        const headers = await getAuthHeaders();
        let response: Response;
        let result: unknown;
        try {
          ({ response, data: result } = await requestEnrichmentStatus(backendUrl, enrichmentId, headers, profilePollController.signal));
        } catch (requestError) {
          if (profilePollController.signal.aborted || controller.signal.aborted) return;
          if (!(requestError instanceof RetryableStatusRequestError)) throw requestError;
          const delayMs = getStatusRetryDelay(retryCount++);
          setSavedPhoneStates((current) => ({
            ...current,
            [key]: { state: "retrying", phoneNumbers: current[key]?.phoneNumbers ?? [] },
          }));
          await waitForStatusRetry(delayMs, profilePollController.signal);
          continue;
        }
        const responseData = asRecord(result) ?? {};
        const statusData = getEmailStatusData(result) || responseData;
        if (!isCurrentPoll()) return;

        const enrichmentStatus = typeof statusData?.status === "string"
          ? statusData.status.toUpperCase()
          : (findStatusValue(result) || "UNKNOWN").toUpperCase();
        const pendingStatuses = ["IN_PROGRESS", "PENDING", "QUEUED", "PROCESSING", "STARTED"];
        const pending = response.status === 202 || responseData.pending === true || statusData?.pending === true || pendingStatuses.includes(enrichmentStatus);
        const failedStatus = ["FAILED", "ERROR", "CANCELLED"].includes(enrichmentStatus);
        const noPhoneReason = failedStatus ? findExplicitNoPhoneReason(result) : null;
        if (pending) {
          setSavedPhoneStates((current) => ({ ...current, [key]: { state: "pending", phoneNumbers: current[key]?.phoneNumbers ?? [] } }));
          const delayMs = getStatusRetryDelay(retryCount++);
          await waitForStatusRetry(delayMs, profilePollController.signal);
          continue;
        }

        if (failedStatus && !noPhoneReason) {
          throw new Error(
            (typeof responseData.message === "string" && responseData.message) ||
            (typeof statusData?.message === "string" && statusData.message) ||
            "Phone enrichment failed"
          );
        }

        if (!response.ok) {
          throw new Error(
            (typeof responseData.message === "string" && responseData.message) ||
            `Status request failed with HTTP ${response.status}.`
          );
        }
        const hasCompletedData = Boolean(noPhoneReason || (
          statusData && (
            asRecord(statusData.result) ||
            Object.prototype.hasOwnProperty.call(statusData, "phone") ||
            Object.prototype.hasOwnProperty.call(statusData, "allPhones") ||
            Object.prototype.hasOwnProperty.call(statusData, "phones")
          )
        ));
        if ((!noPhoneReason && (responseData.success === false || statusData?.success === false || enrichmentStatus !== "FINISHED")) || !hasCompletedData) {
          throw new Error(
            (typeof responseData.message === "string" && responseData.message) ||
            "The phone status API returned an unexpected response."
          );
        }

        const returnedId = typeof statusData?.id === "string"
          ? statusData.id
          : typeof responseData.enrichmentId === "string" ? responseData.enrichmentId : "";
        if (returnedId && returnedId !== enrichmentId) {
          throw new Error("Unmatched enrichment result");
        }
        const targetRecord = record;
        const targetLinkedinUrl = linkedinUrl;
        const targetKey = key;
        const targetProfile = getProfileData(targetRecord);
        const targetMetadata = targetProfile.phone_enrichment || {};

        const phoneNumbers = noPhoneReason ? [] : extractPhoneNumbersFromStatus(statusData);
        if (!isCurrentPoll()) return;
        setSavedPhoneStates((current) => ({
          ...current,
          [targetKey]: { state: phoneNumbers.length ? "complete" : "not_found", phoneNumbers },
        }));

        const updatedProfile = {
          ...targetProfile,
          phone_enrichment: {
            ...targetMetadata,
            enrichmentId,
            linkedinUrl: targetLinkedinUrl,
            status: noPhoneReason && !phoneNumbers.length ? enrichmentStatus : "FINISHED",
            phoneNumbers,
            resultFetched: true,
            associationVerified: true,
            noPhoneFound: !phoneNumbers.length && Boolean(noPhoneReason),
            noPhoneReason: !phoneNumbers.length ? noPhoneReason || undefined : undefined,
            enrichmentCandidateIds: undefined,
          },
        };
        setProfiles((current) => current.map((item) =>
          (item.id || item.record_identifier) === targetKey &&
          getProfileData(item).phone_enrichment?.enrichmentId === enrichmentId
            ? { ...item, profile_data: updatedProfile }
            : item
        ));
        try {
          if (!isCurrentPoll()) return;
          const persistHeaders = await getAuthHeaders();
          const persistResponse = await fetch(`${backendUrl}/api/lists/${encodeURIComponent(list.id)}/profiles`, {
            method: "POST",
            headers: persistHeaders,
            signal: profilePollController.signal,
            body: JSON.stringify({ profiles: [{
              record_type: "person",
              record_identifier: targetRecord.record_identifier || targetLinkedinUrl,
              linkedin_url: targetLinkedinUrl,
              profile: updatedProfile,
            }] }),
          });
          if (!persistResponse.ok) throw new Error("Unable to persist enrichment result");
        } catch (persistError) {
          if (profilePollController.signal.aborted) return;
        }
        return;
      }

    } catch (pollError) {
      if (!isCurrentPoll()) return;
      setSavedPhoneStates((current) => ({
        ...current,
        [key]: {
          state: "not_found",
          phoneNumbers: [],
        },
      }));
    } finally {
      controller.signal.removeEventListener("abort", abortProfilePoll);
      if (activePhonePolls.current.get(enrichmentId) === generation) activePhonePolls.current.delete(enrichmentId);
      if (profilePhoneControllers.current.get(enrichmentId) === profilePollController) profilePhoneControllers.current.delete(enrichmentId);
      if (phonePollTokens.current.get(key) === pollToken) phonePollTokens.current.delete(key);
    }
  }

  // ==========================================
  // RESET WHEN WORKSPACE CHANGES
  // ==========================================

  useEffect(() => {
    emailPollController.current?.abort();
    phonePollController.current?.abort();
    profileEmailControllers.current.forEach((controller) => controller.abort());
    profileEmailControllers.current.clear();
    profilePhoneControllers.current.forEach((controller) => controller.abort());
    profilePhoneControllers.current.clear();
    emailPollController.current = null;
    phonePollController.current = null;
    activeEmailPolls.current.clear();
    activePhonePolls.current.clear();
    listLoadGeneration.current += 1;
    setSelectedList(null);
    setSelectedListIds([]);
    setProfiles([]);
    setProfileError("");
    setDeleteError("");
    setSelectedRecordIds([]);
  }, [workspaceId]);

  useEffect(() => () => {
    emailPollController.current?.abort();
    phonePollController.current?.abort();
    profileEmailControllers.current.forEach((controller) => controller.abort());
    profileEmailControllers.current.clear();
    profilePhoneControllers.current.forEach((controller) => controller.abort());
    profilePhoneControllers.current.clear();
    activeEmailPolls.current.clear();
    activePhonePolls.current.clear();
    listLoadGeneration.current += 1;
  }, []);

  useEffect(() => {
    if (!enrichmentMenuOpen) return;
    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (!enrichmentDropdownRef.current?.contains(event.target as Node)) {
        setEnrichmentMenuOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setEnrichmentMenuOpen(false);
    };
    document.addEventListener("pointerdown", closeOnOutsidePointer);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsidePointer);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [enrichmentMenuOpen]);

  // ==========================================
  // OPEN LIST
  // ==========================================

  async function openList(list: SavedListItem) {
    setEnrichmentMenuOpen(false);
    emailPollController.current?.abort();
    phonePollController.current?.abort();
    profileEmailControllers.current.forEach((controller) => controller.abort());
    profileEmailControllers.current.clear();
    profilePhoneControllers.current.forEach((controller) => controller.abort());
    profilePhoneControllers.current.clear();
    activeEmailPolls.current.clear();
    activePhonePolls.current.clear();
    const generation = ++listLoadGeneration.current;
    const emailController = new AbortController();
    const phoneController = new AbortController();
    emailPollController.current = emailController;
    phonePollController.current = phoneController;
    setSelectedList(list);
    setProfiles([]);
    setSavedEmailStates({});
    setSavedPhoneStates({});
    setSelectedRecordIds([]);
    setProfileError("");
    setDeleteError("");
    setLoadingProfiles(true);

    try {
      const headers = await getAuthHeaders();

      const response = await fetch(
        `${backendUrl}/api/lists/${encodeURIComponent(list.id)}`,
        {
          method: "GET",
          headers,
          cache: "no-store",
        }
      );

      const result = await response.json().catch(() => ({}));

      if (generation !== listLoadGeneration.current || emailController.signal.aborted) return;

      if (!response.ok || result.success === false) {
        throw new Error(result.message || "Unable to load this list.");
      }

      const details = result.data ?? result;

      const savedRecords =
        details.items ??
        details.profiles ??
        details.list?.items ??
        details.list?.profiles ??
        result.items ??
        result.profiles ??
        [];

      if (!Array.isArray(savedRecords)) {
        throw new Error("The list response contains an invalid records format.");
      }

      setProfiles(savedRecords);

      const emailRecords = savedRecords.filter((record: SavedRecord) => {
        if (record.record_type !== "person") return false;
        const metadata = getProfileData(record).email_enrichment;
        return Boolean(metadata && typeof metadata.enrichmentId === "string" && metadata.enrichmentId);
      });
      if (emailRecords.length) {
        const emailOwnerCounts = new Map<string, number>();
        for (const record of emailRecords as SavedRecord[]) {
          const enrichmentId = getProfileData(record).email_enrichment?.enrichmentId;
          if (typeof enrichmentId === "string") emailOwnerCounts.set(enrichmentId, (emailOwnerCounts.get(enrichmentId) ?? 0) + 1);
        }
        const duplicateEmailIds = new Set(Array.from(emailOwnerCounts).filter(([, count]) => count > 1).map(([id]) => id));
        setSavedEmailStates(Object.fromEntries(emailRecords.map((record: SavedRecord) => {
          const key = record.id || record.record_identifier || "";
          const metadata = getProfileData(record).email_enrichment;
          const cachedEmails: string[] = Array.isArray(metadata.emails)
            ? (metadata.emails as unknown[]).filter((email): email is string => typeof email === "string" && Boolean(email.trim()))
            : [];
          const alreadyComplete = metadata.resultFetched === true && metadata.associationVerified === true;
          return [key, alreadyComplete
            ? { state: cachedEmails.length ? "complete" : "not_found", emails: cachedEmails }
            : duplicateEmailIds.has(metadata.enrichmentId)
              ? { state: "not_found", emails: [] }
              : { state: "loading", emails: cachedEmails }];
        })));
        const completedIds = new Set<string>(emailRecords.flatMap((record: SavedRecord) => {
          const metadata = getProfileData(record).email_enrichment;
          return metadata.resultFetched === true && metadata.associationVerified === true && typeof metadata.enrichmentId === "string"
            ? [metadata.enrichmentId]
            : [];
        }));
        const enrichmentIds = new Set(emailRecords.flatMap((record: SavedRecord) => {
          const enrichmentId = getProfileData(record).email_enrichment?.enrichmentId;
          return typeof enrichmentId === "string" && enrichmentId ? [enrichmentId] : [];
        }));
        for (const enrichmentId of enrichmentIds) {
          if (completedIds.has(enrichmentId) || duplicateEmailIds.has(enrichmentId)) continue;
          const owner = emailRecords.find((record: SavedRecord) =>
            getProfileData(record).email_enrichment?.enrichmentId === enrichmentId
          );
          if (owner) {
            void pollSavedProfileEmail(owner, list, generation, emailController);
          }
        }
      }

      const phoneRecords = savedRecords.filter((record: SavedRecord) => {
        if (record.record_type !== "person") return false;
        const metadata = getProfileData(record).phone_enrichment;
        return Boolean(metadata && typeof metadata.enrichmentId === "string" && metadata.enrichmentId);
      }) as SavedRecord[];
      if (phoneRecords.length) {
        const phoneOwnerCounts = new Map<string, number>();
        for (const record of phoneRecords) {
          const enrichmentId = getProfileData(record).phone_enrichment?.enrichmentId;
          if (typeof enrichmentId === "string") phoneOwnerCounts.set(enrichmentId, (phoneOwnerCounts.get(enrichmentId) ?? 0) + 1);
        }
        const duplicatePhoneIds = new Set(Array.from(phoneOwnerCounts).filter(([, count]) => count > 1).map(([id]) => id));
        setSavedPhoneStates(Object.fromEntries(phoneRecords.map((record) => {
          const key = record.id || record.record_identifier || "";
          const metadata = getProfileData(record).phone_enrichment;
          const phoneNumbers: string[] = Array.isArray(metadata.phoneNumbers)
            ? metadata.phoneNumbers.filter((value: unknown): value is string => typeof value === "string")
            : [];
          const alreadyComplete = metadata.resultFetched === true && metadata.associationVerified === true;
          return [key, alreadyComplete
            ? { state: phoneNumbers.length ? "complete" : "not_found", phoneNumbers }
            : duplicatePhoneIds.has(metadata.enrichmentId)
              ? { state: "not_found", phoneNumbers: [] }
              : { state: "loading", phoneNumbers }];
        })));

        const completedIds = new Set<string>(phoneRecords.flatMap((record) => {
          const metadata = getProfileData(record).phone_enrichment;
          return metadata.resultFetched === true && metadata.associationVerified === true && typeof metadata.enrichmentId === "string"
            ? [metadata.enrichmentId]
            : [];
        }));
        const enrichmentIds = new Set(phoneRecords.flatMap((record) => {
          const enrichmentId = getProfileData(record).phone_enrichment?.enrichmentId;
          return typeof enrichmentId === "string" && enrichmentId ? [enrichmentId] : [];
        }));
        for (const enrichmentId of enrichmentIds) {
          if (completedIds.has(enrichmentId) || duplicatePhoneIds.has(enrichmentId)) continue;
          const owner = phoneRecords.find((record) =>
            getProfileData(record).phone_enrichment?.enrichmentId === enrichmentId
          );
          if (owner) {
            void pollSavedProfilePhone(owner, list, generation, phoneController);
          }
        }
      }
    } catch (err) {
      if (generation !== listLoadGeneration.current || emailController.signal.aborted) return;
      setProfileError(
        err instanceof Error
          ? err.message
          : "Unable to load saved records."
      );
    } finally {
      if (generation === listLoadGeneration.current) setLoadingProfiles(false);
    }
  }

  // ==========================================
  // DELETE API HELPER
  // ==========================================

  async function deleteRequest(url: string) {
    const headers = await getAuthHeaders();

    const response = await fetch(url, {
      method: "DELETE",
      headers,
    });

    const result = await response.json().catch(() => ({}));

    if (!response.ok || result.success === false) {
      throw new Error(result.message || "Unable to delete. Please try again.");
    }

    return result;
  }

  // ==========================================
  // DOWNLOAD LIST AS CSV
  // ==========================================

  async function handleDownloadList(
    event: MouseEvent<HTMLButtonElement>,
    list: SavedListItem
  ) {
    event.stopPropagation();

    setDownloadingListId(list.id);
    setDeleteError("");

    try {
      const headers = await getAuthHeaders();

      const response = await fetch(
        `${backendUrl}/api/lists/${encodeURIComponent(list.id)}`,
        {
          method: "GET",
          headers,
          cache: "no-store",
        }
      );

      const result = await response.json().catch(() => ({}));

      if (!response.ok || result.success === false) {
        throw new Error(result.message || "Unable to download this list.");
      }

      const details = result.data ?? result;

      const records =
        details.items ??
        details.profiles ??
        details.list?.items ??
        details.list?.profiles ??
        result.items ??
        result.profiles ??
        [];

      if (!Array.isArray(records)) {
        throw new Error("Invalid list data received.");
      }

      const csvHeaders = [
        "Name",
        "Type",
        "Title / Industry",
        "Company",
        "Location",
        "LinkedIn / Website",
      ];

      const csvRows = records.map((record: SavedRecord) => {
        const profile = getProfileData(record);
        const isCompany = isCompanyRecord(record);

        const name =
          record.display_name ||
          record.full_name ||
          profile.full_name ||
          profile.name ||
          profile.company_name ||
          "";

        const title = isCompany
          ? profile.industry || record.industry || ""
          : profile.title || profile.headline || profile.job_title || "";

        const company =
          typeof profile.company === "string"
            ? profile.company
            : profile.company?.name || "";

        const location = getDisplayValue(
          profile.location ||
            profile.headquarter ||
            profile.country ||
            record.country
        );

        const url =
          record.record_identifier ||
          record.linkedin_url ||
          profile.linkedin_url ||
          profile.website ||
          profile.domain ||
          "";

        return [
          name,
          isCompany ? "Company" : "Person",
          title,
          company,
          location,
          url,
        ];
      });

      const escapeCsv = (value: any) =>
        `"${String(value ?? "").replace(/"/g, '""')}"`;

      const csvContent = [
        csvHeaders.map(escapeCsv).join(","),
        ...csvRows.map((row: any[]) => row.map(escapeCsv).join(",")),
      ].join("\n");

      const blob = new Blob(["\uFEFF" + csvContent], {
        type: "text/csv;charset=utf-8;",
      });

      const downloadUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");

      anchor.href = downloadUrl;
      anchor.download = `${list.name.replace(/[^a-z0-9]/gi, "_")}.csv`;

      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();

      URL.revokeObjectURL(downloadUrl);
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : "Unable to download this list."
      );
    } finally {
      setDownloadingListId(null);
    }
  }

  // ==========================================
  // DELETE ENTIRE LIST
  // ==========================================

  async function handleDeleteList(
    event: MouseEvent<HTMLButtonElement>,
    list: SavedListItem
  ) {
    event.stopPropagation();

    const confirmed = window.confirm(
      `Are you sure you want to delete "${list.name}"?\n\nThis will permanently delete the list and all its saved records.`
    );

    if (!confirmed) return;

    setDeletingListId(list.id);
    setDeleteError("");

    try {
      await deleteRequest(
        `${backendUrl}/api/lists/${encodeURIComponent(list.id)}`
      );
      setSelectedListIds((current) => current.filter((id) => id !== list.id));

      if (selectedList?.id === list.id) {
        emailPollController.current?.abort();
        phonePollController.current?.abort();
        activeEmailPolls.current.clear();
        activePhonePolls.current.clear();
        listLoadGeneration.current += 1;
        setSelectedList(null);
        setProfiles([]);
        setSelectedRecordIds([]);
      }

      onRefresh();
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : "Unable to delete this list."
      );
    } finally {
      setDeletingListId(null);
    }
  }

  // ==========================================
  // DELETE RECORDS
  // ==========================================

  async function deleteRecordsById(ids: string[]) {
    if (!selectedList || ids.length === 0) return;

    const listId = selectedList.id;

    const results = await Promise.allSettled(
      ids.map((id) =>
        deleteRequest(
          `${backendUrl}/api/lists/${encodeURIComponent(
            listId
          )}/profiles/${encodeURIComponent(id)}`
        )
      )
    );

    const successfulIds = ids.filter(
      (_, index) => results[index].status === "fulfilled"
    );

    const failedCount = ids.length - successfulIds.length;

    if (successfulIds.length > 0) {
      profiles
        .filter((record) => Boolean(record.id && successfulIds.includes(record.id)))
        .forEach((record) => {
          const metadata = getProfileData(record).email_enrichment;
          if (typeof metadata?.enrichmentId === "string") {
            profileEmailControllers.current.get(metadata.enrichmentId)?.abort();
          }
          const phoneMetadata = getProfileData(record).phone_enrichment;
          if (typeof phoneMetadata?.enrichmentId === "string") {
            profilePhoneControllers.current.get(phoneMetadata.enrichmentId)?.abort();
          }
        });
      setProfiles((current) =>
        current.filter(
          (record) => !record.id || !successfulIds.includes(record.id)
        )
      );

      setSelectedRecordIds((current) =>
        current.filter((id) => !successfulIds.includes(id))
      );

      setSelectedList((current) =>
        current
          ? {
              ...current,
              profile_count: Math.max(
                0,
                (current.profile_count ?? profiles.length) -
                  successfulIds.length
              ),
            }
          : null
      );

      onRefresh();
    }

    if (failedCount > 0) {
      setDeleteError(
        `${successfulIds.length} record(s) deleted. ${failedCount} record(s) could not be deleted. Please try again.`
      );
    } else {
      setDeleteError("");
    }

    return {
      successfulCount: successfulIds.length,
      failedCount,
    };
  }

  // ==========================================
  // DELETE INDIVIDUAL RECORD
  // ==========================================

  async function handleDeleteRecord(record: SavedRecord) {
    if (!selectedList || !record.id) {
      setDeleteError("Unable to identify this saved record.");
      return;
    }

    const name =
      record.display_name || record.full_name || "this record";

    const confirmed = window.confirm(
      `Remove "${name}" from this list?`
    );

    if (!confirmed) return;

    setDeletingRecordId(record.id);
    setDeleteError("");

    try {
      await deleteRecordsById([record.id]);
    } catch (err) {
      setDeleteError(
        err instanceof Error
          ? err.message
          : "Unable to remove this record."
      );
    } finally {
      setDeletingRecordId(null);
    }
  }

  // ==========================================
  // DELETE SELECTED RECORDS
  // ==========================================

  async function handleDeleteSelected() {
    if (!selectedList || selectedRecordIds.length === 0) return;

    const count = selectedRecordIds.length;

    const confirmed = window.confirm(
      `Are you sure you want to delete ${count} selected record(s) from "${selectedList.name}"?\n\nThis action cannot be undone.`
    );

    if (!confirmed) return;

    setDeletingSelected(true);
    setDeleteError("");

    try {
      await deleteRecordsById(selectedRecordIds);
    } catch (err) {
      setDeleteError(
        err instanceof Error
          ? err.message
          : "Unable to delete the selected records."
      );
    } finally {
      setDeletingSelected(false);
    }
  }

  // ==========================================
  // SHARED ERROR MESSAGE
  // ==========================================

  function ErrorMessage() {
    if (!deleteError) return null;

    return (
      <div className="bab-lv-error" role="alert">
        <span>{deleteError}</span>

        <button
          type="button"
          onClick={() => setDeleteError("")}
          aria-label="Dismiss error"
        >
          <X size={16} />
        </button>
      </div>
    );
  }

  // ==========================================
  // SAVED LIST DETAILS
  // ==========================================

  if (selectedList) {
    return (
      <section className="bab-lv-page">
        <style jsx global>{styles}</style>

        <div className="bab-lv-heading">
          <button
            type="button"
            className="bab-lv-back"
            onClick={() => {
              emailPollController.current?.abort();
              phonePollController.current?.abort();
              activeEmailPolls.current.clear();
              activePhonePolls.current.clear();
              listLoadGeneration.current += 1;
              emailPollController.current = null;
              phonePollController.current = null;
              setSelectedList(null);
              setEnrichmentMenuOpen(false);
              setProfiles([]);
              setProfileError("");
              setDeleteError("");
              setSelectedRecordIds([]);
            }}
          >
            <ArrowLeft size={18} />
            Back to Lists
          </button>

          <div className="bab-lv-detail-heading">
            <div>
              <h1>{selectedList.name}</h1>
              <p>
                {profiles.length} saved record
                {profiles.length === 1 ? "" : "s"}
              </p>
            </div>

            <button
              type="button"
              className="bab-lv-refresh"
              onClick={() => openList(selectedList)}
              disabled={loadingProfiles || deletingSelected || startingEnrichment}
            >
              <RefreshCw size={16} />
              Refresh
            </button>
          </div>
        </div>

        <ErrorMessage />
        {loadingProfiles ? (
          <div className="bab-lv-state">
            <BlueCircleLoader size={20} label="Loading saved records" />
          </div>
        ) : profileError ? (
          <div className="bab-lv-error" role="alert">
            {profileError}
          </div>
        ) : profiles.length === 0 ? (
          <div className="bab-lv-empty">
            <Folder size={36} />
            <h3>This list is empty</h3>
            <p>
              Save people or companies from Search to add them to this list.
            </p>
          </div>
        ) : (
          <>
            <div className="bab-lv-selection-toolbar">
              <label className="bab-lv-select-all">
                <input
                  type="checkbox"
                  checked={allRecordsSelected}
                  onChange={toggleSelectAll}
                  disabled={
                    selectableRecordIds.length === 0 || deletingSelected || startingEnrichment
                  }
                />

                <span className="bab-lv-checkbox">
                  {allRecordsSelected && <Check size={13} />}
                </span>

                <span>
                  {allRecordsSelected ? "Deselect all" : "Select all"}
                </span>
              </label>

              <div className="bab-lv-enrichment-action" ref={enrichmentDropdownRef}>
                <button
                  type="button"
                  className="bab-lv-enrichment-trigger"
                  aria-label="Enrichment"
                  aria-haspopup="menu"
                  aria-expanded={enrichmentMenuOpen}
                  disabled={!canEnrichSelected || startingEnrichment || deletingSelected}
                  title={selectedCount ? "Choose enrichment type" : "Select saved profiles first"}
                  onClick={() => setEnrichmentMenuOpen((open) => !open)}
                  onKeyDown={(event) => {
                    if (event.key === "ArrowDown") {
                      event.preventDefault();
                      setEnrichmentMenuOpen(true);
                    }
                  }}
                >
                  <span>Enrichment</span>
                  <ChevronDown size={15} aria-hidden="true" />
                </button>
                {enrichmentMenuOpen && (
                  <div className="bab-lv-enrichment-menu" role="menu" aria-label="Enrichment options">
                    {([
                      ["phone", "Phone"],
                      ["email", "Email"],
                      ["both", "Both"],
                    ] as const).map(([value, label]) => (
                      <button
                        type="button"
                        role="menuitem"
                        className="bab-lv-enrichment-menu-item"
                        key={value}
                        onClick={() => {
                          setEnrichmentMenuOpen(false);
                          void handleSavedListEnrichment(value);
                        }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}
                {startingEnrichment && (
                  <span className="bab-lv-enrichment-starting">
                    <BlueCircleLoader size={12} label="Starting enrichment" />
                  </span>
                )}
              </div>

              <div className="bab-lv-selection-actions">
                <span className="bab-lv-selection-count">
                  {selectedCount} selected
                </span>

                <button
                  type="button"
                  className="bab-lv-bulk-delete"
                  onClick={handleDeleteSelected}
                  disabled={selectedCount === 0 || deletingSelected || startingEnrichment}
                >
                  {deletingSelected
                    ? <BlueCircleLoader size={14} label="Deleting selected records" />
                    : <><Trash2 size={16} />Delete selected{selectedCount ? ` (${selectedCount})` : ""}</>}
                </button>
              </div>
            </div>

            <div className="bab-lv-profiles">
              {profiles.map((savedRecord, index) => {
                const profile = getProfileData(savedRecord);
                const isCompany = isCompanyRecord(savedRecord);
                const recordId = savedRecord.id || "";
                const isSelected = selectedRecordIds.includes(recordId);
                const isDeleting = deletingRecordId === recordId;

                const name =
                  savedRecord.display_name ||
                  savedRecord.full_name ||
                  profile.full_name ||
                  profile.name ||
                  profile.company_name ||
                  "Unknown profile";

                const location = getDisplayValue(
                  profile.location ||
                    profile.headquarter ||
                    profile.country ||
                    savedRecord.country
                );

                const image = getImageUrl(
                  savedRecord,
                  profile,
                  isCompany ? "company" : "person"
                );

                const title = isCompany
                  ? profile.industry || savedRecord.industry || ""
                  : profile.title ||
                    profile.headline ||
                    profile.job_title ||
                    "";

                const company =
                  typeof profile.company === "string"
                    ? profile.company
                    : profile.company?.name || "";

                const companyWebsite =
                  profile.website ||
                  profile.domain ||
                  profile.email_domain ||
                  savedRecord.company_domain ||
                  profile.linkedin_url ||
                  "";

                const linkedinUrl =
                  savedRecord.record_identifier ||
                  savedRecord.linkedin_url ||
                  profile.linkedin_url ||
                  (profile.li_vanity
                    ? `https://www.linkedin.com/in/${profile.li_vanity}`
                    : "");

                const externalUrl = isCompany
                  ? companyWebsite || linkedinUrl
                  : linkedinUrl;

                return (
                  <article
                    className={`bab-lv-profile-card ${
                      isSelected ? "bab-lv-profile-selected" : ""
                    }`}
                    key={
                      savedRecord.id ||
                      savedRecord.record_identifier ||
                      index
                    }
                  >
                    <label className="bab-lv-record-select">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() =>
                          recordId && toggleRecordSelection(recordId)
                        }
                        disabled={
                          !recordId || deletingSelected || isDeleting || startingEnrichment
                        }
                      />

                      <span className="bab-lv-checkbox">
                        {isSelected && <Check size={13} />}
                      </span>
                    </label>

                    <button
                      type="button"
                      className="bab-lv-record-delete"
                      onClick={() => handleDeleteRecord(savedRecord)}
                      disabled={
                        !recordId || deletingSelected || isDeleting || startingEnrichment
                      }
                      aria-label={`Remove ${name} from this list`}
                      title="Remove from list"
                    >
                      {isDeleting ? (
                        <BlueCircleLoader size={14} label="Removing record" />
                      ) : (
                        <X size={17} />
                      )}
                    </button>

                    <SavedRecordAvatar
                      src={image}
                      name={name}
                      type={isCompany ? "company" : "person"}
                    />

                    <div className="bab-lv-profile-info">
                      <div className="bab-lv-record-title">
                        <h3>{name}</h3>

                        <span className="bab-lv-record-type">
                          {isCompany ? (
                            <Building2 size={12} />
                          ) : (
                            <UserRound size={12} />
                          )}
                          {isCompany ? "Company" : "Person"}
                        </span>
                      </div>

                      {title && <p>{title}</p>}

                      <div className="bab-lv-profile-meta">
                        {company && (
                          <span>
                            <BriefcaseBusiness size={13} />
                            {company}
                          </span>
                        )}

                        {company && location && <span>·</span>}

                        {location && (
                          <span>
                            <MapPin size={13} />
                            {location}
                          </span>
                        )}
                      </div>

                      {externalUrl && (
                        <a
                          href={getExternalUrl(externalUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {isCompany ? "Visit company" : "View LinkedIn profile"}
                          <ExternalLink size={13} />
                        </a>
                      )}
                    </div>

                    {/* {!isCompany && (profile.email_enrichment?.enrichmentId || savedEmailStates[recordId]?.state === "not_found") && (() => {
                      const emailState = savedEmailStates[recordId || ""] || {
                        state: "loading" as const,
                        emails: [],
                      };
                      return (
                        <aside className="bab-lv-contact-info" aria-live="polite">
                          <span className="bab-lv-contact-label"><Mail size={13} /> Email</span>
                          {emailState.state === "loading" && (
                          <span className="bab-lv-contact-muted"><BlueCircleLoader size={11} label="Fetching email" /></span>
                          )}
                          {emailState.state === "pending" && <span className="bab-lv-contact-muted"><BlueCircleLoader size={11} label="Fetching email" /></span>}
                          {emailState.state === "not_found" && <span className="bab-lv-contact-muted">Email not found</span>}
                          {emailState.emails.map((email) => (
                            <span key={email} className="bab-lv-contact-value">
                              <a href={`mailto:${email}`} className="bab-lv-contact-email">{email}</a>
                              <CopyContactButton value={email} type="email" />
                            </span>
                          ))}
                        </aside>
                      );
                    })()}

                    {!isCompany && (profile.phone_enrichment?.enrichmentId || savedPhoneStates[recordId]?.state === "not_found") && (() => {
                      const phoneState = savedPhoneStates[recordId || ""] || {
                        state: "loading" as const,
                        phoneNumbers: [],
                      };
                      return (
                        <aside className="bab-lv-contact-info bab-lv-phone-info" aria-live="polite">
                          <span className="bab-lv-contact-label"><Phone size={13} /> Phone</span>
                          {(phoneState.state === "loading" || phoneState.state === "pending") && (
                            <span className="bab-lv-contact-muted"><BlueCircleLoader size={11} label="Fetching phone" /></span>
                          )}
                          {phoneState.state === "not_found" && <span className="bab-lv-contact-muted">Phone number not found</span>}
                          {phoneState.phoneNumbers.map((phoneNumber) => (
                            <span key={phoneNumber} className="bab-lv-contact-value">
                              <a href={`tel:${phoneNumber}`} className="bab-lv-contact-email">{phoneNumber}</a>
                              <CopyContactButton value={phoneNumber} type="phone" />
                            </span>
                          ))}
                        </aside>
                      );
                    })()} */}

                    {!isCompany &&
  (() => {
    const emailState = savedEmailStates[recordId || ""] || {
      state: "loading" as const,
      emails: [],
    };

    const phoneState = savedPhoneStates[recordId || ""] || {
      state: "loading" as const,
      phoneNumbers: [],
    };

    const contactInfo = profile.contact_info || {};

    // Include contacts saved directly by CSV upload.
    // Also include contacts retrieved through existing enrichment.
    const emails = Array.from(
      new Set(
        [
          ...(Array.isArray(contactInfo.emails)
            ? contactInfo.emails
            : []),
          ...(Array.isArray(contactInfo.personal_emails)
            ? contactInfo.personal_emails
            : []),
          ...(Array.isArray(contactInfo.work_emails)
            ? contactInfo.work_emails
            : []),
          ...(emailState.emails || []),
        ]
          .filter(
            (value): value is string =>
              typeof value === "string" && value.trim().length > 0
          )
          .map((value) => value.trim())
      )
    );

    const phones = Array.from(
      new Set(
        [
          ...(Array.isArray(contactInfo.phones)
            ? contactInfo.phones
            : []),
          ...(phoneState.phoneNumbers || []),
        ]
          .filter(
            (value): value is string =>
              typeof value === "string" && value.trim().length > 0
          )
          .map((value) => value.trim())
      )
    );

    const hasEmailEnrichment = Boolean(
      profile.email_enrichment?.enrichmentId
    );

    const hasPhoneEnrichment = Boolean(
      profile.phone_enrichment?.enrichmentId
    );

    const showEmailLoading =
      emails.length === 0 &&
      hasEmailEnrichment &&
      (emailState.state === "loading" ||
        emailState.state === "pending");

    const showPhoneLoading =
      phones.length === 0 &&
      hasPhoneEnrichment &&
      (phoneState.state === "loading" ||
        phoneState.state === "pending");

    const showEmailNotFound =
      emails.length === 0 &&
      hasEmailEnrichment &&
      emailState.state === "not_found";

    const showPhoneNotFound =
      phones.length === 0 &&
      hasPhoneEnrichment &&
      phoneState.state === "not_found";

    const hasContacts =
      emails.length > 0 ||
      phones.length > 0 ||
      showEmailLoading ||
      showPhoneLoading ||
      showEmailNotFound ||
      showPhoneNotFound;

    if (!hasContacts) return null;

    return (
      <aside className="bab-lv-contact-info" aria-live="polite">
        <span className="bab-lv-contact-label">
          <Mail size={13} />
          Email
        </span>

        {emails.map((email) => (
          <span key={`email-${email}`} className="bab-lv-contact-value">
            <a
              href={`mailto:${email}`}
              className="bab-lv-contact-email"
            >
              {email}
            </a>

            <CopyContactButton value={email} type="email" />
          </span>
        ))}

        {showEmailLoading && (
          <span className="bab-lv-contact-muted">
            <BlueCircleLoader size={11} label="Fetching email" />
          </span>
        )}

        {showEmailNotFound && (
          <span className="bab-lv-contact-muted">
            Email not found
          </span>
        )}

        {phones.length > 0 && (
          <>
            <span className="bab-lv-contact-label">
              <Phone size={13} />
              Phone
            </span>

            {phones.map((phoneNumber) => (
              <span
                key={`phone-${phoneNumber}`}
                className="bab-lv-contact-value"
              >
                <a
                  href={`tel:${phoneNumber}`}
                  className="bab-lv-contact-email"
                >
                  {phoneNumber}
                </a>

                <CopyContactButton
                  value={phoneNumber}
                  type="phone"
                />
              </span>
            ))}
          </>
        )}

        {showPhoneLoading && (
          <span className="bab-lv-contact-muted">
            <BlueCircleLoader size={11} label="Fetching phone" />
          </span>
        )}

        {showPhoneNotFound && (
          <span className="bab-lv-contact-muted">
            Phone number not found
          </span>
        )}
      </aside>
    );
  })()}
                  </article>
                );
              })}
            </div>
          </>
        )}
      </section>
    );
  }

  // ==========================================
  // ALL SAVED LISTS - HORIZONTAL TABLE
  // ==========================================

  return (
    <section className="bab-lv-page">
      <style jsx global>{styles}</style>

      <div className="bab-lv-heading">
        <div>
          <h1>My Lists</h1>
          <p>View and manage your saved people and companies.</p>
        </div>

        <button
          type="button"
          className="bab-lv-refresh"
          onClick={onRefresh}
          disabled={loading}
        >
          <RefreshCw size={16} />
          Refresh
        </button>
        {selectedListsCount > 0 && (
          <span className="bab-lv-list-selection-count" aria-live="polite">
            {selectedListsCount} selected
          </span>
        )}
      </div>

      <ErrorMessage />

      {loading ? (
        <div className="bab-lv-state">
          <BlueCircleLoader size={20} label="Loading saved lists" />
        </div>
      ) : error ? (
        <div className="bab-lv-error" role="alert">
          {error}

          <button type="button" onClick={onRefresh}>
            Try again
          </button>
        </div>
      ) : lists.length === 0 ? (
        <div className="bab-lv-empty">
          <Folder size={36} />
          <h3>You haven't created any lists yet</h3>
          <p>
            Search for people or companies, select records, and use Save to
            create your first list.
          </p>
        </div>
      ) : (
        <div className="bab-lv-table-wrapper">
          <table className="bab-lv-table">
            <thead>
              <tr>
                <th className="bab-lv-name-column">
                  <label className="bab-lv-list-select-all" onClick={(event) => event.stopPropagation()}>
                    <input
                      type="checkbox"
                      checked={allListsSelected}
                      onChange={toggleAllListSelections}
                      aria-label={allListsSelected ? "Deselect all lists" : "Select all lists"}
                    />
                    <span className="bab-lv-checkbox">
                      {allListsSelected && <Check size={13} />}
                    </span>
                    <span>List Name</span>
                  </label>
                </th>
                <th>Profiles</th>
                <th>Last Updated</th>
                <th>Created By</th>
                <th>Sharing</th>
                <th className="bab-lv-actions-column">Actions</th>
              </tr>
            </thead>

            <tbody>
              {lists.map((list) => {
                const creator = list.created_by || "BK";

                return (
                  <tr
                    key={list.id}
                    className={`bab-lv-table-row ${selectedListIds.includes(list.id) ? "bab-lv-table-row-selected" : ""}`}
                    onClick={() => openList(list)}
                  >
                    <td className="bab-lv-name-column">
                      <div className="bab-lv-list-name">
                        <label className="bab-lv-row-checkbox" onClick={(event) => event.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={selectedListIds.includes(list.id)}
                            onChange={() => toggleListSelection(list.id)}
                            aria-label={`Select ${list.name}`}
                          />
                          <span>
                            {selectedListIds.includes(list.id) && <Check size={12} />}
                          </span>
                        </label>

                        <button
                          type="button"
                          className="bab-lv-list-name-button"
                          onClick={(event) => {
                            event.stopPropagation();
                            openList(list);
                          }}
                          disabled={Boolean(deletingListId)}
                        >
                          <span>{list.name}</span>

                          {list.name.toLowerCase() === "all profiles" && (
                            <Link2 size={17} />
                          )}
                        </button>
                      </div>
                    </td>

                    <td>
                      <span className="bab-lv-profile-count">
                        {list.profile_count ?? 0}
                      </span>
                    </td>

                    <td>
                      <span className="bab-lv-date">
                        {formatDate(
                          list.last_updated ||
                            list.updated_at ||
                            list.created_at
                        )}
                      </span>
                    </td>

                    <td>
                      <div className="bab-lv-creator">
                        <span className="bab-lv-creator-avatar">
                          {getInitials(creator)}
                        </span>
                      </div>
                    </td>

                    <td>
                      <span className="bab-lv-sharing">
                        {list.sharing || "–"}
                      </span>
                    </td>

                    <td className="bab-lv-actions-column">
                      <div className="bab-lv-row-actions">
                        <button
                          type="button"
                          className="bab-lv-download"
                          title="Download list as CSV"
                          aria-label={`Download ${list.name}`}
                          onClick={(event) =>
                            handleDownloadList(event, list)
                          }
                          disabled={Boolean(
                            downloadingListId || deletingListId
                          )}
                        >
                          {downloadingListId === list.id ? (
                            <BlueCircleLoader size={15} label="Downloading list" />
                          ) : (
                            <Download size={19} />
                          )}
                        </button>

                        <button
                          type="button"
                          className="bab-lv-delete-list"
                          title="Delete list"
                          aria-label={`Delete ${list.name}`}
                          onClick={(event) =>
                            handleDeleteList(event, list)
                          }
                          disabled={Boolean(
                            deletingListId || downloadingListId
                          )}
                        >
                          {deletingListId === list.id ? (
                            <BlueCircleLoader size={14} label="Deleting list" />
                          ) : (
                            <Trash2 size={17} />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

// ==========================================
// COMPONENT-SPECIFIC CSS
// ==========================================

const styles = `
  /* =====================================
     MAIN PAGE
  ===================================== */

  .bab-lv-page {
    width: 100%;
    min-width: 0;
    color: #252525;
    font-family: inherit;
    box-sizing: border-box;
  }

  .bab-lv-page *,
  .bab-lv-page *::before,
  .bab-lv-page *::after {
    box-sizing: border-box;
  }

  .bab-lv-heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    margin-bottom: 24px;
  }

  .bab-lv-heading h1 {
    margin: 0;
    font-size: 23px;
    font-weight: 600;
    line-height: 1.4;
    color: #222222;
  }

  .bab-lv-heading p {
    margin: 5px 0 0;
    font-size: 13px;
    color: #777783;
  }

  /* =====================================
     REFRESH BUTTON
  ===================================== */

  .bab-lv-refresh {
    height: 36px;
    padding: 0 13px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    flex-shrink: 0;
    background: #ffffff;
    border: 1px solid #e3e3e8;
    border-radius: 6px;
    color: #555563;
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
    transition: background 0.18s ease, border-color 0.18s ease;
  }

  .bab-lv-refresh:hover:not(:disabled) {
    background: #f7f7f9;
    border-color: #cfcfd6;
  }

  .bab-lv-refresh:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  /* =====================================
     HORIZONTAL TABLE
  ===================================== */

  .bab-lv-table-wrapper {
    width: 100%;
    overflow-x: auto;
    background: #ffffff;
    border: 1px solid #e0e0e5;
    border-radius: 9px;
    scrollbar-width: thin;
    scrollbar-color: #d5d5dc transparent;
  }

  .bab-lv-table {
    width: 100%;
    min-width: 760px;
    border-collapse: collapse;
    border-spacing: 0;
    table-layout: fixed;
    background: #ffffff;
  }

  .bab-lv-table thead {
    background: #fafafa;
  }

  .bab-lv-table th {
    height: 46px;
    padding: 0 17px;
    text-align: left;
    white-space: nowrap;
    color: #696977;
    font-size: 13px;
    font-weight: 500;
    border-bottom: 1px solid #e2e2e7;
  }

  .bab-lv-table th:first-child,
  .bab-lv-table td:first-child {
    padding-left: 24px;
  }

  .bab-lv-table th:last-child,
  .bab-lv-table td:last-child {
    padding-right: 24px;
  }

  .bab-lv-name-column {
    width: 24%;
  }

  .bab-lv-table th:nth-child(2),
  .bab-lv-table td:nth-child(2) {
    width: 12%;
  }

  .bab-lv-table th:nth-child(3),
  .bab-lv-table td:nth-child(3) {
    width: 21%;
  }

  .bab-lv-table th:nth-child(4),
  .bab-lv-table td:nth-child(4) {
    width: 15%;
  }

  .bab-lv-table th:nth-child(5),
  .bab-lv-table td:nth-child(5) {
    width: 13%;
  }

  .bab-lv-actions-column {
    width: 15%;
    text-align: center !important;
  }

  /* =====================================
     TABLE ROWS
  ===================================== */

  .bab-lv-table-row {
    height: 72px;
    background: #ffffff;
    cursor: pointer;
    transition: background 0.16s ease;
  }

  .bab-lv-table-row:hover {
    background: #fafafd;
  }

  .bab-lv-table-row-selected,
  .bab-lv-table-row-selected:hover {
    background: #f5f5fb;
  }

  .bab-lv-table td {
    height: 72px;
    padding: 10px 17px;
    border-bottom: 1px solid #eeeeF1;
    vertical-align: middle;
    font-size: 13px;
  }

  .bab-lv-table tbody tr:last-child td {
    border-bottom: none;
  }

  /* =====================================
     LIST NAME
  ===================================== */

  .bab-lv-list-name {
    display: flex;
    align-items: center;
    gap: 13px;
    min-width: 0;
  }

  .bab-lv-list-select-all {
    display: inline-flex;
    align-items: center;
    gap: 9px;
    cursor: pointer;
  }

  .bab-lv-list-select-all input {
    position: absolute;
    opacity: 0;
    width: 1px;
    height: 1px;
  }

  .bab-lv-list-select-all input:focus-visible + .bab-lv-checkbox {
    outline: 2px solid #a5a2d4;
    outline-offset: 2px;
  }

  .bab-lv-list-selection-count {
    color: #777783;
    font-size: 12px;
    white-space: nowrap;
  }

  .bab-lv-row-checkbox {
    position: relative;
    width: 16px;
    height: 16px;
    flex-shrink: 0;
    display: inline-flex;
    cursor: pointer;
  }

  .bab-lv-row-checkbox input {
    position: absolute;
    opacity: 0;
    width: 1px;
    height: 1px;
  }

  .bab-lv-row-checkbox span {
    width: 16px;
    height: 16px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border: 1px solid #d0d0d9;
    border-radius: 4px;
    background: #ffffff;
    color: #ffffff;
  }

  .bab-lv-row-checkbox input:checked + span,
  .bab-lv-list-select-all input:checked + .bab-lv-checkbox {
    border-color: #5550a8;
    background: #5550a8;
  }

  .bab-lv-row-checkbox input:focus-visible + span {
    outline: 2px solid #a5a2d4;
    outline-offset: 2px;
  }

  .bab-lv-list-name-button {
    min-width: 0;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 0;
    border: none;
    background: transparent;
    color: #242424;
    font-size: 13px;
    font-weight: 600;
    text-align: left;
    cursor: pointer;
  }

  .bab-lv-list-name-button:hover {
    color: #5550a8;
  }

  .bab-lv-list-name-button span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .bab-lv-list-name-button svg {
    flex-shrink: 0;
    color: #222222;
  }

  /* =====================================
     PROFILE COUNT
  ===================================== */

  .bab-lv-profile-count {
    color: #646473;
    font-size: 13px;
    font-weight: 400;
    font-variant-numeric: tabular-nums;
  }

  /* =====================================
     LAST UPDATED
  ===================================== */

  .bab-lv-date {
    color: #777783;
    font-size: 13px;
    white-space: nowrap;
  }

  /* =====================================
     CREATED BY
  ===================================== */

  .bab-lv-creator {
    display: flex;
    align-items: center;
  }

  .bab-lv-creator-avatar {
    width: 33px;
    height: 33px;
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    background: #f5f5f7;
    color: #555563;
    font-size: 12px;
    font-weight: 600;
  }

  /* =====================================
     SHARING
  ===================================== */

  .bab-lv-sharing {
    min-width: 24px;
    height: 24px;
    padding: 0 7px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    background: #f4f4f6;
    color: #646473;
    font-size: 12px;
    font-weight: 500;
  }

  /* =====================================
     ACTIONS
  ===================================== */

  .bab-lv-row-actions {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 12px;
  }

  .bab-lv-download,
  .bab-lv-delete-list {
    width: 31px;
    height: 31px;
    padding: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border: none;
    border-radius: 5px;
    background: transparent;
    color: #737381;
    cursor: pointer;
    transition: color 0.18s ease, background 0.18s ease;
  }

  .bab-lv-download:hover:not(:disabled) {
    color: #34343f;
    background: #f0f0f4;
  }

  .bab-lv-delete-list:hover:not(:disabled) {
    color: #d43c49;
    background: #fff0f1;
  }

  .bab-lv-download:disabled,
  .bab-lv-delete-list:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  /* =====================================
     DETAIL PAGE
  ===================================== */

  .bab-lv-back {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 0;
    margin-bottom: 18px;
    border: none;
    background: transparent;
    color: #626272;
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
  }

  .bab-lv-back:hover {
    color: #292934;
  }

  .bab-lv-detail-heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 15px;
  }

  .bab-lv-detail-heading h1 {
    font-size: 23px;
  }

  .bab-lv-selection-toolbar {
    position: relative;
    z-index: 30;
    overflow: visible;
    min-height: 54px;
    padding: 10px 15px;
    margin-bottom: 15px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 15px;
    background: #ffffff;
    border: 1px solid #e7e7ec;
    border-radius: 7px;
  }

  .bab-lv-enrichment-action {
    position: relative;
    display: inline-flex;
    align-items: center;
    gap: 9px;
    margin-right: auto;
  }

  .bab-lv-enrichment-trigger {
    min-width: 132px;
    height: 35px;
    padding: 0 11px 0 12px;
    display: inline-flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    border: 1px solid #d8d8e2;
    border-radius: 6px;
    background: #ffffff;
    color: #4c4b5b;
    font: inherit;
    font-size: 12px;
    font-weight: 500;
    line-height: 1;
    cursor: pointer;
    transition: background-color 0.14s ease, border-color 0.14s ease, color 0.14s ease;
  }

  .bab-lv-enrichment-trigger:hover:not(:disabled),
  .bab-lv-enrichment-trigger[aria-expanded="true"] {
    border-color: #aaa7d2;
    background: #fafaff;
    color: #464383;
  }

  .bab-lv-enrichment-trigger:focus-visible {
    outline: 2px solid #a5a2d4;
    outline-offset: 2px;
  }

  .bab-lv-enrichment-trigger:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  .bab-lv-enrichment-menu {
    position: absolute;
    top: calc(100% + 6px);
    left: 0;
    z-index: 100;
    width: 100%;
    min-width: 150px;
    padding: 5px;
    border: 1px solid #e1e1e9;
    border-radius: 7px;
    background: #ffffff;
    box-shadow: 0 8px 22px rgba(31, 31, 55, 0.16);
  }

  .bab-lv-enrichment-menu-item {
    width: 100%;
    min-height: 34px;
    padding: 7px 9px;
    display: flex;
    align-items: center;
    border: 0;
    border-radius: 4px;
    background: transparent;
    color: #484856;
    font: inherit;
    font-size: 12px;
    text-align: left;
    cursor: pointer;
  }

  .bab-lv-enrichment-menu-item:hover,
  .bab-lv-enrichment-menu-item:focus-visible {
    outline: none;
    background: #f2f1fa;
    color: #48458e;
  }

  .bab-lv-enrichment-menu-item:active {
    background: #e8e7f5;
  }

  .bab-lv-enrichment-starting {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    color: #777783;
    font-size: 11px;
    white-space: nowrap;
  }

  .bab-lv-enrichment-toast {
    position: fixed;
    right: 24px;
    bottom: 22px;
    z-index: 1200;
    display: flex;
    align-items: center;
    gap: 12px;
    max-width: min(460px, calc(100vw - 32px));
    padding: 11px 13px;
    border: 1px solid #d8d7ed;
    border-radius: 7px;
    background: #ffffff;
    color: #3f3d68;
    box-shadow: 0 5px 18px rgba(25, 25, 50, 0.14);
    font-size: 12px;
  }

  .bab-lv-enrichment-toast-error {
    border-color: #fecaca;
    color: #b91c1c;
  }

  .bab-lv-enrichment-toast button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 2px;
    border: 0;
    background: transparent;
    color: inherit;
    cursor: pointer;
  }

  .bab-lv-select-all,
  .bab-lv-record-select {
    display: inline-flex;
    align-items: center;
    gap: 9px;
    color: #555563;
    font-size: 13px;
    cursor: pointer;
  }

  .bab-lv-select-all input,
  .bab-lv-record-select input {
    position: absolute;
    opacity: 0;
    width: 1px;
    height: 1px;
  }

  .bab-lv-checkbox {
    width: 16px;
    height: 16px;
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border: 1px solid #c9c9d2;
    border-radius: 4px;
    background: #ffffff;
    color: #ffffff;
  }

  .bab-lv-select-all input:checked + .bab-lv-checkbox,
  .bab-lv-record-select input:checked + .bab-lv-checkbox {
    background: #5550a8;
    border-color: #5550a8;
  }

  .bab-lv-selection-actions {
    display: flex;
    align-items: center;
    gap: 15px;
  }

  .bab-lv-selection-count {
    color: #777783;
    font-size: 12px;
  }

  .bab-lv-bulk-delete {
    height: 33px;
    padding: 0 11px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    border: 1px solid #f0d2d5;
    border-radius: 5px;
    background: #fffafa;
    color: #c83e49;
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;
  }

  .bab-lv-bulk-delete:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  /* =====================================
     PROFILE CARDS
  ===================================== */

  .bab-lv-profiles {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .bab-lv-profile-card {
    position: relative;
    min-height: 104px;
    padding: 16px 45px 16px 17px;
    display: flex;
    align-items: center;
    gap: 15px;
    background: #ffffff;
    border: 1px solid #e7e7ec;
    border-radius: 8px;
    transition: border-color 0.18s ease, background 0.18s ease;
  }

  .bab-lv-profile-selected {
    border-color: #aaa5df;
    background: #fafaff;
  }

  .bab-lv-avatar {
    width: 49px;
    height: 49px;
    flex-shrink: 0;
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    background: #f0f0f5;
    color: #626272;
    font-size: 14px;
    font-weight: 600;
  }

  .bab-lv-avatar-company {
    border-radius: 9px;
  }

  .bab-lv-avatar img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .bab-lv-profile-info {
    min-width: 0;
    flex: 1;
  }

  .bab-lv-contact-info {
    min-width: 150px;
    max-width: 230px;
    padding-left: 14px;
    border-left: 1px solid #e7e7ec;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 5px;
    color: #5550a8;
    font-size: 11px;
    overflow-wrap: anywhere;
  }

  .bab-lv-contact-label,
  .bab-lv-contact-muted {
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }

  .bab-lv-contact-label {
    color: #666674;
    font-weight: 600;
  }

  .bab-lv-contact-muted {
    color: #777783;
  }

  .bab-lv-contact-email {
    color: #3e5fc2;
    text-decoration: none;
  }

  .bab-lv-contact-email:hover {
    text-decoration: underline;
  }

  .bab-lv-contact-value {
    display: inline-flex;
    align-items: center;
    max-width: 100%;
    min-width: 0;
    gap: 2px;
  }

  .bab-lv-email-retry {
    padding: 0;
    border: 0;
    background: transparent;
    color: #3e5fc2;
    font: inherit;
    text-decoration: underline;
    cursor: pointer;
  }

  .bab-lv-record-title {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 9px;
  }

  .bab-lv-record-title h3 {
    margin: 0;
    color: #292933;
    font-size: 14px;
    font-weight: 600;
  }

  .bab-lv-record-type {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 3px 7px;
    border-radius: 4px;
    background: #f4f4f7;
    color: #686876;
    font-size: 10px;
  }

  .bab-lv-profile-info > p {
    margin: 5px 0;
    color: #666674;
    font-size: 12px;
  }

  .bab-lv-profile-meta {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 9px;
    margin-top: 7px;
    color: #777783;
    font-size: 11px;
  }

  .bab-lv-profile-meta span {
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }

  .bab-lv-profile-info > a {
    margin-top: 9px;
    display: inline-flex;
    align-items: center;
    gap: 5px;
    color: #5550a8;
    font-size: 11px;
    text-decoration: none;
  }

  .bab-lv-profile-info > a:hover {
    text-decoration: underline;
  }

  .bab-lv-record-select {
    flex-shrink: 0;
  }

  .bab-lv-record-delete {
    position: absolute;
    top: 12px;
    right: 12px;
    width: 27px;
    height: 27px;
    padding: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border: none;
    border-radius: 5px;
    background: transparent;
    color: #9999a4;
    cursor: pointer;
  }

  .bab-lv-record-delete:hover:not(:disabled) {
    color: #d43c49;
    background: #fff0f1;
  }

  .bab-lv-record-delete:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  /* =====================================
     EMPTY AND LOADING STATES
  ===================================== */

  .bab-lv-empty,
  .bab-lv-state {
    min-height: 240px;
    padding: 35px 20px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    background: #ffffff;
    border: 1px solid #e7e7ec;
    border-radius: 8px;
    color: #8a8a97;
  }

  .bab-lv-empty h3 {
    margin: 14px 0 5px;
    color: #33333d;
    font-size: 15px;
    font-weight: 600;
  }

  .bab-lv-empty p,
  .bab-lv-state p {
    max-width: 420px;
    margin: 5px 0 0;
    color: #82828d;
    font-size: 13px;
    line-height: 1.6;
  }

  /* =====================================
     ERROR
  ===================================== */

  .bab-lv-error {
    min-height: 42px;
    padding: 10px 13px;
    margin-bottom: 15px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    border: 1px solid #f0c8cc;
    border-radius: 6px;
    background: #fff6f6;
    color: #bb3945;
    font-size: 12px;
  }

  .bab-lv-error button {
    padding: 3px;
    display: inline-flex;
    align-items: center;
    border: none;
    background: transparent;
    color: inherit;
    cursor: pointer;
  }

  /* =====================================
     RESPONSIVE
  ===================================== */

  @media (max-width: 900px) {
    .bab-lv-table {
      min-width: 800px;
    }

    .bab-lv-heading h1 {
      font-size: 21px;
    }
  }

  @media (max-width: 600px) {
    .bab-lv-heading {
      align-items: flex-start;
    }

    .bab-lv-heading h1 {
      font-size: 19px;
    }

    .bab-lv-heading p {
      font-size: 12px;
    }

    .bab-lv-refresh {
      height: 33px;
      padding: 0 9px;
      font-size: 12px;
    }

    .bab-lv-selection-toolbar {
      align-items: flex-start;
      flex-direction: column;
    }

    .bab-lv-enrichment-action {
      margin-right: 0;
    }

    .bab-lv-enrichment-menu {
      min-width: 170px;
    }

    .bab-lv-selection-actions {
      width: 100%;
      justify-content: space-between;
    }

    .bab-lv-profile-card {
      padding-left: 10px;
      gap: 10px;
      flex-wrap: wrap;
    }

    .bab-lv-contact-info {
      flex-basis: calc(100% - 60px);
      max-width: none;
      margin-left: 50px;
      padding-left: 0;
      border-left: 0;
    }

    .bab-lv-avatar {
      width: 40px;
      height: 40px;
    }

    .bab-lv-detail-heading {
      align-items: flex-start;
    }
  }

  /* Clearer type hierarchy and calmer table styling */
  .bab-lv-page {
    color: #172033;
  }

  .bab-lv-heading {
    margin-bottom: 22px;
    align-items: flex-start;
  }

  .bab-lv-heading h1 {
    color: #172033;
    font-size: 28px;
    font-weight: 700;
    letter-spacing: -0.6px;
    line-height: 1.2;
  }

  .bab-lv-heading p {
    margin-top: 7px;
    color: #64748b;
    font-size: 15px;
    line-height: 1.5;
  }

  .bab-lv-refresh {
    height: 40px;
    padding: 0 14px;
    border-color: #d7dee8;
    border-radius: 8px;
    color: #334155;
    font-size: 14px;
    font-weight: 600;
  }

  .bab-lv-refresh:hover:not(:disabled) {
    border-color: #aebbd0;
    background: #f8fafc;
  }

  .bab-lv-table-wrapper {
    border-color: #dfe5ed;
    border-radius: 12px;
    box-shadow: 0 1px 3px rgb(15 23 42 / 4%);
  }

  .bab-lv-table thead {
    background: #f8fafc;
  }

  .bab-lv-table th {
    height: 48px;
    color: #526176;
    font-size: 13px;
    font-weight: 650;
    letter-spacing: 0.01em;
    border-bottom-color: #e5eaf1;
  }

  .bab-lv-table-row {
    height: 68px;
  }

  .bab-lv-table-row:hover {
    background: #f8fafc;
  }

  .bab-lv-table td {
    height: 68px;
    color: #475569;
    font-size: 14px;
    border-bottom-color: #edf1f5;
  }

  .bab-lv-list-name-button {
    color: #172033;
    font-size: 14px;
    font-weight: 650;
  }

  .bab-lv-list-name-button:hover {
    color: #1d4ed8;
  }

  .bab-lv-profile-count,
  .bab-lv-date {
    color: #526176;
    font-size: 14px;
  }

  .bab-lv-profile-count {
    font-weight: 600;
  }

  .bab-lv-sharing {
    min-height: 28px;
    border: 1px solid #e2e8f0;
    border-radius: 999px;
    background: #f8fafc;
    color: #475569;
    font-size: 12px;
  }

  .bab-lv-download,
  .bab-lv-delete-list {
    width: 34px;
    height: 34px;
    border: 1px solid transparent;
    border-radius: 8px;
  }

  .bab-lv-download:hover:not(:disabled) {
    border-color: #dbeafe;
    background: #eff6ff;
    color: #1d4ed8;
  }

  .bab-lv-delete-list:hover:not(:disabled) {
    border-color: #fee2e2;
    background: #fef2f2;
  }

  .bab-lv-profile-card {
    border-color: #dfe5ed;
    border-radius: 12px;
    box-shadow: 0 1px 3px rgb(15 23 42 / 4%);
  }

  .bab-lv-profile-card:hover {
    border-color: #cbd5e1;
    box-shadow: 0 4px 12px rgb(15 23 42 / 6%);
  }

  .bab-lv-record-title h3 {
    color: #172033;
    font-size: 16px;
    font-weight: 650;
  }

  .bab-lv-profile-info > p {
    color: #64748b;
    font-size: 14px;
    line-height: 1.5;
  }

  .bab-lv-contact-info {
    color: #334155;
    font-size: 13px;
  }

  .bab-lv-empty,
  .bab-lv-state {
    border: 1px dashed #cbd5e1;
    border-radius: 14px;
    background: #f8fafc;
    color: #64748b;
  }

  .bab-lv-empty h3 {
    color: #172033;
    font-size: 19px;
    font-weight: 650;
  }

  .bab-lv-empty p {
    max-width: 480px;
    color: #64748b;
    font-size: 15px;
    line-height: 1.55;
  }

  @media (max-width: 600px) {
    .bab-lv-heading h1 {
      font-size: 24px;
    }
  }
`;
