
import { Request, Response } from "express";
import {
  createCompanySearchType,
  deleteCompanySearchType,
  getCompanySearchTypes,
  updateCompanySearchType,
  type CompanySearchTypeFilter,
} from "../services/company-search-type.service";

function getParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] : value || "";
}

function isValidFilterType(
  value: string
): value is CompanySearchTypeFilter {
  return value === "include" || value === "exclude";
}

// GET /api/company-filters/type/:type
export async function getCompanySearchTypeOptions(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const type = getParam(req.params.type);

    if (!isValidFilterType(type)) {
      res.status(400).json({
        success: false,
        message: "Invalid filter type. Use include or exclude.",
      });
      return;
    }

    const data = await getCompanySearchTypes(type);

    res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    console.error("Get company search types error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch company types.",
    });
  }
}

// POST /api/company-filters/type/:type
export async function createCompanySearchTypeOption(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const type = getParam(req.params.type);
    const name = typeof req.body?.name === "string" ? req.body.name : "";

    if (!isValidFilterType(type)) {
      res.status(400).json({
        success: false,
        message: "Invalid filter type. Use include or exclude.",
      });
      return;
    }

    if (!name.trim()) {
      res.status(400).json({
        success: false,
        message: "Type name is required.",
      });
      return;
    }

    const id = await createCompanySearchType(name, type);

    res.status(201).json({
      success: true,
      message: "Company type added successfully.",
      data: { id, name: name.trim(), filter_type: type },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to add company type.";

    if (message === "This type already exists.") {
      res.status(409).json({ success: false, message });
      return;
    }

    console.error("Create company search type error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to add company type.",
    });
  }
}

// PUT /api/company-filters/type/:type/:id
export async function updateCompanySearchTypeOption(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const type = getParam(req.params.type);
    const id = Number(getParam(req.params.id));
    const name = typeof req.body?.name === "string" ? req.body.name : "";

    if (!isValidFilterType(type)) {
      res.status(400).json({
        success: false,
        message: "Invalid filter type. Use include or exclude.",
      });
      return;
    }

    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({
        success: false,
        message: "Invalid company type ID.",
      });
      return;
    }

    if (!name.trim()) {
      res.status(400).json({
        success: false,
        message: "Type name is required.",
      });
      return;
    }

    const updated = await updateCompanySearchType(id, name, type);

    if (!updated) {
      res.status(404).json({
        success: false,
        message: "Company type not found.",
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: "Company type updated successfully.",
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to update company type.";

    if (message === "This type already exists.") {
      res.status(409).json({ success: false, message });
      return;
    }

    console.error("Update company search type error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to update company type.",
    });
  }
}

// DELETE /api/company-filters/type/:type/:id
export async function deleteCompanySearchTypeOption(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const type = getParam(req.params.type);
    const id = Number(getParam(req.params.id));

    if (!isValidFilterType(type)) {
      res.status(400).json({
        success: false,
        message: "Invalid filter type. Use include or exclude.",
      });
      return;
    }

    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({
        success: false,
        message: "Invalid company type ID.",
      });
      return;
    }

    const deleted = await deleteCompanySearchType(id, type);

    if (!deleted) {
      res.status(404).json({
        success: false,
        message: "Company type not found.",
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: "Company type deleted successfully.",
    });
  } catch (error) {
    console.error("Delete company search type error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to delete company type.",
    });
  }
}
