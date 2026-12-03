
// import { randomUUID } from "crypto";
// import pool from "../config/db";
// import { RowDataPacket, ResultSetHeader } from "mysql2";

// export type SavedRecordType = "person" | "company";

// export interface SavedProfileInput {
//   record_type: SavedRecordType;
//   record_identifier: string;
//   linkedin_url?: string;
//   profile: Record<string, unknown>;
// }

// interface ExistingListItem extends RowDataPacket {
//   id: string;
//   record_type: SavedRecordType;
//   record_identifier: string;
//   profile_data: Record<string, unknown> | string;
// }

// interface SavedListRow extends RowDataPacket {
//   id: string;
//   name: string;
//   workspace_id: string;
//   profile_count: number;
//   created_at: Date;
//   updated_at: Date;
// }

// interface SavedProfileRow extends RowDataPacket {
//   id: string;
//   list_id: string;
//   record_type: SavedRecordType;
//   record_identifier: string;
//   display_name: string | null;
//   linkedin_company_id: string | number | null;
//   company_domain: string | null;
//   industry: string | null;
//   country: string | null;
//   employee_count: number | null;
//   revenue: number | null;
//   profile_data: Record<string, unknown> | string;
//   created_at: Date;
//   updated_at: Date;
// }

// function getString(value: unknown): string | null {
//   if (typeof value !== "string") {
//     return null;
//   }

//   const trimmed = value.trim();
//   return trimmed || null;
// }

// function getNumber(value: unknown): number | null {
//   if (typeof value === "number" && Number.isFinite(value)) {
//     return value;
//   }

//   if (typeof value === "string" && value.trim()) {
//     const parsed = Number(value);

//     if (Number.isFinite(parsed)) {
//       return parsed;
//     }
//   }

//   return null;
// }

// function parseProfileData(
//   value: Record<string, unknown> | string
// ): Record<string, unknown> {
//   if (typeof value === "string") {
//     try {
//       return JSON.parse(value) as Record<string, unknown>;
//     } catch {
//       return {};
//     }
//   }

//   return value || {};
// }

// function normalizeLinkedInProfileUrl(value: unknown): string | null {
//   if (typeof value !== "string" || !value.trim()) return null;

//   try {
//     const input = value.trim();
//     const url = new URL(/^https?:\/\//i.test(input) ? input : `https://${input}`);
//     const host = url.hostname.toLowerCase().replace(/^(www|m)\./, "");
//     if (host !== "linkedin.com" && !host.endsWith(".linkedin.com")) return null;
//     const path = url.pathname.toLowerCase().replace(/\/+$/, "");
//     if (!path) return null;
//     return `linkedin.com${path}`;
//   } catch {
//     return null;
//   }
// }

// function isPlainObject(value: unknown): value is Record<string, unknown> {
//   return Boolean(value) && typeof value === "object" && !Array.isArray(value);
// }

// function contactArrayKey(value: unknown, path: string): string {
//   const text = typeof value === "string" ? value.trim() : JSON.stringify(value);
//   return /phone/i.test(path) ? text.replace(/\D/g, "") : text.toLowerCase();
// }

// function mergeSavedProfileValue(existing: unknown, incoming: unknown, path = ""): unknown {
//   if (incoming === null || incoming === undefined) return existing;

//   if (Array.isArray(incoming)) {
//     if (!incoming.length && Array.isArray(existing) && existing.length) return existing;
//     const field = path.split(".").at(-1) || path;
//     if (/^(emails|personal_emails|work_emails|phones|phoneNumbers|phone_numbers|enrichmentCandidateIds)$/i.test(field)) {
//       const values = [...(Array.isArray(existing) ? existing : []), ...incoming];
//       const unique = new Map<string, unknown>();
//       for (const value of values) {
//         if (value === null || value === undefined || value === "") continue;
//         unique.set(contactArrayKey(value, path), value);
//       }
//       return Array.from(unique.values());
//     }
//     return incoming;
//   }

//   if (isPlainObject(incoming)) {
//     const previous = isPlainObject(existing) ? existing : {};
//     const merged: Record<string, unknown> = { ...previous };
//     for (const [key, value] of Object.entries(incoming)) {
//       merged[key] = mergeSavedProfileValue(previous[key], value, path ? `${path}.${key}` : key);
//     }
//     return merged;
//   }

