
import { Request, Response } from "express";

import {
  getCompanySearchIndustries,
  createCompanySearchIndustry,
  updateCompanySearchIndustry,
  deleteCompanySearchIndustry,
  validateFilterType,
} from "../services/company-search-industry.service";

function getParam(value: string | string[]): string {
  return Array.isArray(value) ? value[0] ?? "" : value;
}

// GET /include or /exclude
export async function getCompanySearchIndustryOptions(
  req: Request,
  res: Response
) {
  try {
    const type = getParam(req.params.type);

    if (!validateFilterType(type)) {
      return res.status(400).json({
        success: false,
        message: "Invalid filter type. Use include or exclude.",
      });
    }

    const data = await getCompanySearchIndustries(type);

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    console.error("Get company search industries error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch company industries",
    });
  }
}

// POST /:type
export async function createCompanySearchIndustryOption(
  req: Request,
  res: Response
) {
  try {
    const type = getParam(req.params.type);
    const { name } = req.body;

    if (!validateFilterType(type)) {
      return res.status(400).json({
        success: false,
        message: "Invalid filter type. Use include or exclude.",
      });
    }

    if (typeof name !== "string" || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: "Industry name is required",
      });
    }

    const id = await createCompanySearchIndustry(name, type);

    return res.status(201).json({
      success: true,
      message: "Company industry created successfully",
      data: { id, name: name.trim(), filter_type: type },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown error";

    if (message === "This industry already exists") {
      return res.status(409).json({
        success: false,
        message,
      });
    }

    console.error("Create company search industry error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create company industry",
    });
  }
}

// PUT /:type/:id
export async function updateCompanySearchIndustryOption(
  req: Request,
  res: Response
) {
  try {
    const type = getParam(req.params.type);
    const id = Number(getParam(req.params.id));
    const { name } = req.body;

    if (!validateFilterType(type)) {
      return res.status(400).json({
        success: false,
        message: "Invalid filter type. Use include or exclude.",
      });
    }

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid industry ID",
      });
    }

    if (typeof name !== "string" || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: "Industry name is required",
      });
    }

    const updated = await updateCompanySearchIndustry(id, name, type);

    if (!updated) {
      return res.status(404).json({
        success: false,
        message: "Company industry not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Company industry updated successfully",
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown error";

    if (message === "This industry already exists") {
      return res.status(409).json({
        success: false,
        message,
      });
    }

    console.error("Update company search industry error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update company industry",
    });
  }
}

// DELETE /:type/:id
export async function deleteCompanySearchIndustryOption(
  req: Request,
  res: Response
) {
  try {
    const type = getParam(req.params.type);
    const id = Number(getParam(req.params.id));

    if (!validateFilterType(type)) {
      return res.status(400).json({
        success: false,
        message: "Invalid filter type. Use include or exclude.",
      });
    }

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid industry ID",
      });
    }

    const deleted = await deleteCompanySearchIndustry(id, type);

    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: "Company industry not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Company industry deleted successfully",
    });
  } catch (error) {
    console.error("Delete company search industry error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete company industry",
    });
  }
}
