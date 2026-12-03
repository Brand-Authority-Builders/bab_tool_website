
const STORAGE_KEY = "free_search_browser_id";

export function getFreeSearchBrowserId(): string {
  if (typeof window === "undefined") {
    throw new Error("Browser ID can only be generated in the browser.");
  }

  let browserId = localStorage.getItem(STORAGE_KEY);

  if (!browserId) {
    browserId = crypto.randomUUID();
    localStorage.setItem(STORAGE_KEY, browserId);
  }

  return browserId;
}

export function withFreeSearchId(headers?: HeadersInit): Headers {
  const updatedHeaders = new Headers(headers);
  const browserId = getFreeSearchBrowserId();

  updatedHeaders.set("X-Free-Search-Id", browserId);

  console.log("[Frontend Free Search] Generated ID:", browserId);
  console.log(
    "[Frontend Free Search] Request headers:",
    Object.fromEntries(updatedHeaders.entries())
  );

  return updatedHeaders;
}
