
"use client";

import {
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  X,
  ArrowRight,
  Mail,
  Phone,
  Copy,
  Check,
  Download,
  UserRound,
  Building2,
  MapPin,
  BriefcaseBusiness,
  GraduationCap,
} from "lucide-react";
import BlueCircleLoader from "@/components/common/BlueCircleLoader";

import { useEffect, useMemo, useRef, useState } from "react";

import CsvUploadLayout from "@/components/csv-upload/CsvUploadLayout";
import { createClient } from "@/lib/supabase/client";

// ============================================================
// TYPES
// ============================================================

type CsvRow = Record<string, string>;

type SingleEnrichmentType = "email" | "phone";
type EnrichmentType = SingleEnrichmentType | "both";

type EnrichmentStatus = "success" | "empty" | "pending" | "failed";

interface ParsedCsv {
  headers: string[];
  rows: CsvRow[];
}

interface ValidProfile {
  row: CsvRow;
  url: string;
}

interface ProfileData {
  [key: string]: any;
}

interface EnrichmentResult {
  linkedinUrl: string;
  values: string[];
  status: EnrichmentStatus;
  profile?: ProfileData | null;
}

interface BulkEnrichmentTask {
  enrichmentId: string;
  status?: string;
}

// ============================================================
// CSV HELPERS
// ============================================================

function isRecord(value: unknown): value is Record<string, any> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function parseCsv(text: string): ParsedCsv {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let insideQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const next = text[i + 1];

    if (char === '"' && insideQuotes && next === '"') {
      cell += '"';
      i++;
    } else if (char === '"') {
      insideQuotes = !insideQuotes;
    } else if (char === "," && !insideQuotes) {
      row.push(cell.trim());
      cell = "";
    } else if ((char === "\n" || char === "\r") && !insideQuotes) {
      if (char === "\r" && next === "\n") i++;

      row.push(cell.trim());

      if (row.some((value) => value !== "")) {
        rows.push(row);
      }

      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }

  row.push(cell.trim());

  if (row.some((value) => value !== "")) {
    rows.push(row);
  }

  if (rows.length < 2) {
    throw new Error(
      "Your CSV must contain a header row and at least one profile."
    );
  }

  const headers = rows[0].map(
    (header, index) =>
      header.replace(/^\uFEFF/, "") || `Column ${index + 1}`
  );

  const data = rows.slice(1).map((values) => {
    const record: CsvRow = {};

    headers.forEach((header, index) => {
      record[header] = values[index] ?? "";
    });

    return record;
  });

  return { headers, rows: data };
}

function isValidLinkedInUrl(value: string): boolean {
  try {
    const normalized = value.startsWith("www.")
      ? `https://${value}`
      : value.startsWith("linkedin.com/")
        ? `https://${value}`
        : value;

    const url = new URL(normalized);
    const hostname = url.hostname.toLowerCase().replace(/^www\./, "");

    return (
      hostname === "linkedin.com" &&
      /^\/in\/[^/]+\/?$/i.test(url.pathname)
    );
  } catch {
    return false;
  }
}

function normalizeLinkedInUrl(value: string): string {
  try {
    const normalized = value.startsWith("www.")
      ? `https://${value}`
      : value.startsWith("linkedin.com/")
        ? `https://${value}`
        : value;

    const url = new URL(normalized);

    return `linkedin.com${url.pathname
      .replace(/\/+$/, "")
      .toLowerCase()}`;
  } catch {
    return value.trim().toLowerCase();
  }
}

function detectLinkedInColumn(headers: string[]): string {
  const patterns = [
    "linkedin_url",
    "linkedin url",
    "linkedin",
    "profile_url",
    "profile url",
    "profile link",
    "url",
  ];

  return (
    headers.find((header) =>
      patterns.includes(header.toLowerCase().trim())
    ) ?? headers[0]
  );
}

// ============================================================
// PROFILE HELPERS
// ============================================================

// Finds the profile belonging to the current enrichment task.
// Your provider response contains linkedinUrl and rawProfile.url.

