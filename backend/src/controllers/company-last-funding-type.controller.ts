
import { Request, Response } from "express";

import {
  getCompanyLastFundingTypes,
  createCompanyLastFundingType,
  updateCompanyLastFundingType,
  deleteCompanyLastFundingType,
  validateCompanyLastFundingTypeFilter,
} from "../services/company-last-funding-type.service";

function getFilterType(value: string | string[]): string {
  return Array.isArray(value) ? value[0] ?? "" : value;
}

function getId(value: string | string[]): number | null {
  const rawValue = Array.isArray(value) ? value[0] : value;

  if (!rawValue) return null;

  const id = Number(rawValue);

  return Number.isInteger(id) && id > 0 ? id : null;
}

export async function getCompanyLastFundingTypesHandler(
  req: Request,
  res: Response
) {
  try {
    const filterType = getFilterType(req.params.type);

    if (!validateCompanyLastFundingTypeFilter(filterType)) {
      return res.status(400).json({
        success: false,
        message: "Invalid filter type. Use include or exclude.",
      });
    }

    const data = await getCompanyLastFundingTypes(filterType);

    return res.json({
      success: true,
      data,
    });
  } catch (error) {
    console.error("Get company last funding types error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch company last funding types",
    });
  }
}

export async function createCompanyLastFundingTypeHandler(
  req: Request,
  res: Response
) {
  try {
    const filterType = getFilterType(req.params.type);
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";

    if (!validateCompanyLastFundingTypeFilter(filterType)) {
      return res.status(400).json({
        success: false,
        message: "Invalid filter type. Use include or exclude.",
      });
    }

    if (!name) {
      return res.status(400).json({
        success: false,
        message: "Funding type name is required",
      });
    }

    const data = await createCompanyLastFundingType(name, filterType);

    return res.status(201).json({
      success: true,
      message: "Funding type created successfully",
      data,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to create funding type";

    if (message.includes("already exists")) {
      return res.status(409).json({
        success: false,
        message,
      });
    }

    console.error("Create company last funding type error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create company last funding type",
    });
  }
}

export async function updateCompanyLastFundingTypeHandler(
  req: Request,
  res: Response
) {
  try {
    const filterType = getFilterType(req.params.type);
    const id = getId(req.params.id);
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";

    if (!validateCompanyLastFundingTypeFilter(filterType)) {
      return res.status(400).json({
        success: false,
        message: "Invalid filter type. Use include or exclude.",
      });
    }

    if (!id) {
      return res.status(400).json({
        success: false,
        message: "Valid funding type ID is required",
      });
    }

    if (!name) {
      return res.status(400).json({
        success: false,
        message: "Funding type name is required",
      });
    }

    const data = await updateCompanyLastFundingType(id, name, filterType);

    return res.json({
      success: true,
      message: "Funding type updated successfully",
      data,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to update funding type";

    if (message.includes("already exists")) {
      return res.status(409).json({
        success: false,
        message,
      });
    }

    if (message.includes("not found")) {
      return res.status(404).json({
        success: false,
        message,
      });
    }

    console.error("Update company last funding type error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update company last funding type",
    });
  }
}

export async function deleteCompanyLastFundingTypeHandler(
  req: Request,
  res: Response
) {
  try {
    const filterType = getFilterType(req.params.type);
    const id = getId(req.params.id);

    if (!validateCompanyLastFundingTypeFilter(filterType)) {
      return res.status(400).json({
        success: false,
        message: "Invalid filter type. Use include or exclude.",
      });
    }

    if (!id) {
      return res.status(400).json({
        success: false,
        message: "Valid funding type ID is required",
      });
    }

    await deleteCompanyLastFundingType(id, filterType);

    return res.json({
      success: true,
      message: "Funding type deleted successfully",
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to delete funding type";

    if (message.includes("not found")) {
      return res.status(404).json({
        success: false,
        message,
      });
    }

    console.error("Delete company last funding type error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete company last funding type",
    });
  }
}
