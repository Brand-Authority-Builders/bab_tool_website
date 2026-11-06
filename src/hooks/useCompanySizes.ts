import { useQuery } from "@tanstack/react-query";

export interface CompanySize {
  id: number;
  label: string;
  value: string;
}

interface CompanySizesResponse {
  success: boolean;
  data: CompanySize[];
}

async function fetchCompanySizes(): Promise<CompanySize[]> {
  const baseUrl = process.env.NEXT_PUBLIC_BACKEND_URL;

  if (!baseUrl) {
    throw new Error("NEXT_PUBLIC_BACKEND_URL is not configured");
  }

  const response = await fetch(
    `${baseUrl.replace(/\/$/, "")}/api/filters/company-sizes`
  );

  if (!response.ok) {
    throw new Error("Failed to load company sizes");
  }

  const result: CompanySizesResponse = await response.json();

  if (!result.success) {
    throw new Error("Failed to fetch company sizes");
  }

  return result.data;
}

export function useCompanySizes() {
  return useQuery({
    queryKey: ["company-sizes"],
    queryFn: fetchCompanySizes,
  });
}