
import { Request, Response } from "express";
// import { searchSaleshandy } from "../services/saleshandy.service";
import { searchContactOut } from "../services/saleshandy.service";

export async function searchPeople(req: Request, res: Response) {
  try {
    const payload = req.body;

    if (
      !payload ||
      typeof payload !== "object" ||
      Array.isArray(payload)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid search payload",
      });
    }

    // const result = await searchSaleshandy(payload);
    const personName =
  payload.full_name?.includes?.[0] || "";

const result = await searchContactOut(
  personName,
  payload.page || 1,
  25
);

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    console.error("People search error:", error.message);

    return res.status(502).json({
      success: false,
      message: error.message || "People search failed",
    });
  }
}
