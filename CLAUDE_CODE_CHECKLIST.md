# Core Stack Production Readiness Checklist

Generated: April 17, 2026
Repository: https://github.com/BrownCM28/Core-Stack-V3.git
Website: https://core-stack-v3.vercel.app/

---

## Summary

Core Stack is a niche job board for infrastructure and datacenter jobs built with:
- **Framework**: Next.js 14 (App Router) + TypeScript
- **Database**: PostgreSQL + Prisma ORM
- **Auth**: Better Auth with GitHub/Google OAuth + email/password
- **Payments**: Stripe (test mode in code)
- **Email**: Resend
- **Hosting**: Vercel
- **Total LOC**: ~12,374 lines

---

## P0: CRITICAL - Must Fix Before Production

### Security

- [ ] **SEC-P0-001**: Implement Rate Limiting on all API routes
  ```bash
  # Install @upstash/ratelimit or similar
  npm install @upstash/ratelimit @upstash/redis
  ```
  Apply to: /api/jobs, /api/applications, /api/webhooks/*, /api/checkout, auth endpoints

- [ ] **SEC-P0-002**: Add CORS configuration to API routes
  - Currently no CORS headers on API responses
  - Configure allowed origins explicitly

- [ ] **SEC-P0-003**: Implement CSRF protection for state-changing operations
  - Better Auth may handle this; verify configuration

- [ ] **SEC-P0-004**: Add Content Security Policy (CSP) headers
  - Add to next.config.mjs or middleware.ts
  - Prevent XSS attacks

- [ ] **SEC-P0-005**: Sanitize all user inputs on API routes
  - Verify Zod schemas cover all inputs
  - Add additional sanitization for HTML/description fields

- [ ] **SEC-P0-006**: Implement file upload validation (if resume uploads added)
  - Max file size, allowed types, virus scanning

- [ ] **SEC-P0-007**: Add request size limits on all API routes
  - Prevent DoS via large payloads

- [ ] **SEC-P0-008**: Secure webhook endpoints with additional validation
  - Verify webhook signatures properly
  - Add IP allowlisting for webhook sources

### Database & Data

- [ ] **DB-P0-001**: Add database connection pooling configuration
  - Prisma connection limits not configured
  - Set max_connections appropriate for deployment

- [ ] **DB-P0-002**: Add database backup strategy
  - Automated daily backups
  - Point-in-time recovery capability

- [ ] **DB-P0-003**: Run missing migrations on production database
  ```bash
  npx prisma migrate deploy
  ```

- [ ] **DB-P0-004**: Add database indexes for common queries
  - Job queries: category, location, postedAt, isActive
  - Application queries: userId, jobId
  - User queries: email, role

### Infrastructure

- [ ] **INF-P0-001**: Switch Stripe from test to live mode
  ```env
  # Update .env.production
  STRIPE_SECRET_KEY=sk_live_...
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_live_...
  ```

- [ ] **INF-P0-002**: Configure production environment variables
  - BETTER_AUTH_SECRET: Use strong random string (32+ chars)
  - DATABASE_URL: Production PostgreSQL connection
  - All webhook secrets properly configured

- [ ] **INF-P0-003**: Set up production error tracking
  - Integrate Sentry or similar
  ```bash
  npm install @sentry/nextjs
  ```

- [ ] **INF-P0-004**: Configure production logging
  - Replace console.log with structured logging
  - Add log aggregation (Datadog, LogRocket, etc.)

---

## P1: IMPORTANT - Should Fix Before Launch

### API & Backend

- [ ] **API-P1-001**: Fix Profile Page Error (500 on /profile/[username])
  - Currently throws "server-side exception"
  - Check database queries and data fetching

- [ ] **API-P1-002**: Add pagination to all list endpoints
  - /api/admin/jobs - DONE (has pagination)
  - /api/admin/applications - Add pagination
  - /api/applications - Add pagination if needed

- [ ] **API-P1-003**: Add proper error handling middleware
  - Centralized error handling for API routes
  - Consistent error response format

- [ ] **API-P1-004**: Implement API versioning strategy
  - Consider /api/v1/... structure for future breaking changes

- [ ] **API-P1-005**: Add API documentation
  - OpenAPI/Swagger spec for all endpoints
  - Or at least README documentation

### Frontend

- [ ] **FE-P1-001**: Add loading states for all async operations
  - Job filtering, search, pagination
  - Form submissions

- [ ] **FE-P1-002**: Implement proper error boundaries
  - React error boundaries for component crashes
  - 404 page for missing jobs/profiles

- [ ] **FE-P1-003**: Add SEO meta tags for all pages
  - Job detail pages: dynamic title/description
  - Profile pages: dynamic meta tags

- [ ] **FE-P1-004**: Implement proper 404 handling
  - Missing jobs redirect to 404
  - Missing profiles show appropriate message

- [ ] **FE-P1-005**: Add sitemap.xml and robots.txt
  - Generate sitemap for all public job listings

- [ ] **FE-P1-006**: Optimize images and add Next.js Image component usage
  - Company logos if user-uploaded

### Testing

- [ ] **TEST-P1-001**: Add unit tests for utility functions
  ```bash
  npm install vitest @testing-library/react
  ```
  - Test ingest mapping functions
  - Test alert matching logic
  - Test role hierarchy

- [ ] **TEST-P1-002**: Add integration tests for API routes
  - Test with test database
  - Mock external APIs (GitHub, Stripe, Resend)

- [ ] **TEST-P1-003**: Add E2E tests for critical flows
  ```bash
  npm install playwright
  ```
  - Job search and filtering
  - Application submission
  - User registration/login
  - Job posting (employer flow)

### Performance

- [ ] **PERF-P1-001**: Add database query optimization
  - Use Prisma's select/include efficiently
  - Add connection pooling

- [ ] **PERF-P1-002**: Implement caching strategy
  - Redis for job listings (update on new ingest)
  - Next.js ISR for public pages

- [ ] **PERF-P1-003**: Add bundle analysis
  ```bash
  npm install @next/bundle-analyzer
  ```
  - Identify large dependencies
  - Code split where possible

- [ ] **PERF-P1-004**: Optimize images
  - Use Next.js Image component consistently
  - Configure remotePatterns for company logos

### Code Quality

- [ ] **QUAL-P1-001**: Remove mock data from production
  - lib/mock-profile.ts - Used for demo candidates
  - lib/mock-dashboard.ts - Used for demo dashboard
  - Conditionally use only in development

- [ ] **QUAL-P1-002**: Add stricter TypeScript configuration
  ```json
  // tsconfig.json updates
  {
    "strictNullChecks": true,
    "noImplicitAny": true,
    "strictFunctionTypes": true
  }
  ```

- [ ] **QUAL-P1-003**: Add ESLint rules for production
  - no-console warnings (use logger instead)
  - @typescript-eslint/strict-boolean-expressions

- [ ] **QUAL-P1-004**: Add Prettier configuration
  ```json
  // .prettierrc
  {
    "semi": true,
    "singleQuote": false,
    "tabWidth": 2,
    "trailingComma": "es5"
  }
  ```

---

## P2: ENHANCEMENT - Post-Launch Improvements

### Features

- [ ] **FEAT-P2-001**: Add email verification flow
  - Currently emailVerified field exists but no flow

- [ ] **FEAT-P2-002**: Implement password reset functionality
  - Forgot password form exists but verify flow works

- [ ] **FEAT-P2-003**: Add job application email notifications
  - Notify employers of new applications
  - Notify candidates of status changes

- [ ] **FEAT-P2-004**: Add job expiration notifications
  - Email employers before job expires
  - Option to renew listing

- [ ] **FEAT-P2-005**: Implement company profiles
  - Company pages with all their listings
  - Company verification badges

- [ ] **FEAT-P2-006**: Add resume/CV upload for candidates
  - S3/R2 storage integration
  - PDF parsing for skills extraction

- [ ] **FEAT-P2-007**: Add salary insights/analytics
  - Aggregate salary data by role/location
  - Visual charts (recharts already installed)

- [ ] **FEAT-P2-008**: Add job embedding/sharing
  - OG image generation for job listings
  - Twitter/LinkedIn cards

### Admin & Operations

- [ ] **OPS-P2-001**: Add admin dashboard analytics
  - Daily active users
  - Job posting trends
  - Application conversion rates

- [ ] **OPS-P2-002**: Add moderation tools
  - Flag inappropriate job listings
  - User report functionality

- [ ] **OPS-P2-003**: Add content management for static pages
  - CMS for Terms, Privacy Policy, About

- [ ] **OPS-P2-004**: Add automated job quality scoring
  - Flag jobs with missing descriptions
  - Detect duplicate postings

### Monitoring

- [ ] **MON-P2-001**: Add uptime monitoring
  - Pingdom/UptimeRobot for critical paths

- [ ] **MON-P2-002**: Add performance monitoring
  - Web Vitals tracking
  - Core Web Vitals dashboard

- [ ] **MON-P2-003**: Add business metrics dashboard
  - Daily signups, job posts, applications

### Mobile & Accessibility

- [ ] **A11Y-P2-001**: Run accessibility audit
  ```bash
  npm install @axe-core/cli
  axe-core https://core-stack-v3.vercel.app
  ```

- [ ] **A11Y-P2-002**: Add ARIA labels to all interactive elements
  - Filter checkboxes
  - Form inputs
  - Modal dialogs

- [ ] **MOB-P2-001**: Mobile responsiveness verification
  - Test all pages on mobile devices
  - Touch target sizing verification

### Documentation

- [ ] **DOC-P2-001**: Add API documentation
  - README for webhook integration
  - API endpoint documentation

- [ ] **DOC-P2-002**: Add deployment documentation
  - Vercel deployment steps
  - Database migration procedures

- [ ] **DOC-P2-003**: Add user guides
  - Employer guide to posting jobs
  - Candidate guide to profile optimization

---

## Code Review Findings

### Positive Findings

1. **Good Tech Stack Choices**: Next.js 14 + TypeScript + Prisma is solid
2. **Authentication**: Better Auth provides good security foundation
3. **Input Validation**: Zod schemas for webhook ingestion
4. **Webhook Architecture**: Clean separation with ingest-handler.ts
5. **Database Schema**: Well-structured with proper relations
6. **Type Safety**: Good TypeScript coverage throughout

### Issues Found

1. **No Rate Limiting**: API endpoints vulnerable to abuse
2. **No CORS**: API routes lack CORS headers
3. **Console Logging**: Uses console.log instead of structured logging
4. **Mock Data in Production**: Demo data files not environment-gated
5. **Profile Page Broken**: Server error on profile view
6. **No Error Tracking**: Missing Sentry/Datadog integration
7. **Test Mode Stripe**: Still using test keys
8. **No CSP Headers**: Security headers not configured
9. **Limited Error Handling**: Some routes lack try-catch blocks

### Dependencies Status

| Package | Version | Status |
|---------|---------|--------|
| next | 14.2.35 | Current |
| react | 18 | Current |
| prisma | 7.5.0 | Current |
| better-auth | 1.5.5 | Current |
| stripe | 22.0.0 | Current |
| resend | 6.10.0 | Current |
| tailwindcss | 3.4.1 | Current |

All dependencies are reasonably up-to-date.

---

## Environment Variables Checklist

Create `.env.production` with:

```bash
# Database
DATABASE_URL=postgresql://...

# Auth
BETTER_AUTH_SECRET=<32+ char random string>
BETTER_AUTH_URL=https://corestack.io

# OAuth (GitHub)
GITHUB_CLIENT_ID=...
GITHUB_CLIENT_SECRET=...

# OAuth (Google)
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...

# Stripe (LIVE MODE)
STRIPE_SECRET_KEY=sk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_live_...

# Webhook Secrets (generate new for production)
MAKE_WEBHOOK_SECRET=<random-32-char>
THEIRSTACK_WEBHOOK_SECRET=<random-32-char>

# Theirstack API
THEIRSTACK_API_KEY=...

# RapidAPI (LinkedIn Jobs)
RAPIDAPI_KEY=...

# Email
RESEND_API_KEY=re_...
RESEND_FROM_EMAIL=noreply@corestack.io

# Error Tracking (new)
SENTRY_DSN=...

# Redis (for caching/ratelimit - new)
UPSTASH_REDIS_REST_URL=...
UPSTASH_REDIS_REST_TOKEN=...
```

---

## Pre-Launch Testing Checklist

- [ ] Job search with all filter combinations
- [ ] Job detail page renders correctly
- [ ] Application flow (authenticated)
- [ ] User registration (email + OAuth)
- [ ] User login/logout
- [ ] Password reset flow
- [ ] Employer job posting with Stripe payment
- [ ] Webhook ingestion (Make.com + TheirStack)
- [ ] Email notifications sent
- [ ] Admin dashboard access (ADMIN role)
- [ ] Mobile responsive check (iOS + Android)
- [ ] Accessibility check (keyboard navigation)
- [ ] Performance check (Lighthouse 90+)
- [ ] Security headers check (securityheaders.com)

---

## Post-Launch Monitoring

Set up alerts for:

- [ ] Database connection errors
- [ ] Failed webhook deliveries
- [ ] Stripe payment failures
- [ ] 500 error spikes
- [ ] Job ingestion failures
- [ ] Email delivery failures
- [ ] Slow API response times (>2s)
- [ ] Unusual traffic patterns

---

## Migration Guide: Development → Production

1. **Database**: Run migrations on production database
   ```bash
   npx prisma migrate deploy
   ```

2. **Seed**: Optionally seed with initial data
   ```bash
   npm run seed
   ```

3. **Stripe**: Switch to live keys, configure webhooks

4. **OAuth**: Update GitHub/Google redirect URLs to production domain

5. **Webhooks**: Configure Make.com and TheirStack with production secrets

6. **DNS**: Configure custom domain on Vercel

7. **Email**: Verify domain with Resend for deliverability

8. **Monitoring**: Deploy Sentry and configure alerts

---

## Files to Review/Modify

Priority files needing attention:

1. `app/api/**/route.ts` - Add rate limiting, error handling
2. `middleware.ts` - Add CSP headers, security headers
3. `next.config.mjs` - Add security headers, image domains
4. `lib/ingest-handler.ts` - Add request validation, rate limiting
5. `app/profile/[username]/page.tsx` - Fix server error
6. `lib/prisma.ts` - Add connection pooling config
7. `.env.production` - Create with all required vars
8. `package.json` - Add Sentry, rate limiting packages

---

*Generated by Claude Code Audit Agent*
*Repository: Core-Stack-V3*
*Version: 0.1.0 → Production Target*