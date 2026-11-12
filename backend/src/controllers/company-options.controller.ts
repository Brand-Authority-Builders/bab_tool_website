
import { Request, Response } from "express";

import {
  CompanyOptionType,
  getAllCompanyOptions,
  getCompanyOptionsByType,
  createCompanyOption as createOption,
  updateCompanyOption as updateOption,
  deleteCompanyOption as deleteOption,
} from "../services/company-options.service";

const VALID_TYPES: CompanyOptionType[] = ["signals", "news"];

function getValidType(
  value: string | string[] | undefined
): CompanyOptionType | null {
  if (typeof value !== "string") {
    return null;
  }

  return VALID_TYPES.includes(value as CompanyOptionType)
    ? (value as CompanyOptionType)
    : null;
}

// GET /api/filters/company-options
export async function getCompanyOptions(
  _req: Request,
  res: Response
): Promise<void> {
  try {
    const data = await getAllCompanyOptions();

    res.setHeader("Cache-Control", "no-store");

    res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    console.error("Failed to fetch company options:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch company options",
    });
  }
}

// GET /api/filters/company-options/:type
export async function getCompanyOptionByType(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const type = getValidType(req.params.type);

    if (!type) {
      res.status(400).json({
        success: false,
        message: "Invalid option type. Use 'signals' or 'news'.",
      });
      return;
    }

    const data = await getCompanyOptionsByType(type);

    res.setHeader("Cache-Control", "no-store");

    res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    console.error("Failed to fetch company options:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch company options",
    });
  }
}

// POST /api/filters/company-options/:type
export async function createCompanyOption(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const type = getValidType(req.params.type);

    if (!type) {
      res.status(400).json({
        success: false,
        message: "Invalid option type. Use 'signals' or 'news'.",
      });
      return;
    }

    const label =
      typeof req.body?.label === "string" ? req.body.label.trim() : "";

    if (!label || label.length > 255) {
      res.status(400).json({
        success: false,
        message: "Label is required and must be at most 255 characters.",
      });
      return;
    }

    const id = await createOption(type, label);

    res.status(201).json({
      success: true,
      message: "Company option created successfully",
      data: { id, label },
    });
  } catch (error) {
    console.error("Failed to create company option:", error);

    res.status(500).json({
      success: false,
      message: "Failed to create company option",
    });
  }
}

// PUT /api/filters/company-options/:type/:id
export async function updateCompanyOption(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const type = getValidType(req.params.type);
    const id = Number(req.params.id);

    if (!type) {
      res.status(400).json({
        success: false,
        message: "Invalid option type. Use 'signals' or 'news'.",
      });
      return;
    }

    if (!Number.isSafeInteger(id) || id <= 0) {
      res.status(400).json({
        success: false,
        message: "A valid option ID is required.",
      });
      return;
    }

    const label =
      typeof req.body?.label === "string" ? req.body.label.trim() : "";

    if (!label || label.length > 255) {
      res.status(400).json({
        success: false,
        message: "Label is required and must be at most 255 characters.",
      });
      return;
    }

    const updated = await updateOption(type, id, label);

    if (!updated) {
      res.status(404).json({
        success: false,
        message: "Company option not found",
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: "Company option updated successfully",
      data: { id, label },
    });
  } catch (error) {
    console.error("Failed to update company option:", error);

    res.status(500).json({
      success: false,
      message: "Failed to update company option",
    });
  }
}

// DELETE /api/filters/company-options/:type/:id
export async function deleteCompanyOption(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const type = getValidType(req.params.type);
    const id = Number(req.params.id);

    if (!type) {
      res.status(400).json({
        success: false,
        message: "Invalid option type. Use 'signals' or 'news'.",
      });
      return;
    }

    if (!Number.isSafeInteger(id) || id <= 0) {
      res.status(400).json({
        success: false,
        message: "A valid option ID is required.",
      });
      return;
    }

    const deleted = await deleteOption(type, id);

    if (!deleted) {
      res.status(404).json({
        success: false,
        message: "Company option not found",
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: "Company option deleted successfully",
    });
  } catch (error) {
    console.error("Failed to delete company option:", error);

    res.status(500).json({
      success: false,
      message: "Failed to delete company option",
    });
  }
}
