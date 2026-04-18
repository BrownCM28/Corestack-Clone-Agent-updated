// Alias — Make.com points here; delegates to the shared ingest handler.
import { handleIngest } from "@/lib/ingest-handler";
import { getCORSHeaders, handleCorsPreflight } from "@/lib/cors";
import type { NextRequest } from "next/server";

export async function OPTIONS(req: NextRequest) {
  return handleCorsPreflight(req);
}

export async function POST(req: NextRequest) {
  const result = await handleIngest(req);
  
  // Add CORS headers to the response
  const corsHeaders = getCORSHeaders(req);
  Object.entries(corsHeaders).forEach(([key, value]) => {
    result.headers.set(key, value as string);
  });
  
  return result;
}
