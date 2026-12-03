
import type { Request, Response } from "express";
import {
  createCompanyType,
  deleteCompanyType,
  getCompanyTypes,
  updateCompanyType,
  validateCompanyTypeFilter,
} from "../services/company-type.service";

function getFilterType(value: string | string[]): string {
  return Array.isArray(value) ? value[0] ?? "" : value;
}

function getId(value: string | string[]): number | null {
  const rawValue = Array.isArray(value) ? value[0] : value;

  if (!rawValue) return null;

  const id = Number(rawValue);

  return Number.isInteger(id) && id > 0 ? id : null;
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

export async function getCompanyTypesHandler(
  req: Request,
  res: Response
) {
  try {
    const filterType = getFilterType(req.params.type);

    if (!validateCompanyTypeFilter(filterType)) {
      return res.status(400).json({
        success: false,
        message: "Type must be either include or exclude.",
      });
    }

    const data = await getCompanyTypes(filterType);

    return res.status(200).json({ success: true, data });
  } catch (error) {
    console.error("Get company types error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch company types.",
    });
  }
}

export async function createCompanyTypeHandler(
  req: Request,
  res: Response
) {
  try {
    const filterType = getFilterType(req.params.type);

    if (!validateCompanyTypeFilter(filterType)) {
      return res.status(400).json({
        success: false,
        message: "Type must be either include or exclude.",
      });
    }

    const name = getName(req.body);

    if (!name) {
      return res.status(400).json({
        success: false,
        message: "A valid company type name is required (maximum 255 characters).",
      });
    }

    const data = await createCompanyType(filterType, name);

    return res.status(201).json({
      success: true,
      message: "Company type created successfully.",
      data,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "";

    if (message.includes("already exists")) {
      return res.status(409).json({ success: false, message });
    }

    console.error("Create company type error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create company type.",
    });
  }
}

export async function updateCompanyTypeHandler(
  req: Request,
  res: Response
) {
  try {
    const filterType = getFilterType(req.params.type);
    const id = getId(req.params.id);
    const name = getName(req.body);

    if (!validateCompanyTypeFilter(filterType)) {
      return res.status(400).json({
        success: false,
        message: "Type must be either include or exclude.",
      });
    }

    if (!id) {
      return res.status(400).json({
        success: false,
        message: "A valid company type ID is required.",
      });
    }

    if (!name) {
      return res.status(400).json({
        success: false,
        message: "A valid company type name is required.",
      });
    }

    const data = await updateCompanyType(filterType, id, name);

    if (!data) {
      return res.status(404).json({
        success: false,
        message: "Company type not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Company type updated successfully.",
      data,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "";

    if (message.includes("already exists")) {
      return res.status(409).json({ success: false, message });
    }

    console.error("Update company type error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update company type.",
    });
  }
}

export async function deleteCompanyTypeHandler(
  req: Request,
  res: Response
) {
  try {
    const filterType = getFilterType(req.params.type);
    const id = getId(req.params.id);

    if (!validateCompanyTypeFilter(filterType)) {
      return res.status(400).json({
        success: false,
        message: "Type must be either include or exclude.",
      });
    }

    if (!id) {
      return res.status(400).json({
        success: false,
        message: "A valid company type ID is required.",
      });
    }

    const deleted = await deleteCompanyType(filterType, id);

    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: "Company type not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Company type deleted successfully.",
    });
  } catch (error) {
    console.error("Delete company type error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to delete company type.",
    });
  }
}