//   if (typeof incoming === "string" && !incoming.trim()) return existing;
//   if (path.includes("contact_availability.") && incoming === false && existing === true) return true;
//   return incoming;
// }

// function mergeSavedProfile(
//   existing: Record<string, unknown>,
//   incoming: Record<string, unknown>
// ): Record<string, unknown> {
//   return mergeSavedProfileValue(existing, incoming) as Record<string, unknown>;
// }

// // GET all lists belonging to a specific user and workspace.
// export async function getLists(
//   workspaceId: string,
//   userId: string
// ) {
//   const [rows] = await pool.execute<SavedListRow[]>(
//     `SELECT
//         l.id,
//         l.name,
//         l.workspace_id,
//         l.created_at,
//         l.updated_at,
//         COUNT(i.id) AS profile_count
//      FROM saved_lists l
//      LEFT JOIN saved_list_items i
//         ON i.list_id = l.id
//      WHERE l.workspace_id = ?
//        AND l.user_id = ?
//      GROUP BY
//         l.id,
//         l.name,
//         l.workspace_id,
//         l.created_at,
//         l.updated_at
//      ORDER BY l.updated_at DESC`,
//     [workspaceId, userId]
//   );

//   return rows;
// }

// // Create a new saved list owned by the authenticated user.
// export async function createList(
//   workspaceId: string,
//   userId: string,
//   name: string
// ) {
//   const id = randomUUID();

//   await pool.execute<ResultSetHeader>(
//     `INSERT INTO saved_lists
//        (id, workspace_id, user_id, name)
//      VALUES (?, ?, ?, ?)`,
//     [id, workspaceId, userId, name]
//   );

//   return {
//     id,
//     name,
//     workspace_id: workspaceId,
//     user_id: userId,
//     profile_count: 0,
//   };
// }

// // Fetch a user's list and all its saved records.
// export async function getListDetails(
//   workspaceId: string,
//   userId: string,
//   listId: string
// ) {
//   const [lists] = await pool.execute<SavedListRow[]>(
//     `SELECT
//         l.id,
//         l.name,
//         l.workspace_id,
//         l.created_at,
//         l.updated_at,
//         COUNT(i.id) AS profile_count
//      FROM saved_lists l
//      LEFT JOIN saved_list_items i
//         ON i.list_id = l.id
//      WHERE l.id = ?
//        AND l.workspace_id = ?
//        AND l.user_id = ?
//      GROUP BY
//         l.id,
//         l.name,
//         l.workspace_id,
//         l.created_at,
//         l.updated_at`,
//     [listId, workspaceId, userId]
//   );

//   if (lists.length === 0) {
//     return null;
//   }

//   const [items] = await pool.execute<SavedProfileRow[]>(
//     `SELECT
//         i.id,
//         i.list_id,
//         i.record_type,
//         i.record_identifier,
//         i.display_name,
//         i.linkedin_company_id,
//         i.company_domain,
//         i.industry,
//         i.country,
//         i.employee_count,
//         i.revenue,
//         i.profile_data,
//         i.created_at,
//         i.updated_at
//      FROM saved_list_items i
//      INNER JOIN saved_lists l
//         ON l.id = i.list_id
//      WHERE i.list_id = ?
//        AND l.workspace_id = ?
//        AND l.user_id = ?
//      ORDER BY i.created_at DESC`,
//     [listId, workspaceId, userId]
//   );

//   const normalizedItems = items.map((item) => ({
//     ...item,
//     profile_data: parseProfileData(item.profile_data),
//   }));

//   return {
//     ...lists[0],
//     items: normalizedItems,

//     // Compatibility with the existing frontend.
//     profiles: normalizedItems,
//   };
// }

// // Save People and Companies to a list owned by the authenticated user.
// export async function addProfilesToList(
//   workspaceId: string,
//   userId: string,
//   listId: string,
//   profiles: SavedProfileInput[]
// ) {
//   const connection = await pool.getConnection();

//   try {
//     await connection.beginTransaction();

//     // Verify ownership before allowing any records to be saved.
//     const [lists] = await connection.execute<RowDataPacket[]>(
//       `SELECT id
//        FROM saved_lists
//        WHERE id = ?
//          AND workspace_id = ?
//          AND user_id = ?
//        FOR UPDATE`,
//       [listId, workspaceId, userId]
//     );

//     if (lists.length === 0) {
//       await connection.rollback();
//       return null;
//     }

