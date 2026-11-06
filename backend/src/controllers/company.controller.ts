
import { Request, Response } from "express";
import {
  SaleshandyCompanySearchPayload,
  searchSaleshandyCompanies,
} from "../services/company.service";

function isObject(value: unknown): value is Record<string, any> {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
  );
}

function isStringArray(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.every(
      (item) => typeof item === "string" && item.trim().length > 0
    )
  );
}

function isNumberArray(value: unknown): value is number[] {
  return (
    Array.isArray(value) &&
    value.every(
      (item) => typeof item === "number" && Number.isInteger(item)
    )
  );
}

function isValidRange(value: unknown): boolean {
  if (!isObject(value)) return false;

  const validMin =
    value.min === undefined ||
    (typeof value.min === "string" && value.min.trim() !== "");

  const validMax =
    value.max === undefined ||
    (typeof value.max === "string" && value.max.trim() !== "");

  if (!validMin || !validMax) return false;

  if (value.min !== undefined && value.max !== undefined) {
    const min = Number(value.min);
    const max = Number(value.max);

    if (
      Number.isFinite(min) &&
      Number.isFinite(max) &&
      min > max
    ) {
      return false;
    }
  }

  return true;
}

function isValidIncludeExclude(value: unknown): boolean {
  if (!isObject(value)) return false;

  if (
    value.includes !== undefined &&
    !isStringArray(value.includes)
  ) {
    return false;
  }

  if (
    value.excludes !== undefined &&
    !isStringArray(value.excludes)
  ) {
    return false;
  }

  if (
    value.exactMatch !== undefined &&
    value.exactMatch !== 0 &&
    value.exactMatch !== 1
  ) {
    return false;
  }

  return true;
}

