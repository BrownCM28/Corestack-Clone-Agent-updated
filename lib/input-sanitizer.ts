import { z } from "zod";
import { JobType, ExperienceLevel, ApplicationStatus } from "@prisma/client";

// ─── String Sanitization Utilities ────────────────────────────────────────────

const DANGEROUS_CHARS_REGEX = /[<>\{\}\[\]\|\^`\\]/g;
const CONTROL_CHARS_REGEX = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g;
const MULTIPLE_SPACES_REGEX = /\s{2,}/g;

/**
 * Sanitize a string input:
 * - Trim whitespace
 * - Remove control characters
 * - Remove dangerous characters that could be used for injection
 * - Limit length
 * - Normalize multiple spaces to single space
 */
export function sanitizeString(
  input: string,
  options: { maxLength?: number; allowHtml?: boolean } = {}
): string {
  const { maxLength = 5000, allowHtml = false } = options;

  if (typeof input !== "string") {
    return "";
  }

  let sanitized = input;

  // Remove control characters
  sanitized = sanitized.replace(CONTROL_CHARS_REGEX, "");

  // Remove dangerous characters (unless HTML is explicitly allowed)
  if (!allowHtml) {
    sanitized = sanitized.replace(DANGEROUS_CHARS_REGEX, "");
  }

  // Trim and normalize whitespace
  sanitized = sanitized
    .replace(MULTIPLE_SPACES_REGEX, " ")
    .trim();

  // Limit length
  if (sanitized.length > maxLength) {
    sanitized = sanitized.slice(0, maxLength);
  }

  return sanitized;
}

/**
 * Sanitize HTML content - removes script tags and dangerous attributes
 * while preserving safe HTML tags.
 */
export function sanitizeHtml(input: string): string {
  if (typeof input !== "string") {
    return "";
  }

  // Remove script tags and their content
  let sanitized = input.replace(
    /<script[^>]*>[\s\S]*?<\/script>/gi,
    ""
  );

  // Remove event handlers (onload, onclick, etc)
  sanitized = sanitized.replace(
    /\s(on\w+)\s*=\s*["'][^"']*["']/gi,
    ""
  );

  // Remove javascript: and data: protocols
  sanitized = sanitized.replace(
    /(href|src)\s*=\s*["']\s*(javascript|data):[^"']*["']/gi,
    '$1="#"'
  );

  // Remove control characters
  sanitized = sanitized.replace(CONTROL_CHARS_REGEX, "");

  return sanitized.trim();
}

/**
 * Sanitize an array of strings
 */
export function sanitizeStringArray(
  inputs: unknown[],
  options: { maxLength?: number; maxItems?: number } = {}
): string[] {
  const { maxLength = 500, maxItems = 50 } = options;

  if (!Array.isArray(inputs)) {
    return [];
  }

  return inputs
    .slice(0, maxItems)
    .map((item) => sanitizeString(String(item), { maxLength }))
    .filter((item) => item.length > 0);
}

/**
 * Sanitize a URL string
 */
export function sanitizeUrl(input: string): string {
  if (typeof input !== "string") {
    return "";
  }

  const trimmed = input.trim();

  // Check for dangerous protocols
  const dangerousProtocols = [
    "javascript:",
    "data:",
    "vbscript:",
    "file:",
    "about:",
  ];

  const lower = trimmed.toLowerCase();
  if (dangerousProtocols.some((proto) => lower.startsWith(proto))) {
    return "";
  }

  return trimmed.slice(0, 2048); // URL length limit
}

// ─── Zod Custom Refinements ─────────────────────────────────────────────────────

const refinedString = (maxLength: number) =>
  z
    .string()
    .transform((val) => sanitizeString(val, { maxLength }))
    .refine((val) => val.length > 0, { message: "Required field cannot be empty" });

const optionalString = (maxLength: number) =>
  z
    .string()
    .optional()
    .nullable()
    .transform((val) =>
      val ? sanitizeString(val, { maxLength }) : null
    );

const urlString = z
  .string()
  .url()
  .optional()
  .nullable()
  .transform((val) => (val ? sanitizeUrl(val) : null));

// ─── Job Input Schema ───────────────────────────────────────────────────────────

export const JobInputSchema = z.object({
  title: refinedString(200),
  company: refinedString(200),
  location: refinedString(200),
  description: z
    .string()
    .transform((val) => sanitizeHtml(val))
    .refine((val) => val.length > 10, {
      message: "Description must be at least 10 characters",
    }),
  applyUrl: urlString,
  jobType: optionalString(50),
  level: optionalString(50),
  category: optionalString(100),
  salaryMin: z
    .number()
    .int()
    .positive()
    .optional()
    .nullable(),
  salaryMax: z
    .number()
    .int()
    .positive()
    .optional()
    .nullable(),
  salary: optionalString(100),
  remote: z.boolean().optional().nullable(),
  tags: z
    .array(z.string())
    .optional()
    .nullable()
    .transform((val) => (val ? sanitizeStringArray(val, { maxItems: 20 }) : [])),
  responsibilities: z
    .array(z.string())
    .optional()
    .nullable()
    .transform((val) => (val ? sanitizeStringArray(val, { maxItems: 30 }) : [])),
  requirements: z
    .array(z.string())
    .optional()
    .nullable()
    .transform((val) => (val ? sanitizeStringArray(val, { maxItems: 30 }) : [])),
  postedAt: z
    .string()
    .optional()
    .nullable()
    .refine((val) => !val || !isNaN(Date.parse(val)), {
      message: "Invalid date format",
    }),
  source: z
    .string()
    .max(100)
    .optional()
    .transform((val) => sanitizeString(val ?? "direct", { maxLength: 100 })),
});

export type JobInput = z.infer<typeof JobInputSchema>;

// ─── Application Input Schema ───────────────────────────────────────────────────

export const ApplicationInputSchema = z.object({
  jobId: refinedString(100).refine((val) => val.length > 0, {
    message: "Job ID is required",
  }),
  coverLetter: z
    .string()
    .optional()
    .nullable()
    .transform((val) => (val ? sanitizeHtml(val) : null))
    .refine((val) => !val || val.length <= 10000, {
      message: "Cover letter must be at most 10000 characters",
    }),
  resumeUrl: urlString.refine((val) => {
    if (!val) return true;
    // Allow common document hosting domains
    const allowedDomains = [
      "docs.google.com",
      "drive.google.com",
      "dropbox.com",
      "s3.",
      "amazonaws.com",
      "cdn.",
      "storage.",
    ];
    return allowedDomains.some((domain) =>
      val.toLowerCase().includes(domain)
    ) || val.match(/\.(pdf|doc|docx)$/i);
  }, {
    message: "Resume URL must point to a valid document (PDF, DOC, DOCX)",
  }),
  status: z
    .nativeEnum(ApplicationStatus)
    .optional()
    .default(ApplicationStatus.SUBMITTED),
});

export type ApplicationInput = z.infer<typeof ApplicationInputSchema>;

// ─── User Profile Input Schema ────────────────────────────────────────────────────

export const UserProfileInputSchema = z.object({
  displayName: optionalString(100),
  title: optionalString(200),
  bio: z
    .string()
    .optional()
    .nullable()
    .transform((val) =>
      val ? sanitizeString(val, { maxLength: 2000 }) : null
    ),
  location: optionalString(200),
  companyName: optionalString(200),
  companyWebsite: urlString,
  companySize: optionalString(50),
  openToWork: z.boolean().optional().default(false),
  openToTypes: z
    .array(z.nativeEnum(JobType))
    .optional()
    .default([]),
  skills: z
    .array(z.string())
    .optional()
    .transform((val) => sanitizeStringArray(val ?? [], { maxItems: 50 })),
  yearsExperience: z
    .number()
    .int()
    .min(0)
    .max(60)
    .optional()
    .nullable(),
});

export type UserProfileInput = z.infer<typeof UserProfileInputSchema>;

// ─── Webhook Payload Schema ───────────────────────────────────────────────────────

export const WebhookPayloadSchema = z.object({
  event: refinedString(100),
  timestamp: z
    .string()
    .optional()
    .refine((val) => !val || !isNaN(Date.parse(val)), {
      message: "Invalid timestamp format",
    }),
  secret: z
    .string()
    .max(500)
    .optional()
    .transform((val) => (val ? sanitizeString(val, { maxLength: 500 }) : undefined)),
  payload: z.record(z.unknown()).optional(),
  data: z.unknown().optional(),
});

export type WebhookPayload = z.infer<typeof WebhookPayloadSchema>;

// ─── Search/Query Input Schema ────────────────────────────────────────────────────

export const SearchQuerySchema = z.object({
  search: optionalString(200),
  location: optionalString(200),
  category: z
    .array(z.string())
    .optional()
    .transform((val) => sanitizeStringArray(val ?? [], { maxItems: 10 })),
  jobType: z
    .array(z.string())
    .optional()
    .transform((val) => sanitizeStringArray(val ?? [], { maxItems: 5 })),
  remote: z.boolean().optional().default(false),
  salaryMin: z
    .number()
    .int()
    .positive()
    .optional()
    .nullable(),
  salaryMax: z
    .number()
    .int()
    .positive()
    .optional()
    .nullable(),
  page: z
    .number()
    .int()
    .positive()
    .default(1),
  limit: z
    .number()
    .int()
    .positive()
    .max(100)
    .default(20),
  sort: z
    .enum(["newest", "relevant", "salary"])
    .optional()
    .default("newest"),
});

export type SearchQueryInput = z.infer<typeof SearchQuerySchema>;

// ─── Validation Helper Functions ──────────────────────────────────────────────────

export interface ValidationResult<T> {
  success: true;
  data: T;
}

export interface ValidationError {
  success: false;
  errors: string[];
  fieldErrors: Record<string, string[]>;
}

export type ValidationResponse<T> = ValidationResult<T> | ValidationError;

/**
 * Validate data against a Zod schema and return a structured result
 */
export function validateInput<T>(
  schema: z.ZodSchema<T>,
  data: unknown
): ValidationResponse<T> {
  const result = schema.safeParse(data);

  if (result.success) {
    return { success: true, data: result.data };
  }

  const errors: string[] = [];
  const fieldErrors: Record<string, string[]> = {};

  result.error.issues.forEach((issue) => {
    const path = issue.path.join(".");
    const message = issue.message;

    errors.push(`${path}: ${message}`);

    if (!fieldErrors[path]) {
      fieldErrors[path] = [];
    }
    fieldErrors[path].push(message);
  });

  return { success: false, errors, fieldErrors };
}

/**
 * Throw a structured error if validation fails
 */
export function validateInputOrThrow<T>(
  schema: z.ZodSchema<T>,
  data: unknown,
  context?: string
): T {
  const result = validateInput(schema, data);

  if (!result.success) {
    const error = new Error(
      `Validation failed${context ? ` for ${context}` : ""}: ${result.errors.join(", ")}`
    );
    (error as Error & { validationErrors: typeof result }).validationErrors = result;
    throw error;
  }

  return result.data;
}

/**
 * Format validation errors for API response
 */
export function formatValidationErrors(
  result: ValidationError
): { error: string; details: Record<string, string[]> } {
  return {
    error: result.errors.join("; "),
    details: result.fieldErrors,
  };
}
