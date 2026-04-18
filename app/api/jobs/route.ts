import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { mapJobType, mapLevel } from "@/lib/types";
import type { ApiJob } from "@/lib/types";
import { Prisma } from "@prisma/client";
import { getCORSHeaders, handleCorsPreflight } from "@/lib/cors";
import { SearchQuerySchema, formatValidationErrors, validateInput } from "@/lib/input-sanitizer";

export async function OPTIONS(req: NextRequest) {
  return handleCorsPreflight(req);
}

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;

  // Parse and validate query parameters
  const rawParams = {
    search: searchParams.get("search") || undefined,
    location: searchParams.get("location") || undefined,
    category: searchParams.getAll("category"),
    jobType: searchParams.getAll("jobType"),
    remote: searchParams.get("remote") === "true",
    salaryMin: searchParams.get("salaryMin") ? parseInt(searchParams.get("salaryMin")!) : undefined,
    salaryMax: searchParams.get("salaryMax") ? parseInt(searchParams.get("salaryMax")!) : undefined,
    sort: searchParams.get("sort") || "newest",
    page: parseInt(searchParams.get("page") || "1"),
    limit: parseInt(searchParams.get("limit") || "20"),
  };

  const validation = validateInput(SearchQuerySchema, rawParams);
  
  if (!validation.success) {
    const response = NextResponse.json(formatValidationErrors(validation), {
      status: 400,
    });
    const corsHeaders = getCORSHeaders(req);
    Object.entries(corsHeaders).forEach(([key, value]) => {
      response.headers.set(key, value as string);
    });
    return response;
  }

  const { search, location, category, jobType, remote, salaryMin, salaryMax, sort, page, limit } = validation.data;

  // Build where clause — all filters go through andFilters so they stack correctly
  const andFilters: Prisma.JobWhereInput[] = [
    { OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] },
  ];
  const where: Prisma.JobWhereInput = { isActive: true };

  if (category.length > 0) {
    andFilters.push({ category: { in: category } });
  }

  if (jobType.length > 0) {
    const typeMap: Record<string, string> = {
      "Full-time": "FULL_TIME",
      "Contract": "CONTRACT",
    };
    const dbTypes = jobType.map((t) => typeMap[t]).filter(Boolean);
    if (dbTypes.length > 0) {
      andFilters.push({
        type: { in: dbTypes as ("FULL_TIME" | "CONTRACT" | "BOTH")[] },
      });
    }
  }

  if (remote) {
    andFilters.push({
      OR: [
        { remote: true },
        { location: { contains: "remote", mode: "insensitive" } },
      ],
    });
  }

  if (location) {
    andFilters.push({ location: { contains: location, mode: "insensitive" } });
  }

  if (search) {
    andFilters.push({
      OR: [
        { title: { contains: search, mode: "insensitive" } },
        { company: { contains: search, mode: "insensitive" } },
        { description: { contains: search, mode: "insensitive" } },
      ],
    });
  }

  if (salaryMin != null) {
    andFilters.push({ salaryMax: { gte: salaryMin } });
  }
  if (salaryMax != null) {
    andFilters.push({ salaryMin: { lte: salaryMax } });
  }

  where.AND = andFilters;

  const orderBy: Prisma.JobOrderByWithRelationInput[] = [
    { featured: "desc" },
    sort === "newest" ? { postedAt: "desc" } : { postedAt: "desc" },
  ];

  const [jobs, total] = await Promise.all([
    prisma.job.findMany({
      where,
      orderBy,
      skip: (page - 1) * limit,
      take: limit,
      select: {
        id: true,
        title: true,
        company: true,
        companyLogo: true,
        location: true,
        remote: true,
        type: true,
        level: true,
        salary: true,
        salaryMin: true,
        salaryMax: true,
        category: true,
        tags: true,
        featured: true,
        postedAt: true,
        expiresAt: true,
        source: true,
        applyUrl: true,
      },
    }),
    prisma.job.count({ where }),
  ]);

  const result: ApiJob[] = jobs.map((job) => ({
    ...job,
    type: mapJobType(job.type),
    level: mapLevel(job.level),
    postedAt: job.postedAt.toISOString(),
    expiresAt: job.expiresAt?.toISOString() ?? null,
  }));

  const response = NextResponse.json({
    jobs: result,
    total,
    page,
    totalPages: Math.ceil(total / limit),
  });
  
  const corsHeaders = getCORSHeaders(req);
  Object.entries(corsHeaders).forEach(([key, value]) => {
    response.headers.set(key, value as string);
  });
  
  return response;
}
