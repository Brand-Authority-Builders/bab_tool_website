
import { Request, Response } from "express";

const BLITZ_PEOPLE_SEARCH_URL =
  "https://api.blitz-api.ai/v2/search/people";

const MAX_RESULTS_PER_REQUEST = 50;
const MAX_TOTAL_RESULTS = 10000;

async function requestBlitzPeople(
  payload: Record<string, any>,
  apiKey: string,
  batchNumber: number
) {
  console.log("\n========== BLITZ API REQUEST ==========");
  console.log("[Blitz] Batch:", batchNumber);
  console.log("[Blitz] Endpoint:", BLITZ_PEOPLE_SEARCH_URL);
  console.log("[Blitz] max_results:", payload.max_results);
  console.log("[Blitz] cursor:", payload.cursor ?? null);
  console.log("[Blitz] Request payload:");
  console.dir(payload, { depth: null });

  const response = await fetch(BLITZ_PEOPLE_SEARCH_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
    },
    body: JSON.stringify(payload),
  });

  const responseText = await response.text();

  let data: any;

  try {
    data = responseText ? JSON.parse(responseText) : {};
  } catch {
    data = { message: responseText };
  }

  console.log("\n========== BLITZ API RESPONSE ==========");
  console.log("[Blitz] Batch:", batchNumber);
  console.log("[Blitz] HTTP status:", response.status);
  console.log("[Blitz] HTTP OK:", response.ok);
  console.log("[Blitz] Raw response:");
  console.log(responseText);
  console.log("[Blitz] Parsed response:");
  console.dir(data, { depth: null });

  return {
    ok: response.ok,
    status: response.status,
    data,
  };
}

