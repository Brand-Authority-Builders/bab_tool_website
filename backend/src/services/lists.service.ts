
import { randomUUID } from "crypto";
import pool from "../config/db";
import { RowDataPacket, ResultSetHeader } from "mysql2";

export type SavedRecordType = "person" | "company";

export interface SavedProfileInput {
  record_type: SavedRecordType;
  record_identifier: string;
  profile: Record<string, unknown>;
}

interface SavedListRow extends RowDataPacket {
  id: string;
  name: string;
  workspace_id: string;
  profile_count: number;
  created_at: Date;
  updated_at: Date;
}

interface SavedProfileRow extends RowDataPacket {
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
  created_at: Date;
  updated_at: Date;
}

function getString(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  return trimmed || null;
}

function getNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);

    if (Number.isFinite(parsed)) {
      return parsed;
    }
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

// GET all lists belonging to a specific user and workspace.
export async function getLists(
  workspaceId: string,
  userId: string
) {
  const [rows] = await pool.execute<SavedListRow[]>(
    `SELECT
        l.id,
        l.name,
        l.workspace_id,
        l.created_at,
        l.updated_at,
        COUNT(i.id) AS profile_count
     FROM saved_lists l
     LEFT JOIN saved_list_items i
        ON i.list_id = l.id
     WHERE l.workspace_id = ?
       AND l.user_id = ?
     GROUP BY
        l.id,
        l.name,
        l.workspace_id,
        l.created_at,
        l.updated_at
     ORDER BY l.updated_at DESC`,
    [workspaceId, userId]
  );

  return rows;
}

// Create a new saved list owned by the authenticated user.
export async function createList(
  workspaceId: string,
  userId: string,
  name: string
) {
  const id = randomUUID();

  await pool.execute<ResultSetHeader>(
    `INSERT INTO saved_lists
       (id, workspace_id, user_id, name)
     VALUES (?, ?, ?, ?)`,
    [id, workspaceId, userId, name]
  );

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
  const [lists] = await pool.execute<SavedListRow[]>(
    `SELECT
        l.id,
        l.name,
        l.workspace_id,
        l.created_at,
        l.updated_at,
        COUNT(i.id) AS profile_count
     FROM saved_lists l
     LEFT JOIN saved_list_items i
        ON i.list_id = l.id
     WHERE l.id = ?
       AND l.workspace_id = ?
       AND l.user_id = ?
     GROUP BY
        l.id,
        l.name,
        l.workspace_id,
        l.created_at,
        l.updated_at`,
    [listId, workspaceId, userId]
  );

  if (lists.length === 0) {
    return null;
  }

  const [items] = await pool.execute<SavedProfileRow[]>(
    `SELECT
        i.id,
        i.list_id,
        i.record_type,
        i.record_identifier,
        i.display_name,
        i.linkedin_company_id,
        i.company_domain,
        i.industry,
        i.country,
        i.employee_count,
        i.revenue,
        i.profile_data,
        i.created_at,
        i.updated_at
     FROM saved_list_items i
     INNER JOIN saved_lists l
        ON l.id = i.list_id
     WHERE i.list_id = ?
       AND l.workspace_id = ?
       AND l.user_id = ?
     ORDER BY i.created_at DESC`,
    [listId, workspaceId, userId]
  );

  const normalizedItems = items.map((item) => ({
    ...item,
    profile_data: parseProfileData(item.profile_data),
  }));

  return {
    ...lists[0],
    items: normalizedItems,

    // Compatibility with the existing frontend.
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
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    // Verify ownership before allowing any records to be saved.
    const [lists] = await connection.execute<RowDataPacket[]>(
      `SELECT id
       FROM saved_lists
       WHERE id = ?
         AND workspace_id = ?
         AND user_id = ?
       FOR UPDATE`,
      [listId, workspaceId, userId]
    );

    if (lists.length === 0) {
      await connection.rollback();
      return null;
    }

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

      const [result] = await connection.execute<ResultSetHeader>(
        `INSERT INTO saved_list_items (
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
            profile_data
         )
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
            display_name = VALUES(display_name),
            linkedin_company_id = VALUES(linkedin_company_id),
            company_domain = VALUES(company_domain),
            industry = VALUES(industry),
            country = VALUES(country),
            employee_count = VALUES(employee_count),
            revenue = VALUES(revenue),
            profile_data = VALUES(profile_data),
            updated_at = CURRENT_TIMESTAMP`,
        [
          randomUUID(),
          listId,
          recordType,
          recordIdentifier,
          displayName,
          linkedinCompanyId,
          companyDomain,
          industry,
          country,
          employeeCount,
          revenue,
          JSON.stringify(profile),
        ]
      );

      if (result.affectedRows === 1) {
        savedCount += 1;
      } else if (result.affectedRows === 2) {
        updatedCount += 1;
      }
    }

    // Update only the list owned by this user.
    await connection.execute(
      `UPDATE saved_lists
       SET updated_at = CURRENT_TIMESTAMP
       WHERE id = ?
         AND workspace_id = ?
         AND user_id = ?`,
      [listId, workspaceId, userId]
    );

    await connection.commit();

    return {
      saved_count: savedCount,
      updated_count: updatedCount,
      submitted_count: profiles.length,
      message: "Records saved successfully.",
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

// Remove one saved person or company from the user's list.
export async function removeProfileFromList(
  workspaceId: string,
  userId: string,
  listId: string,
  profileId: string
) {
  const [result] = await pool.execute<ResultSetHeader>(
    `DELETE i
     FROM saved_list_items i
     INNER JOIN saved_lists l
        ON l.id = i.list_id
     WHERE i.id = ?
       AND i.list_id = ?
       AND l.workspace_id = ?
       AND l.user_id = ?`,
    [profileId, listId, workspaceId, userId]
  );

  return result.affectedRows > 0;
}

// Rename a list only if it belongs to the authenticated user.
export async function renameList(
  workspaceId: string,
  userId: string,
  listId: string,
  name: string
) {
  const [result] = await pool.execute<ResultSetHeader>(
    `UPDATE saved_lists
     SET name = ?,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = ?
       AND workspace_id = ?
       AND user_id = ?`,
    [name, listId, workspaceId, userId]
  );

  // Also treat an unchanged name as a successful update
  // if the list exists and belongs to this user.
  if (result.affectedRows > 0) {
    return true;
  }

  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT id
     FROM saved_lists
     WHERE id = ?
       AND workspace_id = ?
       AND user_id = ?
     LIMIT 1`,
    [listId, workspaceId, userId]
  );

  return rows.length > 0;
}

// Delete a list only if it belongs to the authenticated user.
// Saved records are deleted by ON DELETE CASCADE.
export async function deleteList(
  workspaceId: string,
  userId: string,
  listId: string
) {
  const [result] = await pool.execute<ResultSetHeader>(
    `DELETE FROM saved_lists
     WHERE id = ?
       AND workspace_id = ?
       AND user_id = ?`,
    [listId, workspaceId, userId]
  );

  return result.affectedRows > 0;
}
