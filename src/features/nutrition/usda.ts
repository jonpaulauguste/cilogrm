import "server-only";

import { serverEnv } from "@/lib/env/server";

import type { Food } from "./types";
import { parseUsdaSearch } from "./usda-parse";

const ENDPOINT = "https://api.nal.usda.gov/fdc/v1/foods/search";
/** USDA data changes rarely; one day of caching per query is plenty. */
const CACHE_SECONDS = 60 * 60 * 24;

async function search(query: string, dataTypes: string[], pageSize: number): Promise<Food[]> {
  // DEMO_KEY works for local development (tight per-IP limits); production
  // sets USDA_API_KEY (free, 1,000 requests/hour).
  const params = new URLSearchParams({
    api_key: serverEnv().USDA_API_KEY ?? "DEMO_KEY",
    query,
    pageSize: String(pageSize),
  });
  for (const type of dataTypes) params.append("dataType", type);

  // GET (not POST) so Next's data cache can share identical searches across
  // members, which keeps us well inside the shared API quota.
  const response = await fetch(`${ENDPOINT}?${params}`, {
    next: { revalidate: CACHE_SECONDS },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) {
    throw new Error(`USDA search failed (${response.status})`);
  }
  return parseUsdaSearch(await response.json());
}

/**
 * Generic foods first (cleaner names, reliable values), then branded
 * products. Two small requests in parallel beat one big mixed list where
 * branded rows drown out "banana".
 */
export async function searchUsda(query: string): Promise<Food[]> {
  const [generic, branded] = await Promise.allSettled([
    search(query, ["Foundation", "SR Legacy", "Survey (FNDDS)"], 15),
    search(query, ["Branded"], 15),
  ]);
  if (generic.status === "rejected" && branded.status === "rejected") {
    throw generic.reason;
  }
  return [
    ...(generic.status === "fulfilled" ? generic.value : []),
    ...(branded.status === "fulfilled" ? branded.value : []),
  ];
}
