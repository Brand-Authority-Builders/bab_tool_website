
import { Router, Request, Response } from "express";

const router = Router();

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY =
  process.env.SUPABASE_ANON_KEY ||
  process.env.SUPABASE_PUBLISHABLE_KEY;

const PHONE_ENRICHMENT_URL =
  process.env.PHONE_ENRICHMENT_URL;
const EMAIL_BULK_ENRICHMENT_URL =
  "https://5u5sg3hx9k.execute-api.ap-southeast-2.amazonaws.com/api/enrichment/fetch-email";
const ENRICHMENT_STATUS_API_URL =
  "https://ijdygydbf9.execute-api.ap-southeast-2.amazonaws.com/api/enrichment/status";

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function normalizeLinkedInUrl(value: string): string {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    return `${host}${url.pathname.replace(/\/+$/, "").toLowerCase()}`;
  } catch {
    return value.trim().toLowerCase().replace(/\/+$/, "");
  }
}

function isLinkedInProfileUrl(value: unknown): value is string {
  if (typeof value !== "string" || !value.trim()) return false;
  try {
    const url = new URL(value);
    return ["linkedin.com", "www.linkedin.com"].includes(url.hostname) && url.pathname.startsWith("/in/");
  } catch {
    return false;
  }
}

function findEnrichmentTask(value: unknown): { enrichmentId: string; status: string } | null {
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findEnrichmentTask(item);
      if (found) return found;
    }
    return null;
  }
  if (!isRecord(value)) return null;

  if (typeof value.enrichmentId === "string") {
    return {
      enrichmentId: value.enrichmentId,
      status: typeof value.status === "string" ? value.status : "UNKNOWN",
    };
  }

  for (const child of Object.values(value)) {
    const found = findEnrichmentTask(child);
    if (found) return found;
  }
  return null;
}

function findEnrichmentTasks(value: unknown): Array<{ enrichmentId: string; status: string }> {
  const tasks = new Map<string, { enrichmentId: string; status: string }>();
  const visit = (node: unknown) => {
    if (Array.isArray(node)) {
      node.forEach(visit);
      return;
    }
    if (!isRecord(node)) return;
    if (typeof node.enrichmentId === "string" && node.enrichmentId.trim()) {
      const enrichmentId = node.enrichmentId.trim();
      tasks.set(enrichmentId, {
        enrichmentId,
        status: typeof node.status === "string" ? node.status : "UNKNOWN",
      });
    }
    Object.values(node).forEach(visit);
  };
  visit(value);
  return Array.from(tasks.values());
}

function findEnrichmentStatus(value: unknown): string | null {
  if (Array.isArray(value)) {
    for (const item of value) {
      const status = findEnrichmentStatus(item);
      if (status) return status;
    }
    return null;
  }
  if (!isRecord(value)) return null;
  if (typeof value.status === "string") return value.status;
  for (const child of Object.values(value)) {
    const status = findEnrichmentStatus(child);
    if (status) return status;
  }
  return null;
}

function findMatchingProfileRecord(value: unknown, linkedinUrl: string): JsonRecord | null {
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findMatchingProfileRecord(item, linkedinUrl);
      if (found) return found;
    }
    return null;
  }
  if (!isRecord(value)) return null;

  if (
    typeof value.linkedinUrl === "string" &&
    normalizeLinkedInUrl(value.linkedinUrl) === normalizeLinkedInUrl(linkedinUrl)
  ) {
    return value;
  }

  for (const child of Object.values(value)) {
    const found = findMatchingProfileRecord(child, linkedinUrl);
    if (found) return found;
  }
  return null;
}

function getPhoneNumbers(record: JsonRecord): string[] {
  const numbers = new Set<string>();
  const addNumber = (value: unknown) => {
    if (typeof value === "string" || typeof value === "number") {
      const normalized = String(value).trim();
      if (normalized) numbers.add(normalized);
    }
  };

  addNumber(record.phone);
  if (Array.isArray(record.phone)) record.phone.forEach(addNumber);

  if (Array.isArray(record.allPhones)) {
    for (const entry of record.allPhones) {
      if (isRecord(entry)) addNumber(entry.number);
    }
  }

  if (isRecord(record.rawProfile)) {
    const rawPhone = record.rawProfile.phone;
    if (Array.isArray(rawPhone)) rawPhone.forEach(addNumber);
    else addNumber(rawPhone);
  }

  return Array.from(numbers);
}

