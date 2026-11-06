import { useQuery } from "@tanstack/react-query";

export interface Industry {
  id: number;
  name: string;
}

interface IndustriesResponse {
  success: boolean;
  data: Industry[];
}

async function fetchIndustries(): Promise<Industry[]> {
  const baseUrl = process.env.NEXT_PUBLIC_BACKEND_URL;

  if (!baseUrl) {
    throw new Error("NEXT_PUBLIC_BACKEND_URL is not configured");
  }

  const response = await fetch(
    `${baseUrl.replace(/\/$/, "")}/api/filters/industries`
  );

  if (!response.ok) {
    throw new Error("Failed to load industries");
  }

  const result: IndustriesResponse = await response.json();

  if (!result.success) {
    throw new Error("The industries API returned an unsuccessful response");
  }

  return result.data;
}

export function useIndustries() {
  return useQuery({
    queryKey: ["industries"],
    queryFn: fetchIndustries,
  });
}