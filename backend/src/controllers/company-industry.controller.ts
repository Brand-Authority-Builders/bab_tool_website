import type { Request, Response } from "express";
import {
  createIndustry,
  deleteIndustry,
  getIndustries,
  updateIndustry,
  validateFilterType,
} from "../services/company-industry.service";

function getId(value: string | string[]): number | null {
  const rawValue = Array.isArray(value) ? value[0] : value;

  if (!rawValue) return null;

  const id = Number(rawValue);

  return Number.isInteger(id) && id > 0 ? id : null;
}

function getFilterType(value: string | string[]): string {
  return Array.isArray(value) ? value[0] ?? "" : value;
}

function getName(body: unknown): string | null {
  if (
    !body ||
    typeof body !== "object" ||
    !("name" in body) ||
    typeof body.name !== "string"
  ) {
    return null;
  }

  const name = body.name.trim();

  return name.length > 0 && name.length <= 255 ? name : null;
}

export async function getCompanyIndustries(
  req: Request,
  res: Response
) {
  try {
    const filterType = getFilterType(req.params.type);

    if (!validateFilterType(filterType)) {
      return res.status(400).json({
        success: false,
        message: "Type must be either include or exclude.",
      });
    }

    const data = await getIndustries(filterType);

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    console.error("Get company industries error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch industries.",
    });
  }
}

export async function createCompanyIndustry(
  req: Request,
  res: Response
) {
  try {
    const filterType = getFilterType(req.params.type);

    if (!validateFilterType(filterType)) {
      return res.status(400).json({
        success: false,
        message: "Type must be either include or exclude.",
      });
    }

    const name = getName(req.body);

    if (!name) {
      return res.status(400).json({
        success: false,
        message: "A valid industry name is required (maximum 255 characters).",
      });
    }

    const data = await createIndustry(filterType, name);

    return res.status(201).json({
      success: true,
      message: "Industry created successfully.",
      data,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to create industry.";

    if (message.includes("already exists")) {
      return res.status(409).json({
        success: false,
        message,
      });
    }

    console.error("Create company industry error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create industry.",
    });
  }
}

export async function updateCompanyIndustry(
  req: Request,
  res: Response
) {
  try {
    const filterType = getFilterType(req.params.type);
    const id = getId(req.params.id);
    const name = getName(req.body);

    if (!validateFilterType(filterType)) {
      return res.status(400).json({
        success: false,
        message: "Type must be either include or exclude.",
      });
    }

    if (!id) {
      return res.status(400).json({
        success: false,
        message: "A valid industry ID is required.",
      });
    }

    if (!name) {
      return res.status(400).json({
        success: false,
        message: "A valid industry name is required.",
      });
    }

    const data = await updateIndustry(filterType, id, name);

    if (!data) {
      return res.status(404).json({
        success: false,
        message: "Industry not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Industry updated successfully.",
      data,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to update industry.";

    if (message.includes("already exists")) {
      return res.status(409).json({
        success: false,
        message,
      });
    }

    console.error("Update company industry error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update industry.",
    });
  }
}

export async function deleteCompanyIndustry(
  req: Request,
  res: Response
) {
  try {
    const filterType = getFilterType(req.params.type);
    const id = getId(req.params.id);

    if (!validateFilterType(filterType)) {
      return res.status(400).json({
        success: false,
        message: "Type must be either include or exclude.",
      });
    }

    if (!id) {
      return res.status(400).json({
        success: false,
        message: "A valid industry ID is required.",
      });
    }

    const deleted = await deleteIndustry(filterType, id);

    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: "Industry not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Industry deleted successfully.",
    });
  } catch (error) {
    console.error("Delete company industry error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to delete industry.",
    });
  }
}