function findProfileRecord(
  value: unknown,
  linkedinUrl: string
): ProfileData | null {
  const target = normalizeLinkedInUrl(linkedinUrl);

  function visit(node: unknown, parentKey = ""): ProfileData | null {
    if (Array.isArray(node)) {
      for (const item of node) {
        const found = visit(item);
        if (found) return found;
      }

      return null;
    }

    if (!isRecord(node)) return null;

    const rawProfile = isRecord(node.rawProfile)
      ? node.rawProfile
      : null;

    const possibleUrls = [
      node.linkedinUrl,
      node.linkedin_url,
      node.profileUrl,
      node.profile_url,
      rawProfile?.url,
    ].filter((item): item is string => typeof item === "string");

    if (
      possibleUrls.some(
        (url) => normalizeLinkedInUrl(url) === target
      )
    ) {
      return node;
    }

    // Some provider responses use LinkedIn URLs as object keys.
    if (
      parentKey &&
      parentKey.includes("linkedin.com/in/") &&
      normalizeLinkedInUrl(parentKey) === target
    ) {
      return node;
    }

    for (const [key, child] of Object.entries(node)) {
      const found = visit(child, key);
      if (found) return found;
    }

    return null;
  }

  return visit(value);
}

// The outer response has fullName/title/contact fields.
// rawProfile has full_name/headline/experience/education etc.

function getProfileSource(profile?: ProfileData | null): ProfileData {
  if (!profile) return {};

  return isRecord(profile.rawProfile)
    ? profile.rawProfile
    : profile;
}

function getProfileValue(
  profile: ProfileData | null | undefined,
  ...keys: string[]
): string {
  if (!profile) return "";

  const raw = getProfileSource(profile);

  for (const key of keys) {
    const value = raw[key] ?? profile[key];

    if (
      typeof value === "string" ||
      typeof value === "number"
    ) {
      const normalized = String(value).trim();

      if (normalized) return normalized;
    }
  }

  return "";
}

function getProfileArray(
  profile: ProfileData | null | undefined,
  key: string
): any[] {
  if (!profile) return [];

  const raw = getProfileSource(profile);
  const value = raw[key] ?? profile[key];

  return Array.isArray(value) ? value : [];
}

function getProfileCompany(
  profile?: ProfileData | null
): string {
  if (!profile) return "";

  const raw = getProfileSource(profile);

  const company =
    raw.company ??
    profile.company;

  if (typeof company === "string") {
    return company.trim();
  }

  if (isRecord(company)) {
    return company.name ?? "";
  }

  const experience = getProfileArray(profile, "experience");

  const currentExperience = experience.find(
    (item) => item?.is_current
  );

  return currentExperience?.company_name ?? "";
}

function getProfileName(
  profile?: ProfileData | null
): string {
  return (
    getProfileValue(profile, "full_name", "fullName", "name") ||
    "Unknown profile"
  );
}

// ============================================================
// API HELPERS
// ============================================================

function getBackendMessage(data: unknown): string | null {
  if (isRecord(data) && typeof data.message === "string") {
    return data.message;
  }

  return null;
}

function getTaskStatus(value: unknown): string {
  const recognizedStatuses = [
    "FINISHED",
    "COMPLETED",
    "SUCCESS",
    "FAILED",
    "ERROR",
    "PENDING",
    "PROCESSING",
    "IN_PROGRESS",
    "STARTED",
  ];

  function search(node: unknown): string {
    if (Array.isArray(node)) {
      for (const item of node) {
        const result = search(item);
        if (result) return result;
      }

      return "";
    }

    if (!isRecord(node)) return "";

    if (typeof node.status === "string") {
      const status = node.status.toUpperCase();

      if (recognizedStatuses.includes(status)) {
        return status;
      }
    }

    for (const key of [
      "data",
      "result",
      "response",
      "profile",
    ]) {
      if (node[key] !== undefined) {
        const result = search(node[key]);
        if (result) return result;
      }
    }

    return "";
  }

  return search(value);
}

// ============================================================
// CONTACT EXTRACTION
// ============================================================