function findEmailResultContainer(
  value: unknown,
  linkedinUrl: string,
  enrichmentId: string
): JsonRecord | null {
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findEmailResultContainer(item, linkedinUrl, enrichmentId);
      if (found) return found;
    }
    return null;
  }
  if (!isRecord(value)) return null;

  const result = isRecord(value.result) ? value.result : null;
  const profile = isRecord(value.profile) ? value.profile : null;
  const resultUrl = typeof result?.linkedinUrl === "string" ? result.linkedinUrl : "";
  const profileUrl = typeof profile?.profileUrl === "string" ? profile.profileUrl : "";
  const hasProfileUrl = Boolean(resultUrl || profileUrl);
  const profileUrlMatches = [resultUrl, profileUrl].some(
    (url) => url && normalizeLinkedInUrl(url) === normalizeLinkedInUrl(linkedinUrl)
  );
  if (
    (hasProfileUrl && profileUrlMatches) ||
    (!hasProfileUrl && value.id === enrichmentId)
  ) {
    return value;
  }

  for (const child of Object.values(value)) {
    const found = findEmailResultContainer(child, linkedinUrl, enrichmentId);
    if (found) return found;
  }
  return null;
}

function getEmailAddresses(container: JsonRecord): string[] {
  const emails = new Map<string, string>();
  const addEmail = (value: unknown) => {
    if (typeof value !== "string") return;
    const email = value.trim();
    if (email) emails.set(email.toLowerCase(), email);
  };
  const addEmailEntries = (value: unknown) => {
    if (!Array.isArray(value)) return;
    for (const entry of value) {
      if (isRecord(entry)) addEmail(entry.email);
      else addEmail(entry);
    }
  };

  const result = isRecord(container.result) ? container.result : {};
  const rawProfile = isRecord(result.rawProfile) ? result.rawProfile : {};
  addEmail(result.email);
  addEmailEntries(result.allEmails);
  addEmailEntries(rawProfile.emails);
  addEmailEntries(rawProfile.work_emails);
  addEmailEntries(rawProfile.personal_emails);
  addEmailEntries(container.emails);
  return Array.from(emails.values());
}

function getEnrichmentEndpoint(type: "phone" | "email"): string {
  const endpoint = new URL(PHONE_ENRICHMENT_URL!);
  endpoint.pathname = `/api/enrichment/fetch-${type}`;
  endpoint.search = "";
  endpoint.hash = "";
  return endpoint.toString();
}

