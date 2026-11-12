export type BulkEnrichmentKind = "email" | "phone";

export interface BulkEnrichmentTask {
  enrichmentId: string;
  status: string;
}

export interface BulkEnrichmentProfile {
  profileId: string;
  linkedinUrl: string;
}

export interface BulkEnrichmentStartResult {
  byProfileId: Map<string, BulkEnrichmentTask>;
  failedProfileIds: string[];
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function responseTasks(response: Record<string, unknown>): unknown[] {
  const data = response.data;
  if (Array.isArray(data)) return data;
  const wrappedData = asRecord(data)?.data;
  return Array.isArray(wrappedData) ? wrappedData : [];
}

export async function startBulkEnrichment(
  kind: BulkEnrichmentKind,
  profiles: BulkEnrichmentProfile[],
  backendUrl: string,
  headers: HeadersInit,
  logPrefix = kind === "email" ? "[Bulk Email Enrichment]" : "[Bulk Phone Enrichment]"
): Promise<BulkEnrichmentStartResult> {
  const endpoint = kind === "email" ? "fetch-email" : "fetch-phone";
  const endpointUrl = `${backendUrl.replace(/\/+$/, "")}/api/enrichment/${endpoint}`;
  const byProfileId = new Map<string, BulkEnrichmentTask>();
  const failedProfileIds: string[] = [];

  await Promise.all(profiles.map(async ({ profileId, linkedinUrl }) => {
    try {
      if (!profileId || !linkedinUrl.trim()) throw new Error("Invalid profile request");

      const response = await fetch(endpointUrl, {
        method: "POST",
        headers,
        body: JSON.stringify({ urls: [linkedinUrl] }),
      });
      const raw: unknown = await response.json().catch(() => ({}));
      const result = asRecord(raw) ?? {};
      if (!response.ok || (kind === "email" && result.success !== true)) {
        throw new Error("Enrichment request failed");
      }

      let taskValues: unknown[] = [];
      if (kind === "email") {
        taskValues = responseTasks(result);
      } else {
        const found: unknown[] = [];
        const visit = (value: unknown): void => {
          if (Array.isArray(value)) {
            value.forEach(visit);
            return;
          }
          const object = asRecord(value);
          if (!object) return;
          if (typeof object.enrichmentId === "string" && object.enrichmentId.trim()) found.push(object);
          Object.values(object).forEach(visit);
        };
        visit(result);
        taskValues = Array.from(new Map(found.map((value) => {
          const task = asRecord(value)!;
          return [task.enrichmentId as string, task];
        })).values());
      }

      if (taskValues.length !== 1) throw new Error("Missing or ambiguous enrichment task");
      const task = asRecord(taskValues[0]);
      if (typeof task?.enrichmentId !== "string" || !task.enrichmentId.trim()) {
        throw new Error("Missing enrichment ID");
      }
      byProfileId.set(profileId, {
        enrichmentId: task.enrichmentId,
        status: typeof task.status === "string" ? task.status : "IN_PROGRESS",
      });
    } catch {
      failedProfileIds.push(profileId);
    }
  }));

  return { byProfileId, failedProfileIds };
}
