
import { Request, Response } from "express";

import {
  getLists,
  createList,
  getListDetails,
  addProfilesToList,
  removeProfileFromList,
  deleteList,
  renameList,
  SavedProfileInput,
} from "../services/lists.service";

// Get and validate workspace ID from request headers.
function getWorkspaceId(req: Request): string | null {
  const workspaceId = req.header("X-Workspace-Id");

  if (!workspaceId || !isValidUUID(workspaceId)) {
    return null;
  }

  return workspaceId;
}

// Get authenticated Supabase user ID.
// This is populated by requireSupabaseAuth middleware.
function getAuthenticatedUserId(req: Request): string | null {
  return req.user?.id || null;
}

// Validate UUID format.
function isValidUUID(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value
  );
}

// Safely get route parameters.
function getRouteParam(req: Request, key: string): string | null {
  const value = req.params[key];

  if (typeof value !== "string" || !value.trim()) {
    return null;
  }

  return value.trim();
}

function isPlainObject(
  value: unknown
): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

// GET /api/lists
export async function fetchLists(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const workspaceId = getWorkspaceId(req);
    const userId = getAuthenticatedUserId(req);

    if (!userId) {
      res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
      return;
    }

    if (!workspaceId) {
      res.status(400).json({
        success: false,
        message: "A valid X-Workspace-Id header is required.",
      });
      return;
    }

    const lists = await getLists(workspaceId, userId);

    res.status(200).json({
      success: true,
      data: lists,
    });
  } catch (error) {
    console.error("Fetch lists error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch saved lists.",
    });
  }
}

// POST /api/lists
export async function createNewList(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const workspaceId = getWorkspaceId(req);
    const userId = getAuthenticatedUserId(req);

    if (!userId) {
      res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
      return;
    }

    if (!workspaceId) {
      res.status(400).json({
        success: false,
        message: "A valid X-Workspace-Id header is required.",
      });
      return;
    }

    const { name } = req.body || {};

    if (typeof name !== "string" || !name.trim()) {
      res.status(400).json({
        success: false,
        message: "List name is required.",
      });
      return;
    }

    const trimmedName = name.trim();

    if (trimmedName.length > 150) {
      res.status(400).json({
        success: false,
        message: "List name cannot exceed 150 characters.",
      });
      return;
    }

    const list = await createList(workspaceId, userId, trimmedName);

    res.status(201).json({
      success: true,
      message: "List created successfully.",
      data: list,
    });
  } catch (error) {
    console.error("Create list error:", error);

    const mysqlError = error as { code?: string };

    if (mysqlError.code === "ER_DUP_ENTRY") {
      res.status(409).json({
        success: false,
        message: "A list with this name already exists.",
      });
      return;
    }

    res.status(500).json({
      success: false,
      message: "Failed to create saved list.",
    });
  }
}

// PUT /api/lists/:listId
export async function updateListName(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const workspaceId = getWorkspaceId(req);
    const userId = getAuthenticatedUserId(req);
    const listId = getRouteParam(req, "listId");

    if (!userId) {
      res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
      return;
    }

    if (!workspaceId) {
      res.status(400).json({
        success: false,
        message: "A valid X-Workspace-Id header is required.",
      });
      return;
    }

    if (!listId || !isValidUUID(listId)) {
      res.status(400).json({
        success: false,
        message: "A valid list ID is required.",
      });
      return;
    }

    const { name } = req.body || {};

    if (typeof name !== "string" || !name.trim()) {
      res.status(400).json({
        success: false,
        message: "List name is required.",
      });
      return;
    }

    const trimmedName = name.trim();

    if (trimmedName.length > 150) {
      res.status(400).json({
        success: false,
        message: "List name cannot exceed 150 characters.",
      });
      return;
    }

    const updated = await renameList(
      workspaceId,
      userId,
      listId,
      trimmedName
    );

    if (!updated) {
      res.status(404).json({
        success: false,
        message: "Saved list not found.",
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: "List renamed successfully.",
      data: {
        id: listId,
        name: trimmedName,
      },
    });
  } catch (error) {
    console.error("Rename list error:", error);

    const mysqlError = error as { code?: string };

    if (mysqlError.code === "ER_DUP_ENTRY") {
      res.status(409).json({
        success: false,
        message: "A list with this name already exists.",
      });
      return;
    }

    res.status(500).json({
      success: false,
      message: "Failed to rename saved list.",
    });
  }
}

// GET /api/lists/:listId
export async function fetchListDetails(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const workspaceId = getWorkspaceId(req);
    const userId = getAuthenticatedUserId(req);
    const listId = getRouteParam(req, "listId");

    if (!userId) {
      res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
      return;
    }

    if (!workspaceId) {
      res.status(400).json({
        success: false,
        message: "A valid X-Workspace-Id header is required.",
      });
      return;
    }

    if (!listId || !isValidUUID(listId)) {
      res.status(400).json({
        success: false,
        message: "A valid list ID is required.",
      });
      return;
    }

    const list = await getListDetails(
      workspaceId,
      userId,
      listId
    );

    if (!list) {
      res.status(404).json({
        success: false,
        message: "Saved list not found.",
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: list,
    });
  } catch (error) {
    console.error("Fetch list details error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch saved list details.",
    });
  }
}

