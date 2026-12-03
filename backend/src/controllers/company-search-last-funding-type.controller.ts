
import { Request, Response } from "express";
import {
  createCompanySearchFundingType,
  deleteCompanySearchFundingType,
  getCompanySearchFundingTypes,
  updateCompanySearchFundingType,
  type CompanySearchFundingFilter,
} from "../services/company-search-last-funding-type.service";

function getParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] : value || "";
}

function isValidFilterType(
  value: string
): value is CompanySearchFundingFilter {
  return value === "include" || value === "exclude";
}

// GET /api/company-filters/last-funding-type/:type
export async function getCompanySearchFundingTypeOptions(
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

    const data = await getCompanySearchFundingTypes(type);

    res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    console.error("Get company funding types error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch company funding types.",
    });
  }
}

// POST /api/company-filters/last-funding-type/:type
export async function createCompanySearchFundingTypeOption(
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
        message: "Funding type is required.",
      });
      return;
    }

    const id = await createCompanySearchFundingType(name, type);

    res.status(201).json({
      success: true,
      message: "Company funding type added successfully.",
      data: { id, name: name.trim(), filter_type: type },
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Failed to add company funding type.";

    if (message === "This funding type already exists.") {
      res.status(409).json({ success: false, message });
      return;
    }

    console.error("Create company funding type error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to add company funding type.",
    });
  }
}

// PUT /api/company-filters/last-funding-type/:type/:id
export async function updateCompanySearchFundingTypeOption(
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
        message: "Invalid funding type ID.",
      });
      return;
    }

    if (!name.trim()) {
      res.status(400).json({
        success: false,
        message: "Funding type is required.",
      });
      return;
    }

    const updated = await updateCompanySearchFundingType(id, name, type);

    if (!updated) {
      res.status(404).json({
        success: false,
        message: "Company funding type not found.",
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: "Company funding type updated successfully.",
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Failed to update company funding type.";

    if (message === "This funding type already exists.") {
      res.status(409).json({ success: false, message });
      return;
    }

    console.error("Update company funding type error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to update company funding type.",
    });
  }
}

// DELETE /api/company-filters/last-funding-type/:type/:id
export async function deleteCompanySearchFundingTypeOption(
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
        message: "Invalid funding type ID.",
      });
      return;
    }

    const deleted = await deleteCompanySearchFundingType(id, type);

    if (!deleted) {
      res.status(404).json({
        success: false,
        message: "Company funding type not found.",
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: "Company funding type deleted successfully.",
    });
  } catch (error) {
    console.error("Delete company funding type error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to delete company funding type.",
    });
  }
}
