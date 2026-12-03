
import type {
  Request,
  Response,
  NextFunction,
  RequestHandler,
} from "express";

import supabase from "../config/supabase";
import { requireSupabaseAuth } from "./requireSupabaseAuth";

async function releaseReservation(userId: string) {
  const { error } = await supabase.rpc(
    "release_user_free_search",
    {
      p_user_id: userId,
    }
  );

  if (error) {
    console.error(
      "[Free Search] Failed to refund user search:",
      error
    );
  }
}

const enforceFreeSearchLimit: RequestHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user?.id;

    if (!userId) {
      res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
      return;
    }

    // Credit balances are read from the existing enrichment service. Never
    // accept balances or an account ID from the search request body.
    const phoneEnrichmentUrl = process.env.PHONE_ENRICHMENT_URL;
    const authorization = req.headers.authorization;
    if (!phoneEnrichmentUrl || !authorization?.startsWith("Bearer ")) {
      res.status(500).json({
        success: false,
        message: "Unable to verify search credits. Please try again.",
      });
      return;
    }

    let creditsResponse: globalThis.Response;
    try {
      const creditsUrl = new URL("/api/enrichment/credits", phoneEnrichmentUrl);
      creditsResponse = await fetch(creditsUrl, {
        method: "GET",
        headers: { Authorization: authorization },
      });
    } catch (error) {
      console.error("[Free Search] Credit lookup failed:", error);
      res.status(502).json({
        success: false,
        message: "Unable to verify search credits. Please try again.",
      });
      return;
    }

    const creditsData = await creditsResponse.json().catch(() => null);
    if (
      !creditsResponse.ok ||
      !creditsData ||
      creditsData.success !== true ||
      !creditsData.data ||
      creditsData.data.userId !== userId ||
      typeof creditsData.data.emailCredits !== "number" ||
      typeof creditsData.data.phoneCredits !== "number"
    ) {
      console.error("[Free Search] Credit lookup returned invalid data", {
        status: creditsResponse.status,
      });
      res.status(502).json({
        success: false,
        message: "Unable to verify search credits. Please try again.",
      });
      return;
    }

    // Users with either credit balance available retain the existing search
    // behavior and do not consume a free-search allowance.
    if (
      creditsData.data.emailCredits !== 0 ||
      creditsData.data.phoneCredits !== 0
    ) {
      next();
      return;
    }

    // Pagination must not consume another search.
    const hasCursor =
      typeof req.body?.cursor === "string" &&
      req.body.cursor.trim().length > 0;

    const isLaterPage =
      Number.isInteger(req.body?.page) &&
      req.body.page > 1;

    if (hasCursor || isLaterPage) {
      next();
      return;
    }

    // Atomically reserve one of the 3 free searches for this user.
    const { data: reserved, error } = await supabase.rpc(
      "reserve_user_free_search",
      {
        p_user_id: userId,
      }
    );

    if (error) {
      console.error(
        "[Free Search] Reservation failed:",
        error
      );

      res.status(500).json({
        success: false,
        message: "Unable to verify search access. Please try again.",
      });
      return;
    }

    if (reserved !== true) {
      res.status(403).json({
        success: false,
        code: "FREE_SEARCH_LIMIT_EXCEEDED",
        message: "You don't have any credits. Please add credits.",
      });
      return;
    }

    // Refund the reservation if the search fails.
    res.once("finish", () => {
      if (res.statusCode >= 400) {
        void releaseReservation(userId);
      }
    });

    next();
  } catch (error) {
    console.error("[Free Search] Middleware error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to verify search access. Please try again.",
    });
  }
};

export const searchAccessMiddleware: RequestHandler[] = [
  requireSupabaseAuth,
  enforceFreeSearchLimit,
];
