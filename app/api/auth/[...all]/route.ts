import { auth } from "@/lib/auth";
import { toNextJsHandler } from "better-auth/next-js";
import { NextRequest, NextResponse } from "next/server";
import { getCORSHeaders, handleCorsPreflight } from "@/lib/cors";

const { GET: originalGET, POST: originalPOST } = toNextJsHandler(auth);

export async function OPTIONS(req: NextRequest) {
  return handleCorsPreflight(req);
}

export async function GET(req: NextRequest) {
  const response = await originalGET(req as unknown as Request);
  const nextResponse = NextResponse.json(response);
  const corsHeaders = getCORSHeaders(req);
  Object.entries(corsHeaders).forEach(([key, value]) => {
    nextResponse.headers.set(key, value as string);
  });
  return nextResponse;
}

export async function POST(req: NextRequest) {
  const response = await originalPOST(req as unknown as Request);
  const nextResponse = NextResponse.json(response);
  const corsHeaders = getCORSHeaders(req);
  Object.entries(corsHeaders).forEach(([key, value]) => {
    nextResponse.headers.set(key, value as string);
  });
  return nextResponse;
}
