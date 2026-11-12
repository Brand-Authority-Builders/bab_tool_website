
const SALESHANDY_COMPANY_API_URL =
  "https://open-api.saleshandy.com/v1/search/companies";

export interface SaleshandyRange {
  min?: string;
  max?: string;
}

export interface SaleshandyIncludeExclude {
  includes?: string[];
  excludes?: string[];
  exactMatch?: number;
}

export interface SaleshandyCompanySearchPayload {
  signalIds?: number[];
  newsIds?: number[];

  company_name?: SaleshandyIncludeExclude;
  company_hq_location?: SaleshandyIncludeExclude;
  company_founded_year?: SaleshandyRange;
  company_industry?: SaleshandyIncludeExclude;
  company_domain?: SaleshandyIncludeExclude;

  type?: string;
  sic_codes?: { includes?: string[] };
  naics_codes?: { includes?: string[] };

  product_reviews_score_change?: {
    duration?: string;
    direction?: string;
    points_range?: SaleshandyRange;
  };

  is_b2b?: boolean;
  is_saas?: boolean;

  technologies_used?: { includes?: string[] };

  last_funding_round_name?: { includes?: string[] };
  last_funding_round_amount_raised?: SaleshandyRange;
  last_funding_round_announced_date?: SaleshandyRange;

  funding_rounds_name?: { includes?: string[] };
  company_funding_amount?: SaleshandyRange;
  company_funding_date?: SaleshandyRange;

  company_annual_revenue?: SaleshandyRange;
  company_size?: SaleshandyRange;

  employee_count_seniority?: Array<{
    group: string;
    count: SaleshandyRange;
  }>;

  employee_count_department?: Array<{
    group: string;
    count: SaleshandyRange;
  }>;

  base_salary?: Array<{
    title: SaleshandyIncludeExclude;
    range: SaleshandyRange;
  }>;

  ownership_status?: string;

  website?: { includes?: string[] };

  look_alike_company_name?: Array<{
    value: string;
  }>;

  linkedin_url?: SaleshandyIncludeExclude;

  followers_count_linkedin?: SaleshandyRange;
  active_job_postings_title?: { includes?: string[] };
  active_job_postings_count?: SaleshandyRange;
  total_website_visits_monthly?: SaleshandyRange;
  rank_global?: SaleshandyRange;

  visits_breakdown_by_country?: Array<{
    country: string;
    percentage: SaleshandyRange;
  }>;

  visits_breakdown_by_gender?: Array<{
    gender: string;
    percentage: SaleshandyRange;
  }>;

  product_reviews_aggregate_score?: SaleshandyRange;
  product_reviews_count?: SaleshandyRange;

  employee_reviews_total_count?: SaleshandyRange;
  employee_reviews_aggregate_score?: SaleshandyRange;
  employee_reviews_business_outlook?: SaleshandyRange;
  employee_reviews_ceo_approval?: SaleshandyRange;
  employee_reviews_career_opportunities?: SaleshandyRange;
  employee_reviews_recommend?: SaleshandyRange;
  employee_reviews_work_life_balance?: SaleshandyRange;
  employee_reviews_culture_values?: SaleshandyRange;

  keywords?: { includes?: string[] };
  social_urls?: { includes?: string[] };

  page?: number;
  tab?: "total" | "netNew";
}

// --------------------------------------------------
// SALESHandy COMPANY TYPES
// --------------------------------------------------

interface SaleshandyCompanyLocation {
  location_address?: string;
  is_primary?: boolean;
}

interface SaleshandyCompany {
  id?: number;
  name?: string;
  linkedin_url?: string;
  website_domain?: string;
  twitter_url?: string;
  facebook_url?: string;
  instagram_url?: string;
  youtube_url?: string;
  crunchbase_url?: string;

  location?: {
    city?: string;
    state?: string;
    country?: string;
  };

  // API may return an array, a single object, or null.
  company_locations?:
    | SaleshandyCompanyLocation[]
    | SaleshandyCompanyLocation
    | null;

  founded_year?: number | string;
  industry?: string;
  type?: string;
  employee_count?: number;
  is_b2b?: boolean | null;
  is_saas?: boolean | null;
  socials?: string[];
}

interface SaleshandyResponse {
  message?: string;
  payload?: {
    status?: string;
    total_results?: number;
    page?: number;
    per_page?: number;
    total_pages?: number;
    has_next_page?: boolean;
    has_previous_page?: boolean;
    company?: SaleshandyCompany[];
  };
}