function extractContactValues(
  value: unknown,
  type: SingleEnrichmentType
): string[] {
  const values = new Set<string>();

  function add(item: unknown) {
    if (typeof item !== "string" && typeof item !== "number") {
      return;
    }

    const normalized = String(item).trim();

    if (!normalized) return;

    if (
      type === "email" &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)
    ) {
      return;
    }

    if (
      type === "phone" &&
      !/^\+?[\d\s().-]{7,25}$/.test(normalized)
    ) {
      return;
    }

    values.add(normalized);
  }

  function extractField(
    node: unknown,
    field: "email" | "number"
  ) {
    if (Array.isArray(node)) {
      node.forEach((item) => {
        if (isRecord(item)) {
          extractField(item[field], field);

          if (field === "number") {
            extractField(item.phoneNumber, field);
            extractField(item.phone_number, field);
            extractField(item.phone, field);
          }
        } else {
          add(item);
        }
      });

      return;
    }

    if (isRecord(node)) {
      extractField(node[field], field);

      if (field === "number") {
        extractField(node.phoneNumber, field);
        extractField(node.phone_number, field);
        extractField(node.phone, field);
      }

      return;
    }

    add(node);
  }

  function visit(node: unknown) {
    if (Array.isArray(node)) {
      node.forEach(visit);
      return;
    }

    if (!isRecord(node)) return;

    for (const [key, child] of Object.entries(node)) {
      const normalizedKey = key.toLowerCase().replace(/[_-]/g, "");

      if (type === "email") {
        if (
          [
            "email",
            "workemail",
            "personalemail",
            "emails",
            "workemails",
            "personalemails",
            "allemails",
          ].includes(normalizedKey)
        ) {
          extractField(child, "email");
        }
      }

      if (type === "phone") {
        if (
          [
            "phone",
            "phonenumber",
            "phonenumbers",
            "allphones",
            "mobile",
            "mobilenumber",
            "mobilenumbers",
          ].includes(normalizedKey)
        ) {
          extractField(child, "number");
        }
      }

      if (isRecord(child) || Array.isArray(child)) {
        visit(child);
      }
    }
  }

  visit(value);

  return Array.from(values);
}

// ============================================================
// ENRICHMENT STATUS POLLING
// ============================================================




async function fetchEnrichmentStatus(
  backendUrl: string,
  accessToken: string,
  enrichmentId: string
): Promise<unknown> {
  const response = await fetch(
    `${backendUrl}/api/enrichment/status/${encodeURIComponent(
      enrichmentId
    )}`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      cache: "no-store",
    }
  );

  const data: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      getBackendMessage(data) ||
        `Unable to retrieve enrichment status (${response.status}).`
    );
  }

  return data;
}

async function waitForEnrichmentResult(
  backendUrl: string,
  accessToken: string,
  task: BulkEnrichmentTask,
  type: SingleEnrichmentType,
  linkedinUrl: string
): Promise<{
  values: string[];
  status: EnrichmentStatus;
  profile: ProfileData | null;
}> {
  const maxAttempts = 12;
  const delayMs = 2000;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const data = await fetchEnrichmentStatus(
      backendUrl,
      accessToken,
      task.enrichmentId
    );

    const taskStatus = getTaskStatus(data);
    const values = extractContactValues(data, type);

    const profile = findProfileRecord(data, linkedinUrl);

    if (["FAILED", "ERROR"].includes(taskStatus)) {
      return {
        values: [],
        status: "failed",
        profile,
      };
    }

    if (
      ["FINISHED", "COMPLETED", "SUCCESS"].includes(taskStatus)
    ) {
      return {
        values,
        status: values.length ? "success" : "empty",
        profile,
      };
    }

    // Some completed responses contain the profile record without
    // a separate status property.
    if (profile && (values.length > 0 || profile.rawProfile)) {
      return {
        values,
        status: values.length ? "success" : "empty",
        profile,
      };
    }

    if (attempt < maxAttempts - 1) {
      await new Promise((resolve) =>
        setTimeout(resolve, delayMs)
      );
    }
  }

  return {
    values: [],
    status: "pending",
    profile: null,
  };
}

// ============================================================
// COMPONENT
// ============================================================