//     // Serialize profile merges for this list and retain the current JSON while
//     // applying each update. The parent list row lock also serializes saves that
//     // arrive together for the same list.
//     const [existingItems] = await connection.execute<ExistingListItem[]>(
//       `SELECT id, record_type, record_identifier, profile_data
//        FROM saved_list_items
//        WHERE list_id = ?
//        FOR UPDATE`,
//       [listId]
//     );

//     let savedCount = 0;
//     let updatedCount = 0;

//     for (const item of profiles) {
//       const profile = item.profile;
//       const recordType = item.record_type;
//       const recordIdentifier = item.record_identifier.trim();

//       const displayName =
//         getString(profile.full_name) ||
//         getString(profile.name) ||
//         getString(profile.company_name);

//       let linkedinCompanyId: string | null = null;
//       let companyDomain: string | null = null;
//       let industry: string | null = null;
//       let country: string | null = null;
//       let employeeCount: number | null = null;
//       let revenue: number | null = null;

//       if (recordType === "company") {
//         const companyId = getNumber(profile.linkedin_company_id);

//         linkedinCompanyId =
//           companyId !== null ? String(companyId) : null;

//         companyDomain =
//           getString(profile.domain) ||
//           getString(profile.email_domain);

//         industry = getString(profile.industry);
//         country = getString(profile.country);
//         employeeCount = getNumber(profile.employees);
//         revenue = getNumber(profile.revenue);
//       }

//       const itemId = randomUUID();

//       if (recordType === "person") {
//         const linkedinIdentity =
//           normalizeLinkedInProfileUrl(item.linkedin_url) ||
//           normalizeLinkedInProfileUrl(profile.linkedin_url) ||
//           normalizeLinkedInProfileUrl(recordIdentifier);
//         const existingItem = existingItems.find((candidate) => {
//           if (candidate.record_type !== "person") return false;
//           if (candidate.record_identifier === recordIdentifier) return true;
//           const savedProfile = parseProfileData(candidate.profile_data);
//           const savedEmailMetadata = isPlainObject(savedProfile.email_enrichment)
//             ? savedProfile.email_enrichment
//             : {};
//           const savedPhoneMetadata = isPlainObject(savedProfile.phone_enrichment)
//             ? savedProfile.phone_enrichment
//             : {};
//           const savedIdentity =
//             normalizeLinkedInProfileUrl(savedProfile.linkedin_url) ||
//             normalizeLinkedInProfileUrl(savedProfile.linkedinUrl) ||
//             normalizeLinkedInProfileUrl(savedEmailMetadata.linkedinUrl) ||
//             normalizeLinkedInProfileUrl(savedPhoneMetadata.linkedinUrl) ||
//             normalizeLinkedInProfileUrl(candidate.record_identifier);
//           return Boolean(linkedinIdentity && savedIdentity === linkedinIdentity);
//         });

//         if (existingItem) {
//           const mergedProfile = mergeSavedProfile(
//             parseProfileData(existingItem.profile_data),
//             profile
//           );
//           await connection.execute(
//             `UPDATE saved_list_items
//              SET display_name = COALESCE(?, display_name),
//                  profile_data = ?,
//                  updated_at = CURRENT_TIMESTAMP
//              WHERE id = ? AND list_id = ?`,
//             [displayName, JSON.stringify(mergedProfile), existingItem.id, listId]
//           );
//           existingItem.profile_data = mergedProfile;
//           updatedCount += 1;
//           continue;
//         }

//         await connection.execute(
//           `INSERT INTO saved_list_items (
//               id, list_id, record_type, record_identifier, display_name, profile_data
//            ) VALUES (?, ?, 'person', ?, ?, ?)`,
//           [itemId, listId, recordIdentifier, displayName, JSON.stringify(profile)]
//         );
//         existingItems.push({
//           id: itemId,
//           record_type: "person",
//           record_identifier: recordIdentifier,
//           profile_data: profile,
//         } as ExistingListItem);
//         savedCount += 1;
//         continue;
//       }

