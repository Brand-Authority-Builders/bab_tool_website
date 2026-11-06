import { useQuery } from "@tanstack/react-query";

export interface Seniority {
  id: number;
  label: string;
  value: string;
}

interface SenioritiesResponse {
  success: boolean;
  data: Seniority[];
}

async function fetchSeniorities(): Promise<Seniority[]> {
  const baseUrl = process.env.NEXT_PUBLIC_BACKEND_URL;

  if (!baseUrl) {
    throw new Error("NEXT_PUBLIC_BACKEND_URL is not configured");
  }

  const response = await fetch(
    `${baseUrl.replace(/\/$/, "")}/api/filters/seniorities`
  );

  if (!response.ok) {
    throw new Error("Failed to load seniorities");
  }

  const result: SenioritiesResponse = await response.json();

  if (!result.success) {
    throw new Error("Failed to fetch seniorities");
  }

  return result.data;
}

export function useSeniorities() {
  return useQuery({
    queryKey: ["seniorities"],
    queryFn: fetchSeniorities,
  });
}