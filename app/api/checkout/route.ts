import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getStripe } from "@/lib/stripe";
import { getSession } from "@/lib/session";
import { IncomingJobSchema, mapIncomingJob } from "@/lib/ingest";
import { getCORSHeaders, handleCorsPreflight } from "@/lib/cors";
import type { NextRequest } from "next/server";

const TIERS = {
  standard: { amount: 9900, label: "CoreStack Standard Listing – 30 days" },
  featured: { amount: 24900, label: "CoreStack Featured Listing – 30 days" },
} as const;

const BodySchema = z.object({
  jobData: IncomingJobSchema,
  tier: z.enum(["standard", "featured"]),
});

export async function OPTIONS(req: NextRequest) {
  return handleCorsPreflight(req);
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const session = await getSession();
  if (!session) {
    return new NextResponse(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: getCORSHeaders(req),
    });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return new NextResponse(JSON.stringify({ error: "Invalid JSON body" }), {
      status: 400,
      headers: getCORSHeaders(req),
    });
  }

  const parsed = BodySchema.safeParse(body);
  if (!parsed.success) {
    const msg = parsed.error.issues.map((e) => `${e.path.join(".")}: ${e.message}`).join("; ");
    return new NextResponse(JSON.stringify({ error: `Validation failed — ${msg}` }), {
      status: 422,
      headers: getCORSHeaders(req),
    });
  }

  const { jobData, tier } = parsed.data;

  // Save job as inactive pending payment
  const jobInput = mapIncomingJob({ ...jobData, source: "direct" });
  const job = await prisma.job.create({
    data: {
      ...jobInput,
      isActive: false,
      paymentStatus: "pending",
      employerId: session.user.id,
    },
  });

  const { amount, label } = TIERS[tier];
  const baseUrl = process.env.BETTER_AUTH_URL ?? "http://localhost:3000";
  const stripe = getStripe();

  const checkoutSession = await stripe.checkout.sessions.create({
    mode: "payment",
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "usd",
          unit_amount: amount,
          product_data: { name: label },
        },
      },
    ],
    success_url: `${baseUrl}/employers/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${baseUrl}/employers/post`,
    metadata: {
      jobId: job.id,
      userId: session.user.id,
      tier,
    },
  });

  const response = new NextResponse(JSON.stringify({ checkoutUrl: checkoutSession.url }));
  const corsHeaders = getCORSHeaders(req);
  Object.entries(corsHeaders).forEach(([key, value]) => {
    response.headers.set(key, value as string);
  });
  return response;
}