//       const [result] = await connection.execute<ResultSetHeader>(
//         `INSERT INTO saved_list_items (
//             id,
//             list_id,
//             record_type,
//             record_identifier,
//             display_name,
//             linkedin_company_id,
//             company_domain,
//             industry,
//             country,
//             employee_count,
//             revenue,
//             profile_data
//          )
//          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
//          ON DUPLICATE KEY UPDATE
//             display_name = VALUES(display_name),
//             linkedin_company_id = VALUES(linkedin_company_id),
//             company_domain = VALUES(company_domain),
//             industry = VALUES(industry),
//             country = VALUES(country),
//             employee_count = VALUES(employee_count),
//             revenue = VALUES(revenue),
//             profile_data = VALUES(profile_data),
//             updated_at = CURRENT_TIMESTAMP`,
//         [
//           itemId,
//           listId,
//           recordType,
//           recordIdentifier,
//           displayName,
//           linkedinCompanyId,
//           companyDomain,
//           industry,
//           country,
//           employeeCount,
//           revenue,
//           JSON.stringify(profile),
//         ]
//       );

//       if (result.affectedRows === 1) {
//         savedCount += 1;
//       } else if (result.affectedRows === 2) {
//         updatedCount += 1;
//       }
//     }

//     // Update only the list owned by this user.
//     await connection.execute(
//       `UPDATE saved_lists
//        SET updated_at = CURRENT_TIMESTAMP
//        WHERE id = ?
//          AND workspace_id = ?
//          AND user_id = ?`,
//       [listId, workspaceId, userId]
//     );

//     await connection.commit();

//     return {
//       saved_count: savedCount,
//       updated_count: updatedCount,
//       submitted_count: profiles.length,
//       message: "Records saved successfully.",
//     };
//   } catch (error) {
//     await connection.rollback();
//     throw error;
//   } finally {
//     connection.release();
//   }
// }

// // Remove one saved person or company from the user's list.
// export async function removeProfileFromList(
//   workspaceId: string,
//   userId: string,
//   listId: string,
//   profileId: string
// ) {
//   const [result] = await pool.execute<ResultSetHeader>(
//     `DELETE i
//      FROM saved_list_items i
//      INNER JOIN saved_lists l
//         ON l.id = i.list_id
//      WHERE i.id = ?
//        AND i.list_id = ?
//        AND l.workspace_id = ?
//        AND l.user_id = ?`,
//     [profileId, listId, workspaceId, userId]
//   );

//   return result.affectedRows > 0;
// }

// // Rename a list only if it belongs to the authenticated user.
// export async function renameList(
//   workspaceId: string,
//   userId: string,
//   listId: string,
//   name: string
// ) {
//   const [result] = await pool.execute<ResultSetHeader>(
//     `UPDATE saved_lists
//      SET name = ?,
//          updated_at = CURRENT_TIMESTAMP
//      WHERE id = ?
//        AND workspace_id = ?
//        AND user_id = ?`,
//     [name, listId, workspaceId, userId]
//   );

//   // Also treat an unchanged name as a successful update
//   // if the list exists and belongs to this user.
//   if (result.affectedRows > 0) {
//     return true;
//   }

//   const [rows] = await pool.execute<RowDataPacket[]>(
//     `SELECT id
//      FROM saved_lists
//      WHERE id = ?
//        AND workspace_id = ?
//        AND user_id = ?
//      LIMIT 1`,
//     [listId, workspaceId, userId]
//   );

//   return rows.length > 0;
// }

// // Delete a list only if it belongs to the authenticated user.
// // Saved records are deleted by ON DELETE CASCADE.
// export async function deleteList(
//   workspaceId: string,
//   userId: string,
//   listId: string
// ) {
//   const [result] = await pool.execute<ResultSetHeader>(
//     `DELETE FROM saved_lists
//      WHERE id = ?
//        AND workspace_id = ?
//        AND user_id = ?`,
//     [listId, workspaceId, userId]
//   );

//   return result.affectedRows > 0;
// }



import { randomUUID } from "crypto";
import supabase from "../config/supabase";

export type SavedRecordType = "person" | "company";

export interface SavedProfileInput {
  record_type: SavedRecordType;
  record_identifier: string;
  linkedin_url?: string;
  profile: Record<string, unknown>;
}

interface SavedListItem {
  id: string;
  list_id: string;
  record_type: SavedRecordType;
  record_identifier: string;
  display_name: string | null;
  linkedin_company_id: string | number | null;
  company_domain: string | null;
  industry: string | null;
  country: string | null;
  employee_count: number | null;
  revenue: number | null;
  profile_data: Record<string, unknown> | string;
  created_at: string;
  updated_at: string;
}

