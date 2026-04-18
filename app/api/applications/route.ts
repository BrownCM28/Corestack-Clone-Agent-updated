import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { getCORSHeaders, handleCorsPreflight } from "@/lib/cors";
import { ApplicationInputSchema, formatValidationErrors, validateInput } from "@/lib/input-sanitizer";
import type { NextRequest } from "next/server";

export async function OPTIONS(req: NextRequest) {
  return handleCorsPreflight(req);
}

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return new NextResponse(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: getCORSHeaders(req),
    });
  }

  const applications = await prisma.application.findMany({
    where: { userId: session.user.id },
    orderBy: { appliedAt: "desc" },
    include: {
      job: {
        select: {
          id: true,
          title: true,
          company: true,
          companyLogo: true,
          location: true,
          isActive: true,
        },
      },
    },
  });

  const response = new NextResponse(JSON.stringify(applications));
  const corsHeaders = getCORSHeaders(req);
  Object.entries(corsHeaders).forEach(([key, value]) => {
    response.headers.set(key, value as string);
  });
  return response;
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return new NextResponse(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: getCORSHeaders(req),
    });
  }

  const body = await req.json().catch(() => ({}));
  
  // Validate input using the sanitizer schema
  const validation = validateInput(ApplicationInputSchema, body);
  
  if (!validation.success) {
    return new NextResponse(
      JSON.stringify(formatValidationErrors(validation)),
      {
        status: 400,
        headers: getCORSHeaders(req),
      }
    );
  }

  const { jobId, coverLetter, resumeUrl } = validation.data;

  const jobExists = await prisma.job.findFirst({ where: { id: jobId, isActive: true } });
  if (!jobExists) {
    return new NextResponse(JSON.stringify({ error: "Job not found" }), {
      status: 404,
      headers: getCORSHeaders(req),
    });
  }

  const application = await prisma.application.upsert({
    where: { userId_jobId: { userId: session.user.id, jobId } },
    create: { 
      userId: session.user.id, 
      jobId,
      coverLetter,
      resumeUrl,
    },
    update: {
      coverLetter: coverLetter ?? undefined,
      resumeUrl: resumeUrl ?? undefined,
    },
  });

  const response = new NextResponse(JSON.stringify({ success: true, application }));
  const corsHeaders = getCORSHeaders(req);
  Object.entries(corsHeaders).forEach(([key, value]) => {
    response.headers.set(key, value as string);
  });
  return response;
}
