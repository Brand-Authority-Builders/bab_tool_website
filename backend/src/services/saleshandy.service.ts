
const SALESHANDY_API_URL =
  "https://open-api.saleshandy.com/v1/search/people";

export async function searchSaleshandy(
  payload: Record<string, any>
) {
  const apiKey = process.env.SALESHANDY_API_KEY;

  if (!apiKey) {
    throw new Error("SALESHANDY_API_KEY is not configured");
  }

  const response = await fetch(SALESHANDY_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      "x-api-key": apiKey,
    },
    body: JSON.stringify(payload),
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
        `Saleshandy API error: ${response.status}`
    );
  }

  return data;
}
