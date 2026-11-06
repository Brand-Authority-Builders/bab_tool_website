import { useQuery } from "@tanstack/react-query";

export interface JobFunction {
  id: number;
  label: string;
  value: string;
}

interface JobFunctionsResponse {
  success: boolean;
  data: JobFunction[];
}

async function fetchJobFunctions(): Promise<JobFunction[]> {
  const baseUrl = process.env.NEXT_PUBLIC_BACKEND_URL;

  if (!baseUrl) {
    throw new Error("NEXT_PUBLIC_BACKEND_URL is not configured");
  }

  const response = await fetch(
    `${baseUrl.replace(/\/$/, "")}/api/filters/job-functions`
  );

  if (!response.ok) {
    throw new Error("Failed to load job functions");
  }

  const result: JobFunctionsResponse = await response.json();

  if (!result.success) {
    throw new Error("Failed to fetch job functions");
  }

  return result.data;
}

export function useJobFunctions() {
  return useQuery({
    queryKey: ["job-functions"],
    queryFn: fetchJobFunctions,
  });
}