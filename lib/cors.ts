import { NextRequest, NextResponse } from "next/server";

/**
 * Default allowed origins for production - corestack.io domains
 */
export const ALLOWED_ORIGINS = [
  // Production domains
  "https://corestack.io",
  "https://www.corestack.io",
  "https://api.corestack.io",
  // Development
  "http://localhost:3000",
  "http://localhost:3001",
  "http://127.0.0.1:3000",
];

/**
 * Check if an origin is allowed
 */
export function allowOrigin(origin: string | null): boolean {
  if (!origin) return false;
  return ALLOWED_ORIGINS.some((allowed) => origin === allowed);
}

/**
 * Get the origin from the request
 */
export function getRequestOrigin(req: NextRequest): string | null {
  const origin = req.headers.get("origin");
  if (origin) return origin;
  
  // Fallback to referer
  const referer = req.headers.get("referer");
  if (referer) {
    try {
      const url = new URL(referer);
      return url.origin;
    } catch {
      return null;
    }
  }
  
  return null;
}

/**
 * Get CORS headers based on the request origin
 */
export function getCORSHeaders(req: NextRequest): Record<string, string> {
  const origin = getRequestOrigin(req);
  const allowedOrigin = allowOrigin(origin) ? origin! : ALLOWED_ORIGINS[0];
  
  return {
    "Access-Control-Allow-Origin": allowedOrigin,
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Max-Age": "86400",
  };
}

/**
 * Create a CORS preflight response
 */
export function handleCorsPreflight(req: NextRequest): NextResponse {
  const headers = getCORSHeaders(req);
  return new NextResponse(null, {
    status: 204,
    headers,
  });
}

/**
 * Add CORS headers to an existing response
 */
export function addCORSHeaders<T>(
  res: NextResponse<T>,
  req: NextRequest
): NextResponse<T> {
  const corsHeaders = getCORSHeaders(req);
  Object.entries(corsHeaders).forEach(([key, value]) => {
    res.headers.set(key, value);
  });
  return res;
}