export default function CsvUploadPage() {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [copiedValue, setCopiedValue] = useState<string | null>(null);
  const [isDownloadingCsv, setIsDownloadingCsv] = useState(false);
  const [csvDownloadError, setCsvDownloadError] = useState("");

  const supabase = useMemo(() => createClient(), []);

  // ----------------------------------------------------------
  // CSV STATE
  // ----------------------------------------------------------

  const [fileName, setFileName] = useState("");
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<CsvRow[]>([]);
  const [selectedColumn, setSelectedColumn] = useState("");

  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  // ----------------------------------------------------------
  // ENRICHMENT STATE
  // ----------------------------------------------------------

  const [enrichmentType, setEnrichmentType] =
    useState<EnrichmentType>("email");

  const [isEnriching, setIsEnriching] = useState(false);
  const [enrichmentError, setEnrichmentError] = useState("");
  const [enrichmentMessage, setEnrichmentMessage] = useState("");

  const [emailResults, setEmailResults] =
    useState<EnrichmentResult[]>([]);

  const [phoneResults, setPhoneResults] =
    useState<EnrichmentResult[]>([]);

  const [hasEmailEnriched, setHasEmailEnriched] = useState(false);
  const [hasPhoneEnriched, setHasPhoneEnriched] = useState(false);

  // ----------------------------------------------------------
// ENRICHMENT CREDITS
// ----------------------------------------------------------

const [emailCredits, setEmailCredits] = useState(0);
const [phoneCredits, setPhoneCredits] = useState(0);
const [creditsLoading, setCreditsLoading] = useState(true);
const [creditsError, setCreditsError] = useState("");

async function refreshCredits() {
  setCreditsLoading(true);
  setCreditsError("");

  try {
    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();

    if (sessionError || !session?.access_token) {
      throw new Error("Unable to verify your session.");
    }

    const workspaceId = localStorage.getItem("bab_workspace_id");

    if (!workspaceId) {
      throw new Error("Workspace information is missing.");
    }

    const backendUrl = (
      process.env.NEXT_PUBLIC_BACKEND_URL ||
      "http://localhost:5001"
    ).replace(/\/+$/, "");

    const response = await fetch(
      `${backendUrl}/api/enrichment/credits`,
      {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
          "X-Workspace-Id": workspaceId,
        },
        cache: "no-store",
      }
    );

    const data = await response.json();

    if (!response.ok || !data?.success || !data?.data) {
      throw new Error(
        data?.message || "Unable to retrieve enrichment credits."
      );
    }

    setEmailCredits(Number(data.data.emailCredits) || 0);
    setPhoneCredits(Number(data.data.phoneCredits) || 0);
  } catch (error) {
    setCreditsError(
      error instanceof Error
        ? error.message
        : "Unable to retrieve enrichment credits."
    );
  } finally {
    setCreditsLoading(false);
  }
}

useEffect(() => {
  void refreshCredits();
}, []);

  // ==========================================================
  // COPY CONTACT
  // ==========================================================

  async function handleCopy(value: string) {
    try {
      await navigator.clipboard.writeText(value);

      setCopiedValue(value);

      setTimeout(() => {
        setCopiedValue((current) =>
          current === value ? null : current
        );
      }, 1500);
    } catch (error) {
      console.error("Unable to copy contact value:", error);
    }
  }

  // ==========================================================
  // VALIDATE CSV PROFILES
  // ==========================================================

  const results = useMemo(() => {
    const seen = new Set<string>();

    const valid: ValidProfile[] = [];
    const invalid: CsvRow[] = [];
    const duplicates: CsvRow[] = [];

    if (!selectedColumn) {
      return { valid, invalid, duplicates };
    }

    rows.forEach((row) => {
      const url = (row[selectedColumn] ?? "").trim();

      if (!isValidLinkedInUrl(url)) {
        invalid.push(row);
        return;
      }

      const normalized = normalizeLinkedInUrl(url);

      if (seen.has(normalized)) {
        duplicates.push(row);
        return;
      }

      seen.add(normalized);
      valid.push({ row, url });
    });

    return { valid, invalid, duplicates };
  }, [rows, selectedColumn]);

  const requiredCredits = results.valid.length;

const canEnrichEmail =
  !creditsLoading &&
  emailCredits >= requiredCredits &&
  requiredCredits > 0;

const canEnrichPhone =
  !creditsLoading &&
  phoneCredits >= requiredCredits &&
  requiredCredits > 0;

const canEnrichBoth =
  canEnrichEmail && canEnrichPhone;

