
// const SALESHANDY_API_URL =
//   "https://open-api.saleshandy.com/v1/search/people";

// export async function searchSaleshandy(
//   payload: Record<string, any>
// ) {
//   const apiKey = process.env.SALESHANDY_API_KEY;

//   if (!apiKey) {
//     throw new Error("SALESHANDY_API_KEY is not configured");
//   }

//   const response = await fetch(SALESHANDY_API_URL, {
//     method: "POST",
//     headers: {
//       "Content-Type": "application/json",
//       Accept: "application/json",
//       "x-api-key": apiKey,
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
//       data?.message ||
//         `Saleshandy API error: ${response.status}`
//     );
//   }

//   return data;
// }




const CONTACTOUT_API_URL =
  "https://api.contactout.com/v1/people/search";

export async function searchContactOut(
  personName: string,
  page: number = 1,
  pageSize: number = 25
) {
  const apiKey = process.env.CONTACTOUT_API_TOKEN;

  if (!apiKey) {
    throw new Error("CONTACTOUT_API_TOKEN is not configured");
  }

  const payload = {
    page,
    page_size: pageSize,
    name: personName,
  };

  const response = await fetch(CONTACTOUT_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      token: apiKey,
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

  if (!response.ok) {
    console.error("ContactOut API error:", response.status, data);

    throw new Error(
      data?.message ||
        `ContactOut API error: ${response.status}`
    );
  }

  return data;
}
