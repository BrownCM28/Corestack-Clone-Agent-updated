// Theirstack webhook — maps native payload to CoreStack schema then delegates to ingest.
import { logger } from "@/lib/logger";
import { NextResponse } from "next/server";
import { handleIngest } from "@/lib/ingest-handler";
import { getCORSHeaders, handleCorsPreflight } from "@/lib/cors";
import type { NextRequest } from "next/server";

export async function OPTIONS(req: NextRequest) {
  return handleCorsPreflight(req);
}

// Theirstack sends job objects nested like this (simplified):
// {
//   job_title: string
//   company_object: { name: string }
//   city: string | null
//   country: string | null
//   employment_type: string | null
//   min_annual_salary: number | null
//   max_annual_salary: number | null
//   description: string
//   final_url: string | null
//   posted_at: string | null
// }
// The payload may be a single object OR { jobs: [...] } OR an array.

function mapTheirstack(raw: Record<string, unknown>): Record<string, unknown> {
  const city = (raw.city as string | null) ?? "";
  const country = (raw.country as string | null) ?? "";
  const location = [city, country].filter(Boolean).join(", ") || "Remote";

  const company =
    (raw.company_object as { name?: string } | null)?.name ??
    (raw.company as string | null) ??
    "Unknown";

  return {
    title: raw.job_title ?? raw.title,
    company,
    location,
    description: raw.description ?? "",
    applyUrl: raw.final_url ?? raw.apply_url ?? null,
    jobType: raw.employment_type ?? null,
    salaryMin: raw.min_annual_salary ?? null,
    salaryMax: raw.max_annual_salary ?? null,
    postedAt: raw.posted_at ?? null,
    source: "Theirstack",
  };
}

export async function POST(req: Request): Promise<NextResponse> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  // Normalise to an array of raw Theirstack job objects
  let rawJobs: Record<string, unknown>[];
  if (Array.isArray(body)) {
    rawJobs = body as Record<string, unknown>[];
  } else if (
    body &&
    typeof body === "object" &&
    "jobs" in body &&
    Array.isArray((body as { jobs: unknown }).jobs)
  ) {
    rawJobs = (body as { jobs: Record<string, unknown>[] }).jobs;
  } else {
    rawJobs = [body as Record<string, unknown>];
  }

  logger.info(`[theirstack] received ${rawJobs.length} job(s)`);

  // Map to CoreStack shape and forward to the shared ingest handler
  const mapped = rawJobs.map(mapTheirstack);
  const payload = mapped.length === 1 ? mapped[0] : mapped;

  const syntheticReq = new Request(req.url, {
    method: "POST",
    headers: req.headers,
    body: JSON.stringify(payload),
  });

  const result = await handleIngest(syntheticReq);
  
  // Add CORS headers to the response
  const corsHeaders = getCORSHeaders(req);
  Object.entries(corsHeaders).forEach(([key, value]) => {
    result.headers.set(key, value as string);
  });
  
  return result;
}