// --------------------------------------------------
// LOCATION NORMALIZER
// --------------------------------------------------

function normalizeCompanyLocations(
  locations:
    | SaleshandyCompanyLocation[]
    | SaleshandyCompanyLocation
    | null
    | undefined
): SaleshandyCompanyLocation[] {
  if (Array.isArray(locations)) {
    return locations;
  }

  if (
    locations &&
    typeof locations === "object"
  ) {
    return [locations];
  }

  return [];
}

// --------------------------------------------------
// MAP SALESHandy COMPANY
// --------------------------------------------------

function mapSaleshandyCompany(company: SaleshandyCompany) {
  const location = [
    company.location?.city,
    company.location?.state,
    company.location?.country,
  ]
    .filter(Boolean)
    .join(", ");

  // Normalize company_locations before using array methods.
  const companyLocations = normalizeCompanyLocations(
    company.company_locations
  );

  const primaryAddress =
    companyLocations.find(
      (item) => item?.is_primary === true
    )?.location_address ||
    companyLocations[0]?.location_address ||
    "";

  const foundedYear =
    typeof company.founded_year === "number"
      ? company.founded_year
      : typeof company.founded_year === "string" &&
          /^\d{4}$/.test(company.founded_year)
        ? Number(company.founded_year)
        : undefined;

  return {
    id: company.id,
    name: company.name || "Unknown company",

    // Existing CompanyCard fields
    url: company.linkedin_url || "",
    domain: company.website_domain || "",
    website: company.website_domain || "",
    logo_url: "",
    overview: "",
    headquarter: location || primaryAddress || "",
    location,
    country: company.location?.country || "",
    industry: company.industry || "",
    type: company.type || "",
    founded_at: foundedYear,

    // Existing employee fields
    employees: company.employee_count,
    size: company.employee_count,

    // Additional Saleshandy information
    socials: Array.isArray(company.socials)
      ? company.socials
      : [],

    twitter_url: company.twitter_url || "",
    facebook_url: company.facebook_url || "",
    instagram_url: company.instagram_url || "",
    youtube_url: company.youtube_url || "",
    crunchbase_url: company.crunchbase_url || "",

    is_b2b: company.is_b2b,
    is_saas: company.is_saas,
  };
}

// --------------------------------------------------
// SEARCH SALESHandy COMPANIES
// --------------------------------------------------

export async function searchSaleshandyCompanies(
  payload: SaleshandyCompanySearchPayload
) {
  // const apiKey = process.env.SALESHANDY_API_KEY;

  // if (!apiKey) {
  //   throw new Error("SALESHANDY_API_KEY is not configured");
  // }

  // Using the existing ContactOut API token from .env
const apiKey = process.env.CONTACTOUT_API_TOKEN;

if (!apiKey) {
  throw new Error("CONTACTOUT_API_TOKEN is not configured");
}

  const response = await fetch(
    SALESHANDY_COMPANY_API_URL,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "x-api-key": apiKey,
      },
      body: JSON.stringify(payload),
    }
  );

  const responseText = await response.text();

  let result: SaleshandyResponse;

  try {
    result = responseText
      ? JSON.parse(responseText)
      : {};
  } catch {
    throw new Error(
      `Saleshandy returned an invalid JSON response: ${responseText}`
    );
  }

  if (!response.ok) {
    throw new Error(
      result?.message ||
        `Saleshandy Company API error: ${response.status}`
    );
  }

  const saleshandyPayload = result.payload;

  if (!saleshandyPayload) {
    throw new Error(
      "Invalid Saleshandy response: payload is missing"
    );
  }

  // Protect against an unexpected company response format.
  const rawCompanies = Array.isArray(
    saleshandyPayload.company
  )
    ? saleshandyPayload.company
    : [];

  const companies = rawCompanies.map(
    mapSaleshandyCompany
  );

  return {
    companies,
    metadata: {
      page: saleshandyPayload.page ?? payload.page ?? 1,

      page_size:
        saleshandyPayload.per_page ?? 25,

      total_results:
        saleshandyPayload.total_results ?? companies.length,

      total_pages:
        saleshandyPayload.total_pages ?? 1,

      has_next_page:
        saleshandyPayload.has_next_page ?? false,

      has_previous_page:
        saleshandyPayload.has_previous_page ?? false,
    },
  };
}