function validatePayload(body: Record<string, any>): string | null {
  // Page
  if (
    body.page !== undefined &&
    (!Number.isInteger(body.page) ||
      body.page < 1 ||
      body.page > 400)
  ) {
    return "page must be an integer between 1 and 400";
  }

  // Tab
  if (
    body.tab !== undefined &&
    !["total", "netNew"].includes(body.tab)
  ) {
    return "tab must be either total or netNew";
  }

  // Signal and news IDs
  if (
    body.signalIds !== undefined &&
    !isNumberArray(body.signalIds)
  ) {
    return "signalIds must be an array of integers";
  }

  if (
    body.newsIds !== undefined &&
    !isNumberArray(body.newsIds)
  ) {
    return "newsIds must be an array of integers";
  }

  // Include / exclude filters
  const includeExcludeFields = [
    "company_name",
    "company_hq_location",
    "company_industry",
    "company_domain",
    "linkedin_url",
  ];

  for (const field of includeExcludeFields) {
    if (
      body[field] !== undefined &&
      !isValidIncludeExclude(body[field])
    ) {
      return `${field} must contain valid includes/excludes arrays and optional exactMatch (0 or 1)`;
    }
  }

  // Range filters
  const rangeFields = [
    "company_founded_year",
    "last_funding_round_amount_raised",
    "last_funding_round_announced_date",
    "company_funding_amount",
    "company_funding_date",
    "company_annual_revenue",
    "company_size",
    "followers_count_linkedin",
    "active_job_postings_count",
    "total_website_visits_monthly",
    "rank_global",
    "product_reviews_aggregate_score",
    "product_reviews_count",
    "employee_reviews_total_count",
    "employee_reviews_aggregate_score",
    "employee_reviews_business_outlook",
    "employee_reviews_ceo_approval",
    "employee_reviews_career_opportunities",
    "employee_reviews_recommend",
    "employee_reviews_work_life_balance",
    "employee_reviews_culture_values",
  ];

  for (const field of rangeFields) {
    if (
      body[field] !== undefined &&
      !isValidRange(body[field])
    ) {
      return `${field} must contain valid min/max values, with min not greater than max`;
    }
  }

  // Boolean filters
  for (const field of ["is_b2b", "is_saas"]) {
    if (
      body[field] !== undefined &&
      typeof body[field] !== "boolean"
    ) {
      return `${field} must be a boolean`;
    }
  }

  // String filters
  const stringFields = [
    "type",
    "ownership_status",
  ];

  for (const field of stringFields) {
    if (
      body[field] !== undefined &&
      (typeof body[field] !== "string" ||
        body[field].trim() === "")
    ) {
      return `${field} must be a non-empty string`;
    }
  }

  // Include-only filters
  const includeOnlyFields = [
    "sic_codes",
    "naics_codes",
    "technologies_used",
    "last_funding_round_name",
    "funding_rounds_name",
    "website",
    "active_job_postings_title",
    "keywords",
    "social_urls",
  ];

  for (const field of includeOnlyFields) {
    if (body[field] !== undefined) {
      if (
        !isObject(body[field]) ||
        !isStringArray(body[field].includes)
      ) {
        return `${field}.includes must be an array of non-empty strings`;
      }
    }
  }

  // Product review score change
  if (body.product_reviews_score_change !== undefined) {
    const filter = body.product_reviews_score_change;

    if (
      !isObject(filter) ||
      !["daily", "weekly", "monthly", "quarterly", "yearly"].includes(
        filter.duration
      ) ||
      !["up", "down", "any"].includes(filter.direction) ||
      !isValidRange(filter.points_range)
    ) {
      return "product_reviews_score_change has an invalid structure";
    }
  }

  // Employee count filters
  for (const field of [
    "employee_count_seniority",
    "employee_count_department",
  ]) {
    if (body[field] !== undefined) {
      if (
        !Array.isArray(body[field]) ||
        !body[field].every(
          (item: any) =>
            isObject(item) &&
            typeof item.group === "string" &&
            item.group.trim() !== "" &&
            isValidRange(item.count)
        )
      ) {
        return `${field} must be an array of valid group/count objects`;
      }
    }
  }

  // Base salary
  if (body.base_salary !== undefined) {
    if (
      !Array.isArray(body.base_salary) ||
      !body.base_salary.every(
        (item: any) =>
          isObject(item) &&
          isValidIncludeExclude(item.title) &&
          isValidRange(item.range)
      )
    ) {
      return "base_salary must be an array of valid title/range objects";
    }
  }

  // Look-alike companies
  if (body.look_alike_company_name !== undefined) {
    if (
      !Array.isArray(body.look_alike_company_name) ||
      body.look_alike_company_name.length > 5 ||
      !body.look_alike_company_name.every(
        (item: any) =>
          isObject(item) &&
          typeof item.value === "string" &&
          item.value.trim() !== ""
      )
    ) {
      return "look_alike_company_name must contain at most 5 valid company names";
    }
  }

  // Visits breakdown by country
  if (body.visits_breakdown_by_country !== undefined) {
    if (
      !Array.isArray(body.visits_breakdown_by_country) ||
      !body.visits_breakdown_by_country.every(
        (item: any) =>
          isObject(item) &&
          typeof item.country === "string" &&
          item.country.trim() !== "" &&
          isValidRange(item.percentage)
      )
    ) {
      return "visits_breakdown_by_country has an invalid structure";
    }
  }

  // Visits breakdown by gender
  if (body.visits_breakdown_by_gender !== undefined) {
    if (
      !Array.isArray(body.visits_breakdown_by_gender) ||
      !body.visits_breakdown_by_gender.every(
        (item: any) =>
          isObject(item) &&
          ["male", "female"].includes(item.gender) &&
          isValidRange(item.percentage)
      )
    ) {
      return "visits_breakdown_by_gender has an invalid structure";
    }
  }

  return null;
}

export async function searchCompanies(req: Request, res: Response) {
  try {
    const body = req.body;

    if (!isObject(body)) {
      return res.status(400).json({
        success: false,
        message: "Invalid company search payload",
      });
    }

    const validationError = validatePayload(body);

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError,
      });
    }

    const payload: SaleshandyCompanySearchPayload = {
      ...body,
      page: body.page ?? 1,
      tab: body.tab ?? "total",
    };

    const result = await searchSaleshandyCompanies(payload);

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    console.error("Saleshandy company search error:", error.message);

    return res.status(502).json({
      success: false,
      message: error.message || "Saleshandy company search failed",
    });
  }
}
