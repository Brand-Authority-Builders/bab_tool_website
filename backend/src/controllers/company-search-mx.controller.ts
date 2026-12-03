
import { Request, Response } from "express";
import {
  createCompanySearchMx,
  deleteCompanySearchMx,
  getCompanySearchMx,
  updateCompanySearchMx,
  type CompanySearchMxFilter,
} from "../services/company-search-mx.service";

function getParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] : value || "";
}

function isValidFilterType(
  value: string
): value is CompanySearchMxFilter {
  return value === "include" || value === "exclude";
}

// GET /api/company-filters/mx/:type
export async function getCompanySearchMxOptions(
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

    const data = await getCompanySearchMx(type);

    res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    console.error("Get company search MX error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch company MX values.",
    });
  }
}

// POST /api/company-filters/mx/:type
export async function createCompanySearchMxOption(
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
        message: "Value is required.",
      });
      return;
    }

    const id = await createCompanySearchMx(name, type);

    res.status(201).json({
      success: true,
      message: "Company MX value added successfully.",
      data: { id, name: name.trim(), filter_type: type },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to add company MX value.";

    if (message === "This value already exists.") {
      res.status(409).json({ success: false, message });
      return;
    }

    console.error("Create company search MX error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to add company MX value.",
    });
  }
}

// PUT /api/company-filters/mx/:type/:id
export async function updateCompanySearchMxOption(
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
        message: "Invalid company MX ID.",
      });
      return;
    }

    if (!name.trim()) {
      res.status(400).json({
        success: false,
        message: "Value is required.",
      });
      return;
    }

    const updated = await updateCompanySearchMx(id, name, type);

    if (!updated) {
      res.status(404).json({
        success: false,
        message: "Company MX value not found.",
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: "Company MX value updated successfully.",
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to update company MX value.";

    if (message === "This value already exists.") {
      res.status(409).json({ success: false, message });
      return;
    }

    console.error("Update company search MX error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to update company MX value.",
    });
  }
}

// DELETE /api/company-filters/mx/:type/:id
export async function deleteCompanySearchMxOption(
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
        message: "Invalid company MX ID.",
      });
      return;
    }

    const deleted = await deleteCompanySearchMx(id, type);

    if (!deleted) {
      res.status(404).json({
        success: false,
        message: "Company MX value not found.",
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: "Company MX value deleted successfully.",
    });
  } catch (error) {
    console.error("Delete company search MX error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to delete company MX value.",
    });
  }
}