export async function searchPeople(req: Request, res: Response) {
  console.log("\n\n==============================================");
  console.log("       BLITZ PEOPLE SEARCH STARTED");
  console.log("==============================================");

  try {
    const payload = req.body;

    console.log("[Blitz] Incoming request body:");
    console.dir(payload, { depth: null });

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

    const apiKey = process.env.BLITZ_API_KEY;

    if (!apiKey) {
      console.error("[Blitz] BLITZ_API_KEY is missing.");

      return res.status(500).json({
        success: false,
        message: "BLITZ_API_KEY is not configured on the backend",
      });
    }

    const requestedResults = Number(payload.max_results ?? 10);

    console.log("[Blitz] Requested total profiles:", requestedResults);
    console.log("[Blitz] Maximum profiles per vendor request:",
      MAX_RESULTS_PER_REQUEST
    );

    if (
      !Number.isInteger(requestedResults) ||
      requestedResults < 1 ||
      requestedResults > MAX_TOTAL_RESULTS
    ) {
      return res.status(400).json({
        success: false,
        message: `max_results must be an integer between 1 and ${MAX_TOTAL_RESULTS}.`,
      });
    }

    // --------------------------------------------------
    // SINGLE REQUEST: 1 TO 50 PROFILES
    // --------------------------------------------------

    if (requestedResults <= MAX_RESULTS_PER_REQUEST) {
      console.log("[Blitz] Single-request mode.");

      const result = await requestBlitzPeople(
        payload,
        apiKey,
        1
      );

      if (!result.ok) {
        console.error("[Blitz] Single request failed.");

        return res.status(result.status).json({
          success: false,
          message: "Blitz API request failed",
          status: result.status,
          data: result.data,
        });
      }

      console.log("[Blitz] Single request completed.");

      return res.status(200).json({
        success: true,
        data: result.data,
      });
    }

    // --------------------------------------------------
    // BATCH MODE: MORE THAN 50 PROFILES
    // --------------------------------------------------

    console.log("[Blitz] Batch mode enabled.");

    let cursor: string | null = payload.cursor ?? null;

    let combinedResults: any[] = [];
    let firstPageData: any = null;

    let batchNumber = 0;

    const seenCursors = new Set<string>();

    while (combinedResults.length < requestedResults) {
      batchNumber++;

      console.log("\n==============================================");
      console.log(`[Blitz] STARTING BATCH ${batchNumber}`);
      console.log("[Blitz] Profiles collected so far:",
        combinedResults.length
      );
      console.log("[Blitz] Profiles still needed:",
        requestedResults - combinedResults.length
      );
      console.log("[Blitz] Current cursor:", cursor);
      console.log("==============================================");

      const pagePayload: Record<string, any> = {
        ...payload,
        max_results: MAX_RESULTS_PER_REQUEST,
        cursor,
      };

      const result = await requestBlitzPeople(
        pagePayload,
        apiKey,
        batchNumber
      );

      if (!result.ok) {
        console.error(
          `[Blitz] Batch ${batchNumber} failed.`
        );

        return res.status(result.status).json({
          success: false,
          message: "Blitz API batch request failed",
          status: result.status,
          data: result.data,
          profiles_collected: combinedResults.length,
          requested_results: requestedResults,
        });
      }

      const pageData = result.data;

      if (!Array.isArray(pageData?.results)) {
        console.error("[Blitz] Invalid results array.");
        console.dir(pageData, { depth: null });

        return res.status(502).json({
          success: false,
          message:
            "Blitz API returned an invalid people results response.",
          data: pageData,
        });
      }

      if (!firstPageData) {
        firstPageData = pageData;
      }

      const batchResults = pageData.results;

      combinedResults.push(...batchResults);

      console.log("\n========== BATCH PROGRESS ==========");
      console.log("[Blitz] Batch number:", batchNumber);
      console.log("[Blitz] Profiles in this batch:",
        batchResults.length
      );
      console.log("[Blitz] Total profiles collected:",
        combinedResults.length
      );
      console.log("[Blitz] Requested total:",
        requestedResults
      );
      console.log("[Blitz] Profiles remaining:",
        Math.max(0, requestedResults - combinedResults.length)
      );

      // Get the next cursor from the vendor response.
      const nextCursor = pageData.cursor ?? null;

      console.log("[Blitz] Next cursor:", nextCursor);

      // Stop if the API has no more pages.
      if (!nextCursor) {
        console.log(
          "[Blitz] No next cursor. Pagination completed."
        );
        break;
      }

      // Avoid infinite loops if the API repeats a cursor.
      if (seenCursors.has(nextCursor)) {
        console.error(
          "[Blitz] Repeated cursor detected. Stopping pagination.",
          nextCursor
        );
        break;
      }

      seenCursors.add(nextCursor);
      cursor = nextCursor;
    }

    // Return only the number requested.
    const finalResults = combinedResults.slice(
      0,
      requestedResults
    );

    console.log("\n==============================================");
    console.log("       BLITZ PEOPLE SEARCH COMPLETED");
    console.log("==============================================");
    console.log("[Blitz] Total batches processed:", batchNumber);
    console.log("[Blitz] Total profiles collected:",
      combinedResults.length
    );
    console.log("[Blitz] Profiles returned:",
      finalResults.length
    );
    console.log("[Blitz] Profiles requested:",
      requestedResults
    );
    console.log("[Blitz] Final response preview:");

    console.dir(
      {
        success: true,
        returned_results: finalResults.length,
        requested_results: requestedResults,
        batches_processed: batchNumber,
        cursor: null,
      },
      { depth: null }
    );

    console.log("==============================================\n");

    return res.status(200).json({
      success: true,
      data: {
        ...firstPageData,
        results: finalResults,
        cursor: null,
        returned_results: finalResults.length,
      },
    });
  } catch (error: any) {
    console.error("\n========== BLITZ PEOPLE SEARCH ERROR ==========");
    console.error("[Blitz] Error:", error);
    console.error("[Blitz] Stack:", error?.stack);
    console.error("================================================");

    return res.status(502).json({
      success: false,
      message: error.message || "Blitz people search failed",
    });
  }
}