const canEnrichSelectedType =
  enrichmentType === "email"
    ? canEnrichEmail
    : enrichmentType === "phone"
      ? canEnrichPhone
      : canEnrichBoth;

  // ==========================================================
  // COMBINE EMAIL AND PHONE RESULTS
  // ==========================================================

  const combinedResults = useMemo(() => {
    const emailMap = new Map<string, EnrichmentResult>();
    const phoneMap = new Map<string, EnrichmentResult>();

    emailResults.forEach((item) => {
      emailMap.set(normalizeLinkedInUrl(item.linkedinUrl), item);
    });

    phoneResults.forEach((item) => {
      phoneMap.set(normalizeLinkedInUrl(item.linkedinUrl), item);
    });

    return results.valid.map((profile) => {
      const key = normalizeLinkedInUrl(profile.url);

      const email = emailMap.get(key);
      const phone = phoneMap.get(key);

      return {
        linkedinUrl: profile.url,
        email,
        phone,
        profile: email?.profile ?? phone?.profile ?? null,
      };
    });
  }, [results.valid, emailResults, phoneResults]);

  // ==========================================================
  // HANDLE CSV FILE
  // ==========================================================

  async function handleFile(file?: File) {
    if (!file) return;

    setError("");
    setEnrichmentError("");
    setEnrichmentMessage("");

    setEmailResults([]);
    setPhoneResults([]);

    setHasEmailEnriched(false);
    setHasPhoneEnriched(false);

    if (!file.name.toLowerCase().endsWith(".csv")) {
      setError("Please upload a CSV file.");
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setError("File size must be less than 10 MB.");
      return;
    }

    setIsProcessing(true);

    try {
      const content = await file.text();
      const parsed = parseCsv(content);

      setFileName(file.name);
      setHeaders(parsed.headers);
      setRows(parsed.rows);
      setSelectedColumn(detectLinkedInColumn(parsed.headers));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to read this CSV file."
      );

      setFileName("");
      setHeaders([]);
      setRows([]);
      setSelectedColumn("");
    } finally {
      setIsProcessing(false);
    }
  }

  // ==========================================================
  // RESET CSV
  // ==========================================================

  function resetUpload() {
    setFileName("");
    setHeaders([]);
    setRows([]);
    setSelectedColumn("");

    setError("");
    setEnrichmentError("");
    setEnrichmentMessage("");

    setEmailResults([]);
    setPhoneResults([]);

    setHasEmailEnriched(false);
    setHasPhoneEnriched(false);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  // ==========================================================
  // ENRICHMENT FUNCTION
  // ==========================================================

  async function handleEnrichment() {
  if (!results.valid.length || isEnriching) return;

  if (creditsLoading) {
    setEnrichmentError("Please wait while we check your credits.");
    return;
  }

  if (creditsError) {
    setEnrichmentError("Unable to verify credits. Please try again.");
    return;
  }

  if (!canEnrichSelectedType) {
    setEnrichmentError(
      `Not enough credits for ${enrichmentType === "both" ? "email and phone" : enrichmentType} enrichment.`
    );
    return;
  }

    // Skip any enrichment type that has already been attempted for this CSV.
    const selectedTypes: SingleEnrichmentType[] =
  enrichmentType === "both"
    ? ["email", "phone"]
    : [enrichmentType];

const typesToFetch: SingleEnrichmentType[] = selectedTypes.filter(
  (type) =>
    type === "email" ? !hasEmailEnriched : !hasPhoneEnriched
);

    if (!typesToFetch.length) return;

    setIsEnriching(true);
    setEnrichmentError("");
    setEnrichmentMessage("");

    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError || !session?.access_token) {
        throw new Error(
          "Your session has expired. Please sign in again."
        );
      }

      const backendUrl = (
        process.env.NEXT_PUBLIC_BACKEND_URL ||
        "http://localhost:5001"
      ).replace(/\/+$/, "");

      const linkedinUrls = results.valid.map((item) => item.url);
      const messages: string[] = [];

      for (const type of typesToFetch) {
        const endpoint =
          type === "email" ? "fetch-email" : "fetch-phone";

        const response = await fetch(
          `${backendUrl}/api/enrichment/${endpoint}`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${session.access_token}`,
            },
            body: JSON.stringify({ urls: linkedinUrls }),
          }
        );

        const bulkData: unknown = await response.json().catch(() => null);

        if (!response.ok) {
          throw new Error(
            getBackendMessage(bulkData) ||
              `${type === "email" ? "Email" : "Phone"} enrichment request failed.`
          );
        }

        if (!isRecord(bulkData) || !Array.isArray(bulkData.data)) {
          throw new Error(
            `The ${type} API did not return the expected task list.`
          );
        }

        const tasks = bulkData.data as BulkEnrichmentTask[];

        if (tasks.length !== linkedinUrls.length) {
          throw new Error(
            `Expected ${linkedinUrls.length} ${type} tasks, but received ${tasks.length}.`
          );
        }

        if (
          tasks.some(
            (task) =>
              !isRecord(task) ||
              typeof task.enrichmentId !== "string"
          )
        ) {
          throw new Error(
            `One or more ${type} enrichment task IDs are missing.`
          );
        }

        const completedResults = await Promise.all(
          tasks.map(async (task, index) => {
            try {
              const result = await waitForEnrichmentResult(
                backendUrl,
                session.access_token,
                task,
                type,
                linkedinUrls[index]
              );

              return {
                linkedinUrl: linkedinUrls[index],
                values: result.values,
                status: result.status,
                profile: result.profile,
              } satisfies EnrichmentResult;
            } catch (error) {
              console.error(
                `${type} status retrieval failed for ${linkedinUrls[index]}:`,
                error
              );

              return {
                linkedinUrl: linkedinUrls[index],
                values: [],
                status: "failed",
                profile: null,
              } satisfies EnrichmentResult;
            }
          })
        );

        if (type === "email") {
          setEmailResults(completedResults);
          setHasEmailEnriched(true);
        } else {
          setPhoneResults(completedResults);
          setHasPhoneEnriched(true);
        }

        const foundCount = completedResults.filter(
          (item) => item.values.length > 0
        ).length;
        const failedCount = completedResults.filter(
          (item) => item.status === "failed"
        ).length;
        const pendingCount = completedResults.filter(
          (item) => item.status === "pending"
        ).length;

        messages.push(
          `${type === "email" ? "Email" : "Phone"}: ${foundCount} profiles with results, ${failedCount} failed, ${pendingCount} pending`
        );
      }

      setEnrichmentMessage(messages.join(" | "));
await refreshCredits();
    } catch (err) {
      setEnrichmentError(
        err instanceof Error
          ? err.message
          : "Something went wrong during enrichment."
      );
    } finally {
      setIsEnriching(false);
    }
  }

  // ==========================================================
  // RESULT COUNTS
  // ==========================================================

  const successfulEmailCount = emailResults.filter(
    (item) => item.values.length > 0
  ).length;

  const successfulPhoneCount = phoneResults.filter(
    (item) => item.values.length > 0
  ).length;

  const profilesWithDetails = combinedResults.filter(
    (item) => item.profile
  ).length;

  // ==========================================================
  // RESULT CELL
  // ==========================================================

  function renderContactResult(
    result: EnrichmentResult | undefined,
    type: SingleEnrichmentType
  ) {
    if (!result) {
      return (
        <span className="csv-result-muted">
          Not fetched yet
        </span>
      );
    }

    if (result.values.length > 0) {
      return (
        <div className="csv-result-values">
          {result.values.map((value) => (
            <span key={value} className="csv-contact-value">
              {type === "email" ? (
                <Mail size={14} />
              ) : (
                <Phone size={14} />
              )}

              <span className="csv-contact-text">
                {value}
              </span>

              <button
                type="button"
                className="csv-copy-button"
                onClick={() => handleCopy(value)}
                title={
                  copiedValue === value
                    ? "Copied!"
                    : `Copy ${type}`
                }
                aria-label={`Copy ${type}: ${value}`}
              >
                {copiedValue === value ? (
                  <Check size={14} />
                ) : (
                  <Copy size={14} />
                )}
              </button>
            </span>
          ))}
        </div>
      );
    }

    if (result.status === "empty") {
      return (
        <span className="csv-result-muted">
          No {type} found
        </span>
      );
    }

    if (result.status === "failed") {
      return (
        <span className="csv-result-muted">
          Not found
        </span>
      );
    }

    return (
      <span className="csv-result-muted">
        <BlueCircleLoader size={10} label={`Processing ${type}`} />
      </span>
    );
  }

  async function handleDownloadCsv() {
    if (!combinedResults.length || isDownloadingCsv) return;

    setIsDownloadingCsv(true);
    setCsvDownloadError("");

    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError || !session?.access_token) {
        throw new Error("Your session has expired. Please sign in again.");
      }

      const backendUrl = (
        process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:5001"
      ).replace(/\/+$/, "");

      // Preserve the email and phone values already fetched by the existing
      // enrichment workflow. The backend fetches the remaining profile data.
      const profiles = combinedResults.map((item) => ({
        linkedinUrl: item.linkedinUrl,
        emails: item.email?.values ?? [],
        phones: item.phone?.values ?? [],
      }));

      const response = await fetch(
        `${backendUrl}/api/enrichment/download-csv`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({ profiles }),
        }
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => null);
        throw new Error(
          getBackendMessage(errorData) ||
            `CSV download failed (${response.status}).`
        );
      }

      const blob = await response.blob();
      if (!blob.size) {
        throw new Error("The server returned an empty CSV file.");
      }

      const contentDisposition = response.headers.get("content-disposition");
      const filenameMatch = contentDisposition?.match(
        /filename\*?=(?:UTF-8''|\")?([^;\"]+)/i
      );
      const filename = filenameMatch?.[1]
        ? decodeURIComponent(filenameMatch[1].replace(/\"/g, "").trim())
        : `${fileName.replace(/\.csv$/i, "") || "enriched-profiles"}_enriched.csv`;

      const downloadUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = downloadUrl;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(downloadUrl);
    } catch (error) {
      setCsvDownloadError(
        error instanceof Error ? error.message : "Unable to download CSV file."
      );
    } finally {
      setIsDownloadingCsv(false);
    }
  }

  // UI
  // ==========================================================

  return (
    <CsvUploadLayout>
      <div className="csv-upload-page">
        <div className="csv-page-header">
          <div>
            <h1>CSV Bulk Enrichment</h1>
            <p>
              Upload a CSV containing LinkedIn profile URLs to
              enrich multiple people and download their profile
              information as a downloadable CSV file.
            </p>
          </div>
        </div>

        {!rows.length ? (
          <section
            className={`csv-upload-dropzone ${
              dragging ? "dragging" : ""
            }`}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              handleFile(event.dataTransfer.files[0]);
            }}
          >
            <div className="csv-upload-icon">
              <FileSpreadsheet size={32} />
            </div>

            <h2>Upload your CSV file</h2>

            <p>
              Drag and drop your CSV here, or select a file from
              your computer.
            </p>

            <button
  type="button"
  className="csv-primary-button"
  onClick={() => fileInputRef.current?.click()}
  disabled={isProcessing}
>
  {isProcessing ? (
    <BlueCircleLoader size={14} label="Reading CSV file" />
  ) : (
    <>
      <Upload size={17} />
      Choose CSV file
    </>
  )}
</button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              hidden
              onChange={(event) =>
                handleFile(event.target.files?.[0])
              }
            />

            <span className="csv-upload-hint">
              CSV files only · Maximum size 10 MB
            </span>

            {error && (
              <div className="csv-error-message" role="alert">
                <AlertCircle size={16} />
                {error}
              </div>
            )}
          </section>
        ) : (
          <>
            {/* FILE INFORMATION */}

            <section className="csv-file-card">
              <div className="csv-file-info">
                <FileSpreadsheet size={25} />

                <div>
                  <strong>{fileName}</strong>
                  <span>
                    {rows.length.toLocaleString()} rows detected
                  </span>
                </div>
              </div>

              <button
                type="button"
                className="csv-remove-button"
                onClick={resetUpload}
                disabled={isEnriching}
              >
                <X size={17} />
                Remove file
              </button>
            </section>

            {/* PROFILE PREVIEW */}

            <section className="csv-preview-card">
              <div className="csv-preview-header">
                <div>
                  <h3>Profile preview</h3>
                  <p>
                    Showing the first{" "}
                    {Math.min(results.valid.length, 10)} valid profiles.
                  </p>
                </div>

                <span className="csv-valid-badge">
                  {results.valid.length} ready
                </span>
              </div>

              {results.valid.length > 0 ? (
                <div className="csv-table-wrapper">
                  <table className="csv-preview-table">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>LinkedIn URL</th>
                        <th>Status</th>
                      </tr>
                    </thead>

                    <tbody>
                      {results.valid.slice(0, 10).map((item, index) => (
                        <tr key={`${item.url}-${index}`}>
                          <td>{index + 1}</td>

                          <td>
                            <a
                              href={item.url}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              {item.url}
                            </a>
                          </td>

                          <td>
                            <span className="csv-row-valid">
                              <CheckCircle2 size={14} />
                              Valid
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="csv-empty-preview">
                  <AlertCircle size={22} />
                  <p>No valid LinkedIn profile URLs were found.</p>
                </div>
              )}

              {results.invalid.length > 0 && (
                <details className="csv-invalid-details">
                  <summary>
                    View {results.invalid.length} invalid rows
                  </summary>

                  <ul>
                    {results.invalid.slice(0, 20).map((row, index) => (
                      <li key={index}>
                        {row[selectedColumn] || "(empty URL)"}
                      </li>
                    ))}
                  </ul>
                </details>
              )}

              {results.duplicates.length > 0 && (
                <p className="csv-result-muted">
                  {results.duplicates.length} duplicate profile URL(s)
                  excluded.
                </p>
              )}
            </section>

            {/* ENRICHMENT TYPE */}

            <section className="csv-column-card">
              <div>
                <h3>Choose enrichment type</h3>
              </div>

              <select
  value={enrichmentType}
  onChange={(event) => {
    setEnrichmentType(
      event.target.value as EnrichmentType
    );
    setEnrichmentMessage("");
    setEnrichmentError("");
  }}
  disabled={isEnriching || creditsLoading}
>
  <option value="email" disabled={!canEnrichEmail}>
    Email addresses {!creditsLoading && !canEnrichEmail
      ? `(Insufficient credits: ${emailCredits}/${requiredCredits})`
      : ""}
  </option>

  <option value="phone" disabled={!canEnrichPhone}>
    Phone numbers {!creditsLoading && !canEnrichPhone
      ? `(Insufficient credits: ${phoneCredits}/${requiredCredits})`
      : ""}
  </option>

  <option value="both" disabled={!canEnrichBoth}>
    Both email and phone {!creditsLoading && !canEnrichBoth
      ? "(Insufficient credits)"
      : ""}
  </option>
</select>

<div style={{ marginTop: "12px", fontSize: "16px" }}>
  {creditsLoading ? (
    <p>Checking your enrichment credits...</p>
  ) : creditsError ? (
    <p style={{ color: "#dc2626" }}>{creditsError}</p>
  ) : (
    <>
      <p>
        Email credits: <strong>{emailCredits}</strong>
        {" | "}
        Phone credits: <strong>{phoneCredits}</strong>
      </p>

      {!canEnrichEmail && requiredCredits > 0 && (
        <p style={{ color: "#dc2626", marginTop: "5px" }}>
          Not enough email credits. You need {requiredCredits} credits.
        </p>
      )}

      {!canEnrichPhone && requiredCredits > 0 && (
        <p style={{ color: "#dc2626", marginTop: "5px" }}>
          Not enough phone credits. You need {requiredCredits} credits.
        </p>
      )}
    </>
  )}
</div>
</section>

            {/* ERRORS */}

            {enrichmentError && (
              <div className="csv-error-message" role="alert">
                <AlertCircle size={16} />
                {enrichmentError}
              </div>
            )}

            {/* LOADING */}

            {isEnriching && (
              <div className="csv-enrichment-loading">
                <BlueCircleLoader size={18} label="Enriching CSV contacts" />
              </div>
            )}

            {/* ENRICHMENT SUMMARY */}

            

            {/* RESULTS */}

            {(hasEmailEnriched || hasPhoneEnriched) && (
              <section className="csv-preview-card">
                <div className="csv-preview-header">
                  <div>
                    <h3>Enrichment results</h3>
                    
                  </div>

                  {/* <span className="csv-valid-badge">
                    {profilesWithDetails} profiles retrieved
                  </span> */}
                  <span className="csv-valid-badge">
                   profiles retrieved
                  </span>
                </div>

                {/* SUMMARY COUNTS */}

                

                {/* RESULT TABLE */}

                

                {/* PROFILE DETAILS */}

                
                {/* CSV DOWNLOAD */}

                {csvDownloadError && (
                  <div className="csv-error-message" role="alert">
                    <AlertCircle size={16} />
                    {csvDownloadError}
                  </div>
                )}

                <div className="csv-footer-actions">
                  <button
                    type="button"
                    className="csv-primary-button"
                    onClick={handleDownloadCsv}
                    disabled={isDownloadingCsv || isEnriching}
                  >
                    {isDownloadingCsv ? (
                      <BlueCircleLoader size={14} label="Generating CSV" />
                    ) : (
                      <Download size={17} />
                    )}
                    {!isDownloadingCsv && "Download CSV"}
                  </button>

                </div>
              </section>
            )}

            {/* FOOTER ACTIONS */}

            <div className="csv-footer-actions">
              <button
                type="button"
                className="csv-secondary-button"
                onClick={resetUpload}
                disabled={isEnriching}
              >
                Start over
              </button>

              <button
  type="button"
  className="csv-primary-button"
  disabled={
    results.valid.length === 0 ||
    isEnriching ||
    creditsLoading ||
    !!creditsError ||
    !canEnrichSelectedType ||
    (enrichmentType === "email" && hasEmailEnriched) ||
    (enrichmentType === "phone" && hasPhoneEnriched) ||
    (enrichmentType === "both" && hasEmailEnriched && hasPhoneEnriched)
  }
  onClick={handleEnrichment}
>
                {isEnriching ? (
                  <BlueCircleLoader size={14} label="Enriching contacts" />
                ) : enrichmentType === "email" && hasEmailEnriched ? (
                  "Emails Already Fetched"
                ) : enrichmentType === "phone" && hasPhoneEnriched ? (
                  "Phones Already Fetched"
                ) : enrichmentType === "both" && hasEmailEnriched && hasPhoneEnriched ? (
                  "Email & Phone Already Fetched"
                ) : (
                  <>
                    {enrichmentType === "both"
                      ? hasEmailEnriched
                        ? `Fetch Phones (${results.valid.length})`
                        : hasPhoneEnriched
                          ? `Fetch Emails (${results.valid.length})`
                          : `Fetch Email & Phone (${results.valid.length})`
                      : enrichmentType === "email"
                        ? `Fetch Emails (${results.valid.length})`
                        : `Fetch Phones (${results.valid.length})`}
                    <ArrowRight size={17} />
                  </>
                )}
              </button>
            </div>
          </>
        )}
      </div>
    </CsvUploadLayout>
  );
}
