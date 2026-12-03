
import type { Request, Response } from "express";
import {
  createCompanyMx,
  deleteCompanyMx,
  getCompanyMx,
  updateCompanyMx,
  validateCompanyMxFilter,
} from "../services/company-mx.service";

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

export async function getCompanyMxHandler(
  req: Request,
  res: Response
) {
  try {
    const filterType = getFilterType(req.params.type);

    if (!validateCompanyMxFilter(filterType)) {
      return res.status(400).json({
        success: false,
        message: "Type must be either include or exclude.",
      });
    }

    const data = await getCompanyMx(filterType);

    return res.status(200).json({ success: true, data });
  } catch (error) {
    console.error("Get company MX error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch company MX values.",
    });
  }
}

export async function createCompanyMxHandler(
  req: Request,
  res: Response
) {
  try {
    const filterType = getFilterType(req.params.type);

    if (!validateCompanyMxFilter(filterType)) {
      return res.status(400).json({
        success: false,
        message: "Type must be either include or exclude.",
      });
    }

    const name = getName(req.body);

    if (!name) {
      return res.status(400).json({
        success: false,
        message: "A valid company MX value is required (maximum 255 characters).",
      });
    }

    const data = await createCompanyMx(filterType, name);

    return res.status(201).json({
      success: true,
      message: "Company MX value created successfully.",
      data,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";

    if (message.includes("already exists")) {
      return res.status(409).json({ success: false, message });
    }

    console.error("Create company MX error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create company MX value.",
    });
  }
}

export async function updateCompanyMxHandler(
  req: Request,
  res: Response
) {
  try {
    const filterType = getFilterType(req.params.type);
    const id = getId(req.params.id);
    const name = getName(req.body);

    if (!validateCompanyMxFilter(filterType)) {
      return res.status(400).json({
        success: false,
        message: "Type must be either include or exclude.",
      });
    }

    if (!id) {
      return res.status(400).json({
        success: false,
        message: "A valid company MX ID is required.",
      });
    }

    if (!name) {
      return res.status(400).json({
        success: false,
        message: "A valid company MX value is required.",
      });
    }

    const data = await updateCompanyMx(filterType, id, name);

    if (!data) {
      return res.status(404).json({
        success: false,
        message: "Company MX value not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Company MX value updated successfully.",
      data,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";

    if (message.includes("already exists")) {
      return res.status(409).json({ success: false, message });
    }

    console.error("Update company MX error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update company MX value.",
    });
  }
}

export async function deleteCompanyMxHandler(
  req: Request,
  res: Response
) {
  try {
    const filterType = getFilterType(req.params.type);
    const id = getId(req.params.id);

    if (!validateCompanyMxFilter(filterType)) {
      return res.status(400).json({
        success: false,
        message: "Type must be either include or exclude.",
      });
    }

    if (!id) {
      return res.status(400).json({
        success: false,
        message: "A valid company MX ID is required.",
      });
    }

    const deleted = await deleteCompanyMx(filterType, id);

    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: "Company MX value not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Company MX value deleted successfully.",
    });
  } catch (error) {
    console.error("Delete company MX error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to delete company MX value.",
    });
  }
}