function getString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  return value.trim() || null;
}

function getNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;

  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }

  return null;
}

function parseProfileData(
  value: Record<string, unknown> | string
): Record<string, unknown> {
  if (typeof value === "string") {
    try {
      return JSON.parse(value) as Record<string, unknown>;
    } catch {
      return {};
    }
  }

  return value || {};
}

function normalizeLinkedInProfileUrl(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;

  try {
    const input = value.trim();
    const url = new URL(
      /^https?:\/\//i.test(input) ? input : `https://${input}`
    );

    const host = url.hostname.toLowerCase().replace(/^(www|m)\./, "");

    if (host !== "linkedin.com" && !host.endsWith(".linkedin.com")) {
      return null;
    }

    const path = url.pathname.toLowerCase().replace(/\/+$/, "");
    if (!path) return null;

    return `linkedin.com${path}`;
  } catch {
    return null;
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function contactArrayKey(value: unknown, path: string): string {
  const text =
    typeof value === "string" ? value.trim() : JSON.stringify(value);

  return /phone/i.test(path)
    ? text.replace(/\D/g, "")
    : text.toLowerCase();
}

function mergeSavedProfileValue(
  existing: unknown,
  incoming: unknown,
  path = ""
): unknown {
  if (incoming === null || incoming === undefined) return existing;

  if (Array.isArray(incoming)) {
    if (!incoming.length && Array.isArray(existing) && existing.length) {
      return existing;
    }

    const field = path.split(".").at(-1) || path;

    if (
      /^(emails|personal_emails|work_emails|phones|phoneNumbers|phone_numbers|enrichmentCandidateIds)$/i.test(
        field
      )
    ) {
      const values = [
        ...(Array.isArray(existing) ? existing : []),
        ...incoming,
      ];

      const unique = new Map<string, unknown>();

      for (const value of values) {
        if (value === null || value === undefined || value === "") continue;
        unique.set(contactArrayKey(value, path), value);
      }

      return Array.from(unique.values());
    }

    return incoming;
  }

  if (isPlainObject(incoming)) {
    const previous = isPlainObject(existing) ? existing : {};
    const merged: Record<string, unknown> = { ...previous };

    for (const [key, value] of Object.entries(incoming)) {
      merged[key] = mergeSavedProfileValue(
        previous[key],
        value,
        path ? `${path}.${key}` : key
      );
    }

    return merged;
  }

  if (typeof incoming === "string" && !incoming.trim()) return existing;

  if (
    path.includes("contact_availability.") &&
    incoming === false &&
    existing === true
  ) {
    return true;
  }

  return incoming;
}

function mergeSavedProfile(
  existing: Record<string, unknown>,
  incoming: Record<string, unknown>
): Record<string, unknown> {
  return mergeSavedProfileValue(existing, incoming) as Record<
    string,
    unknown
  >;
}

function getSavedIdentity(item: SavedListItem): string | null {
  const profile = parseProfileData(item.profile_data);

  const emailMetadata = isPlainObject(profile.email_enrichment)
    ? profile.email_enrichment
    : {};

  const phoneMetadata = isPlainObject(profile.phone_enrichment)
    ? profile.phone_enrichment
    : {};

  return (
    normalizeLinkedInProfileUrl(profile.linkedin_url) ||
    normalizeLinkedInProfileUrl(profile.linkedinUrl) ||
    normalizeLinkedInProfileUrl(emailMetadata.linkedinUrl) ||
    normalizeLinkedInProfileUrl(phoneMetadata.linkedinUrl) ||
    normalizeLinkedInProfileUrl(item.record_identifier)
  );
}

// GET all lists belonging to a specific user and workspace.
export async function getLists(workspaceId: string, userId: string) {
  const { data, error } = await supabase
    .from("saved_lists")
    .select(`
      id,
      name,
      workspace_id,
      created_at,
      updated_at,
      saved_list_items(count)
    `)
    .eq("workspace_id", workspaceId)
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });

  if (error) throw error;

  return (data || []).map((list: any) => ({
    id: list.id,
    name: list.name,
    workspace_id: list.workspace_id,
    created_at: list.created_at,
    updated_at: list.updated_at,
    profile_count: list.saved_list_items?.[0]?.count ?? 0,
  }));
}