async function readJson(response: globalThis.Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

async function retrieveCompletedPhoneRecord(
  enrichmentId: string,
  linkedinUrl: string,
  accessToken: string
): Promise<{ response: globalThis.Response; data: unknown; record: JsonRecord | null }> {
  const enrichmentUrl = new URL(PHONE_ENRICHMENT_URL!);
  const statusUrl = new URL(
    `/api/enrichment/status/${encodeURIComponent(enrichmentId)}`,
    enrichmentUrl.origin
  );
  const response = await fetch(statusUrl, {
    method: "GET",
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const data = await readJson(response);

  return {
    response,
    data,
    record: response.ok ? findMatchingProfileRecord(data, linkedinUrl) : null,
  };
}

// ==================================================
// GET /api/enrichment/status/:enrichmentId
// Authenticated server-side proxy avoids browser CORS preflight against the
// external status API while preserving the provider's response and status.
// ==================================================

router.get("/status/:enrichmentId", async (req: Request, res: Response) => {
  const enrichmentId = req.params.enrichmentId;
  try {
    if (!SUPABASE_URL || !SUPABASE_KEY) {
      return res.status(500).json({ success: false, message: "Server configuration error" });
    }
    if (typeof enrichmentId !== "string" || !/^[a-z0-9-]{16,128}$/i.test(enrichmentId)) {
      return res.status(400).json({ success: false, message: "A valid enrichment ID is required." });
    }

    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith("Bearer ")) {
      return res.status(401).json({ success: false, message: "Authentication token missing" });
    }
    const accessToken = authHeader.slice(7).trim();
    if (!accessToken) {
      return res.status(401).json({ success: false, message: "Invalid authentication token" });
    }

    const authResponse = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      method: "GET",
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${accessToken}`,
      },
    });
    if (!authResponse.ok) {
      return res.status(401).json({ success: false, message: "Your session is invalid or expired. Please log in again." });
    }

    const statusResponse = await fetch(
      `${ENRICHMENT_STATUS_API_URL}/${encodeURIComponent(enrichmentId)}`,
      { method: "GET", headers: { Authorization: `Bearer ${accessToken}` } }
    );
    const statusData = await readJson(statusResponse);
    console.info("[Enrichment Status Proxy] Provider response:", {
      enrichmentId,
      httpStatus: statusResponse.status,
    });
    return res.status(statusResponse.status).json(statusData ?? {});
  } catch (error) {
    console.error("[Enrichment Status Proxy] Status request failed:", {
      enrichmentId,
      message: error instanceof Error ? error.message : String(error),
    });
    return res.status(502).json({
      success: false,
      pending: true,
      retryable: true,
      enrichmentId,
      message: "Enrichment status is temporarily unavailable. Check again shortly.",
    });
  }
});

// ==================================================
// GET /api/enrichment/credits
// ==================================================

router.get("/credits", async (req: Request, res: Response) => {
  try {
    if (!SUPABASE_URL || !SUPABASE_KEY || !PHONE_ENRICHMENT_URL) {
      return res.status(500).json({ success: false, message: "Server configuration error" });
    }

    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith("Bearer ")) {
      return res.status(401).json({ success: false, message: "Authentication token missing" });
    }
    const accessToken = authHeader.slice(7).trim();
    if (!accessToken) {
      return res.status(401).json({ success: false, message: "Invalid authentication token" });
    }

    const authResponse = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      method: "GET",
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${accessToken}`,
      },
    });
    if (!authResponse.ok) {
      return res.status(401).json({
        success: false,
        message: "Your session is invalid or expired. Please sign in again.",
      });
    }
    const authenticatedUser = await authResponse.json();
    if (!authenticatedUser?.id) {
      return res.status(401).json({ success: false, message: "Unable to verify user" });
    }

    const enrichmentUrl = new URL(PHONE_ENRICHMENT_URL);
    const creditsUrl = new URL("/api/enrichment/credits", enrichmentUrl.origin);
    const creditsResponse = await fetch(creditsUrl, {
      method: "GET",
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const creditsData = await readJson(creditsResponse);
    if (!creditsResponse.ok) {
      console.error("[Credits] Enrichment credits request failed", {
        status: creditsResponse.status,
      });
      return res.status(creditsResponse.status).json({
        success: false,
        message: isRecord(creditsData) && typeof creditsData.message === "string"
          ? creditsData.message
          : "Unable to load credits right now.",
      });
    }

    if (
      !isRecord(creditsData) || creditsData.success !== true ||
      !isRecord(creditsData.data) ||
      creditsData.data.userId !== authenticatedUser.id ||
      typeof creditsData.data.emailCredits !== "number" ||
      typeof creditsData.data.phoneCredits !== "number"
    ) {
      return res.status(502).json({
        success: false,
        message: "The credits response did not match the signed-in account.",
      });
    }

    return res.status(200).json(creditsData);
  } catch (error) {
    console.error("[Credits] Credits request failed:", {
      message: error instanceof Error ? error.message : String(error),
    });
    return res.status(500).json({
      success: false,
      message: "Unable to load credits right now.",
    });
  }
});

// ==================================================
// POST /api/enrichment/fetch-phone
// ==================================================

router.post(
  "/fetch-phone",
  async (req: Request, res: Response) => {
    let activeEnrichmentId: string | undefined;
    let activeEnrichmentStatus: string | undefined;
    try {
      // 1. Validate environment configuration

      if (!SUPABASE_URL || !SUPABASE_KEY || !PHONE_ENRICHMENT_URL) {
        console.error("Enrichment environment variables are missing");

        return res.status(500).json({
          success: false,
          message: "Server configuration error",
        });
      }

      // 2. Get LinkedIn URL

      const linkedinUrl = req.body?.linkedinUrl;
      const isBulkRequest = Array.isArray(req.body?.urls);
      const bulkUrls: unknown[] = isBulkRequest ? req.body.urls : [];
      const requestedEnrichmentId =
        typeof req.body?.enrichmentId === "string" && req.body.enrichmentId.trim()
          ? req.body.enrichmentId.trim()
          : undefined;

      if (isBulkRequest) {
        if (!bulkUrls.length || bulkUrls.some((url) => !isLinkedInProfileUrl(url))) {
          return res.status(400).json({
            success: false,
            message: "A non-empty list of valid LinkedIn profile URLs is required",
          });
        }
      } else if (typeof linkedinUrl !== "string" || !linkedinUrl.trim()) {
        return res.status(400).json({
          success: false,
          message: "LinkedIn URL is required",
        });
      }

      if (!isBulkRequest && !isLinkedInProfileUrl(linkedinUrl)) {
        return res.status(400).json({
          success: false,
          message: "Please provide a valid LinkedIn profile URL",
        });
      }

      // 3. Get the logged-in user's Supabase access token

      const authHeader = req.headers.authorization;

      if (!authHeader?.startsWith("Bearer ")) {
        return res.status(401).json({
          success: false,
          message: "Authentication token missing",
        });
      }

      const accessToken = authHeader.slice(7).trim();

      if (!accessToken) {
        return res.status(401).json({
          success: false,
          message: "Invalid authentication token",
        });
      }

      // 4. Validate the token with Supabase Auth

      const authResponse = await fetch(
        `${SUPABASE_URL}/auth/v1/user`,
        {
          method: "GET",
          headers: {
            apikey: SUPABASE_KEY,
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );

      if (!authResponse.ok) {
        return res.status(401).json({
          success: false,
          message: "Your session is invalid or expired. Please log in again.",
        });
      }

      const authenticatedUser = await authResponse.json();

      if (!authenticatedUser?.id) {
        return res.status(401).json({
          success: false,
          message: "Unable to verify user",
        });
      }

      if (isBulkRequest) {
        console.info("[Bulk Phone Enrichment] Forwarding selected profiles", {
          profileCount: bulkUrls.length,
          linkedinUrls: bulkUrls,
        });
        const bulkResponse = await fetch(PHONE_ENRICHMENT_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({ urls: bulkUrls }),
        });
        const bulkData = await readJson(bulkResponse);
        console.info("[Bulk Phone Enrichment] Provider response:", {
          httpStatus: bulkResponse.status,
          response: bulkData,
        });
        if (!bulkResponse.ok || !isRecord(bulkData)) {
          return res.status(bulkResponse.ok ? 502 : bulkResponse.status).json({
            success: false,
            message: isRecord(bulkData) && typeof bulkData.message === "string"
              ? bulkData.message
              : "Bulk phone enrichment request failed",
          });
        }
        const tasks = findEnrichmentTasks(bulkData);
        if (tasks.length !== bulkUrls.length) {
          return res.status(502).json({
            success: false,
            message: "The bulk phone response did not include an enrichment ID for each submitted profile",
          });
        }
        console.info("[Bulk Phone Enrichment] Returned IDs in response order:", tasks);
        return res.status(200).json(bulkData);
      }

      // On a retry, reuse the supplied ID and only check status. Never submit
      // another enrichment request for a profile that is already pending.
      let task: { enrichmentId: string; status: string };
      if (requestedEnrichmentId) {
        task = { enrichmentId: requestedEnrichmentId, status: "UNKNOWN" };
      } else {
        const enrichmentResponse = await fetch(PHONE_ENRICHMENT_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({ urls: [linkedinUrl] }),
        });
        const enrichmentData = await readJson(enrichmentResponse);

        if (!enrichmentResponse.ok) {
          console.error("[Phone Extraction] Enrichment request failed:", enrichmentResponse.status);
          return res.status(enrichmentResponse.status).json({
            success: false,
            message: "Phone extraction failed",
          });
        }

        const submittedTask = findEnrichmentTask(enrichmentData);
        if (!submittedTask) {
          return res.status(502).json({
            success: false,
            message: "The enrichment response did not include an enrichment ID",
          });
        }
        task = submittedTask;
      }
      activeEnrichmentId = task.enrichmentId;
      activeEnrichmentStatus = task.status;

      console.info("[Phone Extraction] Enrichment submitted", {
        enrichmentId: task.enrichmentId,
        status: task.status,
        linkedinUrl,
      });

      if (!requestedEnrichmentId && task.status.toUpperCase() !== "FINISHED") {
        return res.status(202).json({
          success: false,
          enrichmentId: task.enrichmentId,
          status: task.status,
          pending: true,
          message: "Phone enrichment is still in progress. Check again shortly.",
        });
      }

      const statusResult = await retrieveCompletedPhoneRecord(
        task.enrichmentId,
        linkedinUrl,
        accessToken
      );

      const returnedTask = findEnrichmentTask(statusResult.data);
      const status = returnedTask?.status ?? task.status;
      activeEnrichmentStatus = status;
      if (!statusResult.response.ok || !statusResult.record) {
        console.warn("[Phone Extraction] Status result is still pending", {
          enrichmentId: task.enrichmentId,
          status,
          statusApiHttpStatus: statusResult.response.status,
          linkedinUrl,
        });
        return res.status(202).json({
          success: false,
          enrichmentId: task.enrichmentId,
          status,
          pending: true,
          message: "Phone enrichment is not ready yet. Check again shortly.",
        });
      }

      const phoneNumbers = getPhoneNumbers(statusResult.record);

      console.info("[Phone Extraction] Status API profile lookup completed", {
        enrichmentId: task.enrichmentId,
        status,
        profileMatched: true,
        phoneCount: phoneNumbers.length,
      });

      return res.status(200).json({
        success: true,
        enrichmentId: task.enrichmentId,
        status,
        profileRecordFound: true,
        phoneNumbers,
        message: phoneNumbers.length
          ? "Phone numbers retrieved successfully"
          : "No phone numbers found for this profile",
      });

    } catch (error) {
      console.error("Phone enrichment error:", error);

      if (activeEnrichmentId) {
        return res.status(202).json({
          success: false,
          enrichmentId: activeEnrichmentId,
          status: activeEnrichmentStatus ?? "UNKNOWN",
          pending: true,
          message: "Phone enrichment status is temporarily unavailable. Check again shortly.",
        });
      }

      return res.status(500).json({
        success: false,
        message: "Internal server error",
      });
    }
  }
);

// ==================================================
// POST /api/enrichment/fetch-email
// ==================================================

router.post(
  "/fetch-email",
  async (req: Request, res: Response) => {
    let activeEnrichmentId: string | undefined;
    let activeEnrichmentStatus: string | undefined;
    try {
      if (!SUPABASE_URL || !SUPABASE_KEY || !PHONE_ENRICHMENT_URL) {
        return res.status(500).json({ success: false, message: "Server configuration error" });
      }

      const linkedinUrl = req.body?.linkedinUrl;
      const isBulkRequest = Array.isArray(req.body?.urls);
      const bulkUrls: string[] = isBulkRequest ? req.body.urls : [];
      const requestedEnrichmentId =
        typeof req.body?.enrichmentId === "string" && req.body.enrichmentId.trim()
          ? req.body.enrichmentId.trim()
          : undefined;
      if (isBulkRequest) {
        if (!bulkUrls.length || bulkUrls.some((url) => !isLinkedInProfileUrl(url))) {
          return res.status(400).json({
            success: false,
            message: "A non-empty list of valid LinkedIn profile URLs is required",
          });
        }
      } else if (!isLinkedInProfileUrl(linkedinUrl)) {
        return res.status(400).json({
          success: false,
          message: "A valid LinkedIn profile URL is required",
        });
      }

      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith("Bearer ")) {
        return res.status(401).json({ success: false, message: "Authentication token missing" });
      }
      const accessToken = authHeader.slice(7).trim();
      if (!accessToken) {
        return res.status(401).json({ success: false, message: "Invalid authentication token" });
      }

      const authResponse = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
        method: "GET",
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${accessToken}`,
        },
      });
      if (!authResponse.ok) {
        return res.status(401).json({
          success: false,
          message: "Your session is invalid or expired. Please log in again.",
        });
      }
      const authenticatedUser = await authResponse.json();
      if (!authenticatedUser?.id) {
        return res.status(401).json({ success: false, message: "Unable to verify user" });
      }

      if (isBulkRequest) {
        console.info("[Bulk Email Enrichment] Forwarding selected profiles", {
          profileCount: bulkUrls.length,
          linkedinUrls: bulkUrls,
        });
        const bulkResponse = await fetch(EMAIL_BULK_ENRICHMENT_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({ urls: bulkUrls }),
        });
        const bulkData = await readJson(bulkResponse);
        if (!bulkResponse.ok || !isRecord(bulkData) || bulkData.success !== true) {
          console.error("[Bulk Email Enrichment] API request failed", {
            status: bulkResponse.status,
          });
          return res.status(bulkResponse.ok ? 502 : bulkResponse.status).json({
            success: false,
            message: isRecord(bulkData) && typeof bulkData.message === "string"
              ? bulkData.message
              : "Bulk email enrichment request failed",
          });
        }
        return res.status(200).json(bulkData);
      }

      let task: { enrichmentId: string; status: string };
      if (requestedEnrichmentId) {
        task = { enrichmentId: requestedEnrichmentId, status: "UNKNOWN" };
      } else {
        console.info("[Email Extraction] Starting email enrichment", { linkedinUrl });
        const enrichmentResponse = await fetch(getEnrichmentEndpoint("email"), {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({ urls: [linkedinUrl] }),
        });
        const enrichmentData = await readJson(enrichmentResponse);
        if (!enrichmentResponse.ok) {
          console.error("[Email Extraction] Enrichment request failed", {
            status: enrichmentResponse.status,
          });
          return res.status(enrichmentResponse.status).json({
            success: false,
            message: "Email extraction failed",
          });
        }

        const submittedTask = findEnrichmentTask(enrichmentData);
        if (!submittedTask) {
          return res.status(502).json({
            success: false,
            message: "The email enrichment response did not include an enrichment ID",
          });
        }
        task = submittedTask;
      }
      activeEnrichmentId = task.enrichmentId;
      activeEnrichmentStatus = task.status;
      console.info("[Email Extraction] Enrichment ID and status", {
        enrichmentId: task.enrichmentId,
        status: task.status,
        linkedinUrl,
        statusRetry: Boolean(requestedEnrichmentId),
      });

      if (!requestedEnrichmentId && task.status.toUpperCase() !== "FINISHED") {
        return res.status(202).json({
          success: false,
          pending: true,
          enrichmentId: task.enrichmentId,
          status: task.status,
          message: "Email enrichment is still in progress. Check again shortly.",
        });
      }

      const enrichmentUrl = new URL(PHONE_ENRICHMENT_URL);
      const statusUrl = new URL(
        `/api/enrichment/status/${encodeURIComponent(task.enrichmentId)}`,
        enrichmentUrl.origin
      );
      const statusResponse = await fetch(statusUrl, {
        method: "GET",
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const statusData = await readJson(statusResponse);
      const status = findEnrichmentStatus(statusData) ?? task.status;
      activeEnrichmentStatus = status;
      const resultContainer = statusResponse.ok
        ? findEmailResultContainer(statusData, linkedinUrl, task.enrichmentId)
        : null;

      if (status.toUpperCase() !== "FINISHED" || !resultContainer) {
        console.info("[Email Extraction] Status lookup pending", {
          enrichmentId: task.enrichmentId,
          status,
          statusApiHttpStatus: statusResponse.status,
          profileMatched: Boolean(resultContainer),
        });
        return res.status(202).json({
          success: false,
          pending: true,
          enrichmentId: task.enrichmentId,
          status,
          message: "Email enrichment is not ready yet. Check again shortly.",
        });
      }

      const emails = getEmailAddresses(resultContainer);
      console.info("[Email Extraction] Completed status result", {
        enrichmentId: task.enrichmentId,
        status,
        profileMatched: true,
        emailCount: emails.length,
        emails,
      });
      return res.status(200).json({
        success: true,
        enrichmentId: task.enrichmentId,
        status,
        emails,
        message: emails.length
          ? "Email addresses retrieved successfully"
          : "No email addresses found for this profile",
      });
    } catch (error) {
      console.error("[Email Extraction] Request failed", {
        enrichmentId: activeEnrichmentId,
        message: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
      });
      if (activeEnrichmentId) {
        return res.status(202).json({
          success: false,
          pending: true,
          enrichmentId: activeEnrichmentId,
          status: activeEnrichmentStatus ?? "UNKNOWN",
          message: "Email enrichment status is temporarily unavailable. Check again shortly.",
        });
      }
      return res.status(500).json({ success: false, message: "Internal server error" });
    }
  }
);

export default router;
