const CONTACTOUT_API_URL = "https://api.contactout.com/v1/people/search";

export async function searchContactOut(payload: Record<string, any>) {
  const token = process.env.CONTACTOUT_API_TOKEN;

  if (!token) {
    throw new Error("CONTACTOUT_API_TOKEN is not configured");
  }

  const response = await fetch(CONTACTOUT_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      token,
    },
    body: JSON.stringify(payload),
  });

  const responseText = await response.text();

  let data;

  try {
    data = JSON.parse(responseText);
  } catch {
    data = { message: responseText };
  }

  if (!response.ok) {
    throw new Error(
      data?.message || `ContactOut API error: ${response.status}`
    );
  }

  return data;
}