// Create a new saved list owned by the authenticated user.
export async function createList(
  workspaceId: string,
  userId: string,
  name: string
) {
  const id = randomUUID();

  const { error } = await supabase.from("saved_lists").insert({
    id,
    workspace_id: workspaceId,
    user_id: userId,
    name,
  });

  if (error) throw error;

  return {
    id,
    name,
    workspace_id: workspaceId,
    user_id: userId,
    profile_count: 0,
  };
}

// Fetch a user's list and all its saved records.
export async function getListDetails(
  workspaceId: string,
  userId: string,
  listId: string
) {
  const { data: list, error: listError } = await supabase
    .from("saved_lists")
    .select(`
      id,
      name,
      workspace_id,
      created_at,
      updated_at,
      saved_list_items(count)
    `)
    .eq("id", listId)
    .eq("workspace_id", workspaceId)
    .eq("user_id", userId)
    .maybeSingle();

  if (listError) throw listError;
  if (!list) return null;

  const { data: items, error: itemsError } = await supabase
    .from("saved_list_items")
    .select(`
      id,
      list_id,
      record_type,
      record_identifier,
      display_name,
      linkedin_company_id,
      company_domain,
      industry,
      country,
      employee_count,
      revenue,
      profile_data,
      created_at,
      updated_at
    `)
    .eq("list_id", listId)
    .order("created_at", { ascending: false });

  if (itemsError) throw itemsError;

  const normalizedItems = (items || []).map((item) => ({
    ...item,
    profile_data: parseProfileData(item.profile_data),
  }));

  return {
    id: list.id,
    name: list.name,
    workspace_id: list.workspace_id,
    created_at: list.created_at,
    updated_at: list.updated_at,
    profile_count: list.saved_list_items?.[0]?.count ?? 0,
    items: normalizedItems,
    profiles: normalizedItems,
  };
}

