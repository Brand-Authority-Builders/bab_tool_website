

// const CONTACTOUT_SEARCH_URL =
//   "https://api.contactout.com/v1/people/search";

// const CONTACTOUT_PROFILE_URL =
//   "https://api.contactout.com/v1/linkedin/enrich";

// /**
//  * Existing ContactOut people search.
//  */
// export async function searchContactOut(
//   payload: Record<string, any>
// ) {
//   const token = process.env.CONTACTOUT_API_TOKEN;

//   if (!token) {
//     throw new Error("CONTACTOUT_API_TOKEN is not configured");
//   }

//   const response = await fetch(CONTACTOUT_SEARCH_URL, {
//     method: "POST",
//     headers: {
//       "Content-Type": "application/json",
//       Accept: "application/json",
//       token,
//     },
//     body: JSON.stringify(payload),
//   });

//   const responseText = await response.text();

//   let data: any;

//   try {
//     data = JSON.parse(responseText);
//   } catch {
//     data = { message: responseText };
//   }

//   if (!response.ok) {
//     throw new Error(
//       data?.message || `ContactOut API error: ${response.status}`
//     );
//   }

//   return data;
// }

// /**
//  * Fetch complete LinkedIn profile information from ContactOut.
//  *
//  * profile_only=true returns profile details without contact information.
//  */
// export async function enrichLinkedInProfile(
//   linkedinUrl: string
// ): Promise<Record<string, unknown> | null> {
//   const token = process.env.CONTACTOUT_API_TOKEN;

//   if (!token) {
//     throw new Error("CONTACTOUT_API_TOKEN is not configured");
//   }

//   const url = new URL(CONTACTOUT_PROFILE_URL);

//   url.searchParams.set("profile", linkedinUrl);
//   url.searchParams.set("profile_only", "true");

//   const response = await fetch(url.toString(), {
//     method: "GET",
//     headers: {
//       Accept: "application/json",
//       token,
//     },
//     signal: AbortSignal.timeout(30000),
//   });

//   const responseText = await response.text();

//   let data: any;

//   try {
//     data = JSON.parse(responseText);
//   } catch {
//     data = { message: responseText };
//   }

//   if (!response.ok) {
//     throw new Error(
//       data?.message ||
//         `ContactOut profile enrichment failed: ${response.status}`
//     );
//   }

//   if (
//     typeof data?.status_code === "number" &&
//     data.status_code !== 200
//   ) {
//     throw new Error(
//       data?.message ||
//         `ContactOut returned status ${data.status_code}`
//     );
//   }

//   if (
//     !data?.profile ||
//     typeof data.profile !== "object" ||
//     Array.isArray(data.profile)
//   ) {
//     return null;
//   }

//   return data.profile as Record<string, unknown>;
// }




const BLITZ_PERSON_ENRICHMENT_URL =
  "https://api.blitz-api.ai/v2/enrichment/person";

/**
 * Fetch LinkedIn profile information from Blitz API.
 */
export async function enrichLinkedInProfile(
  linkedinUrl: string
): Promise<Record<string, unknown> | null> {
  const apiKey = process.env.BLITZ_API_KEY;

  if (!apiKey) {
    throw new Error("BLITZ_API_KEY is not configured");
  }

  const response = await fetch(BLITZ_PERSON_ENRICHMENT_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      "x-api-key": apiKey,
    },
    body: JSON.stringify({
      person_linkedin_url: linkedinUrl,
    }),
    signal: AbortSignal.timeout(30000),
  });

  const responseText = await response.text();

  let data: any;

  try {
    data = JSON.parse(responseText);
  } catch {
    data = { message: responseText };
  }

  if (!response.ok) {
    throw new Error(
      data?.message ||
        `Blitz API profile enrichment failed: ${response.status}`
    );
  }

  if (data?.found !== true) {
    return null;
  }

  if (
    !data?.person ||
    typeof data.person !== "object" ||
    Array.isArray(data.person)
  ) {
    return null;
  }

  return data.person as Record<string, unknown>;
}
