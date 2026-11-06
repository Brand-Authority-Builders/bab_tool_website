import { Request, Response } from "express";
import {
  getActiveIndustries,
  getActiveCompanySizes,
} from "../services/filters.service";

import { getActiveJobFunctions } from "../services/filters.service";

export async function getIndustries(
  _req: Request,
  res: Response
): Promise<void> {
  try {
    const industries = await getActiveIndustries();

    res.setHeader(
      "Cache-Control",
      "public, max-age=3600, stale-while-revalidate=86400"
    );

    res.status(200).json({
      success: true,
      data: industries,
    });
  } catch (error) {
    console.error("Failed to fetch industries:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch industries",
    });
  }
}


export async function getCompanySizes(
  _req: Request,
  res: Response
): Promise<void> {
  try {
    const companySizes = await getActiveCompanySizes();

    res.setHeader(
      "Cache-Control",
      "public, max-age=3600, stale-while-revalidate=86400"
    );

    res.status(200).json({
      success: true,
      data: companySizes,
    });
  } catch (error) {
    console.error("Failed to fetch company sizes:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch company sizes",
    });
  }
}


import { getActiveSeniorities } from "../services/filters.service";

export async function getSeniorities(
  _req: Request,
  res: Response
): Promise<void> {
  try {
    const seniorities = await getActiveSeniorities();

    res.setHeader(
      "Cache-Control",
      "public, max-age=3600, stale-while-revalidate=86400"
    );

    res.status(200).json({
      success: true,
      data: seniorities,
    });
  } catch (error) {
    console.error("Failed to fetch seniorities:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch seniorities",
    });
  }
}


export const getJobFunctions = async (
  req: Request,
  res: Response
) => {
  try {
    const data = await getActiveJobFunctions();

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    console.error("Error fetching job functions:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch job functions",
    });
  }
};