// POST /api/lists/:listId/profiles
// Supports both People and Companies.
export async function saveProfiles(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const workspaceId = getWorkspaceId(req);
    const userId = getAuthenticatedUserId(req);
    const listId = getRouteParam(req, "listId");

    if (!userId) {
      res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
      return;
    }

    if (!workspaceId) {
      res.status(400).json({
        success: false,
        message: "A valid X-Workspace-Id header is required.",
      });
      return;
    }

    if (!listId || !isValidUUID(listId)) {
      res.status(400).json({
        success: false,
        message: "A valid list ID is required.",
      });
      return;
    }

    const { profiles } = req.body || {};

    if (!Array.isArray(profiles) || profiles.length === 0) {
      res.status(400).json({
        success: false,
        message: "At least one record is required.",
      });
      return;
    }

    if (profiles.length > 1000) {
      res.status(400).json({
        success: false,
        message: "You can save a maximum of 1000 records at once.",
      });
      return;
    }

    const normalizedProfiles: SavedProfileInput[] = [];

    for (const item of profiles) {
      if (!isPlainObject(item) || !isPlainObject(item.profile)) {
        res.status(400).json({
          success: false,
          message: "Each record must contain a valid profile object.",
        });
        return;
      }

      // Backward compatibility with the old People request format.
      const recordType =
        item.record_type ??
        (typeof item.linkedin_url === "string" ? "person" : undefined);

      const recordIdentifier =
        item.record_identifier ?? item.linkedin_url;

      if (recordType !== "person" && recordType !== "company") {
        res.status(400).json({
          success: false,
          message: "record_type must be either 'person' or 'company'.",
        });
        return;
      }

      if (
        typeof recordIdentifier !== "string" ||
        !recordIdentifier.trim() ||
        recordIdentifier.trim().length > 512
      ) {
        res.status(400).json({
          success: false,
          message: "A valid record_identifier is required.",
        });
        return;
      }

      if (
        recordType === "company" &&
        item.profile.linkedin_company_id == null &&
        !item.profile.url &&
        !item.profile.domain &&
        !item.profile.website &&
        !recordIdentifier.trim()
      ) {
        res.status(400).json({
          success: false,
          message: "A company identifier is required.",
        });
        return;
      }

      normalizedProfiles.push({
        record_type: recordType,
        record_identifier: recordIdentifier.trim(),
        linkedin_url:
          typeof item.linkedin_url === "string"
            ? item.linkedin_url
            : typeof item.profile.linkedin_url === "string"
              ? item.profile.linkedin_url
              : undefined,
        profile: item.profile,
      });
    }

    const result = await addProfilesToList(
      workspaceId,
      userId,
      listId,
      normalizedProfiles
    );

    if (!result) {
      res.status(404).json({
        success: false,
        message: "Saved list not found.",
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: "Records processed successfully.",
      data: result,
    });
  } catch (error) {
    console.error("Save records error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to save records.",
    });
  }
}

// DELETE /api/lists/:listId/profiles/:profileId
export async function removeSavedProfile(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const workspaceId = getWorkspaceId(req);
    const userId = getAuthenticatedUserId(req);
    const listId = getRouteParam(req, "listId");
    const profileId = getRouteParam(req, "profileId");

    if (!userId) {
      res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
      return;
    }

    if (!workspaceId) {
      res.status(400).json({
        success: false,
        message: "A valid X-Workspace-Id header is required.",
      });
      return;
    }

    if (
      !listId ||
      !isValidUUID(listId) ||
      !profileId ||
      !isValidUUID(profileId)
    ) {
      res.status(400).json({
        success: false,
        message: "Valid list ID and record ID are required.",
      });
      return;
    }

    const removed = await removeProfileFromList(
      workspaceId,
      userId,
      listId,
      profileId
    );

    if (!removed) {
      res.status(404).json({
        success: false,
        message: "Saved record not found.",
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: "Saved record removed successfully.",
    });
  } catch (error) {
    console.error("Remove saved record error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to remove saved record.",
    });
  }
}

// DELETE /api/lists/:listId
export async function removeList(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const workspaceId = getWorkspaceId(req);
    const userId = getAuthenticatedUserId(req);
    const listId = getRouteParam(req, "listId");

    if (!userId) {
      res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
      return;
    }

    if (!workspaceId) {
      res.status(400).json({
        success: false,
        message: "A valid X-Workspace-Id header is required.",
      });
      return;
    }

    if (!listId || !isValidUUID(listId)) {
      res.status(400).json({
        success: false,
        message: "A valid list ID is required.",
      });
      return;
    }

    const deleted = await deleteList(
      workspaceId,
      userId,
      listId
    );

    if (!deleted) {
      res.status(404).json({
        success: false,
        message: "Saved list not found.",
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: "Saved list deleted successfully.",
    });
  } catch (error) {
    console.error("Delete list error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to delete saved list.",
    });
  }
}
