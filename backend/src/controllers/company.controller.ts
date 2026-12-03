
import { Request, Response } from "express";
import {
  BlitzCompanySearchPayload,
  searchBlitzCompanies,
} from "../services/company.service";

function isObject(value: unknown): value is Record<string, any> {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
  );
}

function validatePayload(
  body: Record<string, any>
): string | null {
  // Company filters are required.
  if (!isObject(body.company)) {
    return "company must be an object containing company search filters";
  }

  // Keep accepting page temporarily for frontend compatibility.
  // Blitz does not receive this field.
  if (
    body.page !== undefined &&
    (!Number.isInteger(body.page) ||
      body.page < 1 ||
      body.page > 400)
  ) {
    return "page must be an integer between 1 and 400";
  }

  // max_results is optional.
  if (
    body.max_results !== undefined &&
    (!Number.isInteger(body.max_results) ||
      body.max_results < 1)
  ) {
    return "max_results must be a positive integer";
  }

  // Cursor is optional. When provided, it must be a non-empty string.
  if (
    body.cursor !== undefined &&
    (typeof body.cursor !== "string" ||
      body.cursor.trim().length === 0)
  ) {
    return "cursor must be a non-empty string";
  }

  return null;
}

// --------------------------------------------------
// SEARCH COMPANIES
// --------------------------------------------------

export async function searchCompanies(
  req: Request,
  res: Response
) {
  try {
    const body = req.body;

    console.log("\n========== COMPANY SEARCH REQUEST ==========");
    console.log("Received company search request");

    if (!isObject(body)) {
      return res.status(400).json({
        success: false,
        message: "Invalid company search payload",
      });
    }

    const validationError = validatePayload(body);

    if (validationError) {
      console.error(
        "Company search validation error:",
        validationError
      );

      return res.status(400).json({
        success: false,
        message: validationError,
      });
    }

    // Forward the Blitz-supported fields.
    // The legacy page field is deliberately excluded.
    const payload: BlitzCompanySearchPayload = {
      company: body.company,
      max_results: body.max_results ?? 25,
      ...(body.cursor ? { cursor: body.cursor } : {}),
    };

    console.log("Company filters received:");
    console.log(JSON.stringify(payload.company, null, 2));

    console.log("Requested max results:", payload.max_results);
    console.log(
      "Cursor received:",
      payload.cursor ? "Yes" : "No (first page)"
    );

    if (payload.cursor) {
      console.log("Cursor value:", payload.cursor);
    }

    const result = await searchBlitzCompanies(payload);

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    console.error("\n========== COMPANY SEARCH ERROR ==========");
    console.error("Error:", error?.message || error);
    console.error("===========================================\n");

    return res.status(502).json({
      success: false,
      message:
        error?.message || "Blitz company search failed",
    });
  }
}