// Save People and Companies to a list owned by the authenticated user.
export async function addProfilesToList(
  workspaceId: string,
  userId: string,
  listId: string,
  profiles: SavedProfileInput[]
) {
  // Verify ownership before allowing any records to be saved.
  const { data: list, error: listError } = await supabase
    .from("saved_lists")
    .select("id")
    .eq("id", listId)
    .eq("workspace_id", workspaceId)
    .eq("user_id", userId)
    .maybeSingle();

  if (listError) throw listError;
  if (!list) return null;

  const { data: existingItems, error: existingError } = await supabase
    .from("saved_list_items")
    .select("*")
    .eq("list_id", listId);

  if (existingError) throw existingError;

  const currentItems = (existingItems || []) as SavedListItem[];

  let savedCount = 0;
  let updatedCount = 0;

  for (const item of profiles) {
    const profile = item.profile;
    const recordType = item.record_type;
    const recordIdentifier = item.record_identifier.trim();

    const displayName =
      getString(profile.full_name) ||
      getString(profile.name) ||
      getString(profile.company_name);

    let linkedinCompanyId: string | null = null;
    let companyDomain: string | null = null;
    let industry: string | null = null;
    let country: string | null = null;
    let employeeCount: number | null = null;
    let revenue: number | null = null;

    if (recordType === "company") {
      const companyId = getNumber(profile.linkedin_company_id);

      linkedinCompanyId =
        companyId !== null ? String(companyId) : null;

      companyDomain =
        getString(profile.domain) ||
        getString(profile.email_domain);

      industry = getString(profile.industry);
      country = getString(profile.country);
      employeeCount = getNumber(profile.employees);
      revenue = getNumber(profile.revenue);
    }

    const itemId = randomUUID();

    if (recordType === "person") {
      const linkedinIdentity =
        normalizeLinkedInProfileUrl(item.linkedin_url) ||
        normalizeLinkedInProfileUrl(profile.linkedin_url) ||
        normalizeLinkedInProfileUrl(recordIdentifier);

      const existingItem = currentItems.find((candidate) => {
        if (candidate.record_type !== "person") return false;

        if (candidate.record_identifier === recordIdentifier) {
          return true;
        }

        const savedIdentity = getSavedIdentity(candidate);

        return Boolean(
          linkedinIdentity && savedIdentity === linkedinIdentity
        );
      });

      if (existingItem) {
        const mergedProfile = mergeSavedProfile(
          parseProfileData(existingItem.profile_data),
          profile
        );

        const { error } = await supabase
          .from("saved_list_items")
          .update({
            display_name: displayName || existingItem.display_name,
            profile_data: mergedProfile,
            updated_at: new Date().toISOString(),
          })
          .eq("id", existingItem.id)
          .eq("list_id", listId);

        if (error) throw error;

        existingItem.profile_data = mergedProfile;
        existingItem.display_name =
          displayName || existingItem.display_name;

        updatedCount += 1;
        continue;
      }

      const newItem = {
        id: itemId,
        list_id: listId,
        record_type: "person",
        record_identifier: recordIdentifier,
        display_name: displayName,
        profile_data: profile,
      };

      const { error } = await supabase
        .from("saved_list_items")
        .insert(newItem);

      if (error) throw error;

      currentItems.push({
        ...newItem,
        linkedin_company_id: null,
        company_domain: null,
        industry: null,
        country: null,
        employee_count: null,
        revenue: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      } as SavedListItem);

      savedCount += 1;
      continue;
    }

    const existingCompany = currentItems.find(
      (candidate) =>
        candidate.record_type === "company" &&
        candidate.record_identifier === recordIdentifier
    );

    const companyPayload = {
      id: existingCompany?.id || itemId,
      list_id: listId,
      record_type: "company",
      record_identifier: recordIdentifier,
      display_name: displayName || existingCompany?.display_name || null,
      linkedin_company_id: linkedinCompanyId,
      company_domain: companyDomain,
      industry,
      country,
      employee_count: employeeCount,
      revenue,
      profile_data: profile,
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabase
      .from("saved_list_items")
      .upsert(companyPayload, {
        onConflict: "list_id,record_type,record_identifier",
      });

    if (error) throw error;

    if (existingCompany) {
      Object.assign(existingCompany, companyPayload);
      updatedCount += 1;
    } else {
      currentItems.push({
        ...companyPayload,
        created_at: new Date().toISOString(),
      } as SavedListItem);

      savedCount += 1;
    }
  }

  // Update the list only after all records have been processed.
  const { error: updateListError } = await supabase
    .from("saved_lists")
    .update({ updated_at: new Date().toISOString() })
    .eq("id", listId)
    .eq("workspace_id", workspaceId)
    .eq("user_id", userId);

  if (updateListError) throw updateListError;

  return {
    saved_count: savedCount,
    updated_count: updatedCount,
    submitted_count: profiles.length,
    message: "Records saved successfully.",
  };
}

// Remove one saved person or company from the user's list.
export async function removeProfileFromList(
  workspaceId: string,
  userId: string,
  listId: string,
  profileId: string
) {
  // Verify ownership before deleting the item.
  const { data: list, error: listError } = await supabase
    .from("saved_lists")
    .select("id")
    .eq("id", listId)
    .eq("workspace_id", workspaceId)
    .eq("user_id", userId)
    .maybeSingle();

  if (listError) throw listError;
  if (!list) return false;

  const { data, error } = await supabase
    .from("saved_list_items")
    .delete()
    .eq("id", profileId)
    .eq("list_id", listId)
    .select("id");

  if (error) throw error;

  return Boolean(data?.length);
}

// Rename a list only if it belongs to the authenticated user.
export async function renameList(
  workspaceId: string,
  userId: string,
  listId: string,
  name: string
) {
  const { data, error } = await supabase
    .from("saved_lists")
    .update({
      name,
      updated_at: new Date().toISOString(),
    })
    .eq("id", listId)
    .eq("workspace_id", workspaceId)
    .eq("user_id", userId)
    .select("id");

  if (error) throw error;

  if (data?.length) return true;

  // An unchanged name may not be returned as an updated row.
  const { data: existing, error: checkError } = await supabase
    .from("saved_lists")
    .select("id")
    .eq("id", listId)
    .eq("workspace_id", workspaceId)
    .eq("user_id", userId)
    .maybeSingle();

  if (checkError) throw checkError;

  return Boolean(existing);
}

// Delete a list only if it belongs to the authenticated user.
// Saved records are deleted by ON DELETE CASCADE.
export async function deleteList(
  workspaceId: string,
  userId: string,
  listId: string
) {
  const { data, error } = await supabase
    .from("saved_lists")
    .delete()
    .eq("id", listId)
    .eq("workspace_id", workspaceId)
    .eq("user_id", userId)
    .select("id");

  if (error) throw error;

  return Boolean(data?.length);
}
