
const BLITZ_COMPANY_API_URL =
  "https://api.blitz-api.ai/v2/search/companies";

// --------------------------------------------------
// BLITZ TYPES
// --------------------------------------------------

export interface BlitzCompanySearchPayload {
  company: Record<string, unknown>;
  max_results: number;
  cursor?: string;
}

export interface BlitzCompany {
  linkedin_url?: string;
  linkedin_id?: string;
  name?: string;
  about?: string;
  specialties?: string[];
  industry?: string;
  type?: string;
  size?: string;
  revenue_range?: string;
  employees_on_linkedin?: number;
  followers?: number;
  founded_year?: number;
  hq?: {
    city?: string;
    state?: string;
    country_code?: string;
    country_name?: string;
    region?: string;
    continent?: string;
  };
  domain?: string;
  website?: string;
  [key: string]: unknown;
}

export interface BlitzCompanySearchResponse {
  total_results?: number;
  results?: BlitzCompany[];
  results_length?: number;
  max_results?: number;
  cursor?: string | null;
  fair_usage?: unknown;
  [key: string]: unknown;
}

// --------------------------------------------------
// SEARCH BLITZ COMPANIES
// --------------------------------------------------

export async function searchBlitzCompanies(
  payload: BlitzCompanySearchPayload
): Promise<BlitzCompanySearchResponse> {
  const apiKey = process.env.BLITZ_API_KEY;

  if (!apiKey) {
    throw new Error("BLITZ_API_KEY is not configured");
  }

  console.log("\n========== BLITZ COMPANY SEARCH ==========");
  console.log("Endpoint:", BLITZ_COMPANY_API_URL);
  console.log("Outgoing request payload:");
  console.log(JSON.stringify(payload, null, 2));

  const startedAt = Date.now();

  let response: Response;

  try {
    response = await fetch(BLITZ_COMPANY_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "x-api-key": apiKey,
      },
      // Important: forward the cursor to Blitz.
      body: JSON.stringify(payload),
    });
  } catch (error: any) {
    console.error(
      "Blitz network error:",
      error?.message || error
    );

    throw new Error(
      `Unable to connect to Blitz Company API: ${
        error?.message || "Network error"
      }`
    );
  }

  const responseText = await response.text();
  const duration = Date.now() - startedAt;

  console.log("\n========== BLITZ API RESPONSE ==========");
  console.log("HTTP status:", response.status);
  console.log("HTTP status text:", response.statusText);
  console.log("Request duration:", `${duration}ms`);

  let result: BlitzCompanySearchResponse;

  try {
    result = responseText
      ? JSON.parse(responseText)
      : {};
  } catch {
    console.error(
      "Blitz returned invalid JSON:",
      responseText.slice(0, 2000)
    );

    throw new Error(
      `Blitz returned an invalid JSON response. HTTP status: ${response.status}`
    );
  }

  if (!response.ok) {
    console.error("Blitz API error response:");
    console.error(JSON.stringify(result, null, 2));

    const errorMessage =
      typeof result.message === "string"
        ? result.message
        : `Blitz Company API error: ${response.status}`;

    throw new Error(errorMessage);
  }

  const companies = Array.isArray(result.results)
    ? result.results
    : [];

  console.log("Response keys:", Object.keys(result));
  console.log(
    "Total results:",
    result.total_results ?? "Not provided"
  );
  console.log(
    "Results length:",
    result.results_length ?? "Not provided"
  );
  console.log("Actual results received:", companies.length);
  console.log(
    "Maximum results:",
    result.max_results ?? "Not provided"
  );

  console.log(
    "Next cursor available:",
    Boolean(result.cursor)
  );

  console.log(
    "Next cursor value:",
    result.cursor ?? "No more pages"
  );

  console.log("Company preview:");
  console.log(
    JSON.stringify(
      companies.slice(0, 3).map((company) => ({
        name: company.name,
        industry: company.industry,
        domain: company.domain,
        website: company.website,
        linkedin_url: company.linkedin_url,
        employees_on_linkedin:
          company.employees_on_linkedin,
        hq: company.hq,
      })),
      null,
      2
    )
  );

  console.log("========== END BLITZ RESPONSE ==========\n");

  return result;
}
