# EcoClean — Project Context

## Overview
**EcoClean** is a production-ready Next.js 14.2+ application (App Router) built with TypeScript, Tailwind CSS, Prisma ORM, PostgreSQL, and NextAuth.js v5 (Auth.js beta). It is an environmental cleanup coordination platform.

## Latest Updates (Apr 2026)

### AI Poster Generator + Content Sharing
- `POST /api/content/generate-poster` now proactively checks available Imagen models via `v1beta/models:list` and then attempts image generation with currently available Imagen models (prioritizing `imagen-3.0-generate-002`).
- If AI image generation is unavailable/fails, server returns an HTML/CSS poster fallback payload; client renders and downloads it as PNG via `html2canvas`.
- Poster errors are logged server-side and surfaced client-side using `react-hot-toast`.
- Organizer content output actions now include:
  - `Share on WhatsApp` (`https://wa.me/?text=...`)
  - `Share via Email` (`mailto:?subject=...&body=...`)
- Theme palettes remain explicit named swatches (Eco Green, Ocean Blue, Sunset Orange, Dark Earth, Blossom Pink, Clean Minimal) and palette hex values are passed to generation.

### Event Auto-Start
- Added `POST /api/events/[id]/start`:
  - validates `auth()` session
  - allows organizer owner or admin
  - only transitions `UPCOMING -> ONGOING` when `event.date <= now`
  - returns updated event object.
- Organizer Manage Events page now mounts `AutoStartEvents` client logic:
  - immediately starts overdue UPCOMING events
  - schedules exact `setTimeout` auto-start for UPCOMING events within the next hour
  - clears timers on unmount
  - refreshes page data via `router.refresh()` and uses toast feedback.

### Reports: Before/After Comparison + PDF Evidence
- Organizer reports now resolve approved `EventGallery` images (`BEFORE`/`AFTER`) per event and pass them to report cards.
- Reports UI displays a side-by-side visual panel:
  - left `📷 Before`
  - right `📸 After`
  - placeholder state: `No image uploaded`.
- Report PDF export now includes `Before / After Evidence`:
  - converts image URLs to data URLs on the client
  - embeds both images using `jsPDF.addImage()`
  - adds labels `Before Cleanup` and `After Cleanup`
  - keeps image sizing within page bounds.

### Support Chat Accuracy + Interactivity
- `/api/chat` system prompt was upgraded to a structured EcoClean Support prompt with explicit scope, tone, and anti-hallucination constraints.
- Added a hard-coded FAQ context block covering:
  - points, joining/creating events, waste reporting, certificates, reliability score, leaderboard, organizer verification, suspicious reports, certificate points.
- `ChatBot` and `SupportChat` now include quick-reply chips for:
  - `How do I earn points?`
  - `Join an event`
  - `Report waste`
  - `Get a certificate`
- Quick-reply chips disappear after the first user message.
- Assistant responses now support basic markdown rendering (bold + bullet lists).
- Typing indicator now shows animated ellipsis (`Typing...`).

### Waste Report Flow (Volunteer) + Review Queue (Organizer)
- Volunteer waste report UI (`/dashboard/waste-report`) now enforces a full before/after evidence flow:
  - Required `📷 Before Image` upload
  - Required `📸 After Image` upload
  - Side-by-side previews
  - Submit disabled until both images and required fields are present.
- Before image upload now triggers `/api/waste/detect` and displays detection summary:
  - detected waste types
  - confidence per type
  - estimated weight
  - processing time / object count.
- Added `POST /api/waste/compare-cleanup` to compare before/after images and return final cleaned-area percentage (`0-100`) with fallback logic when AI response is unavailable.
- `submitWasteReport` (`src/app/actions/waste.ts`) now stores before/after gallery evidence and carries cleanup percentage into report impact score when available.
- Organizer reports page is now a review/approval hub for real volunteer submissions (`WasteReport`), with filters and evidence visibility:
  - search, event, waste-type, date-range, status filters
  - before/after evidence per submission
  - approve / reject actions.
- `POST /api/reports/[id]/review` now:
  - validates organizer/admin authorization
  - approves linked before/after gallery entries on approve
  - updates points, reliability score, trust score
  - updates leaderboard + badges
  - revalidates organizer and impact pages.

### Impact Stats Upgrade (Volunteer + Organizer)
- Impact dashboards now refresh consistently after event completion and review actions via route revalidation + dynamic rendering.
- Added analytics-focused stats mode on existing stats API:
  - `GET /api/stats?dashboard=1`
  - role-scoped automatically by session:
    - Volunteer: own contributions
    - Organizer/Admin: events they organize (admin sees full scope).
- New dashboard payload now includes:
  - `totalWasteKg`, `totalImpactScore`, `totalEvents`
  - `categoryBreakdown` (`name`, `count`, `percentage`)
  - `wasteOverTime`
  - `impactGrowth` (cumulative impact score)
  - `eventBreakdown` (per-event totals + stacked category counts).
- `/dashboard/impact-stats` was upgraded to a visual analytics layout:
  - time filters (`This Week`, `This Month`, `This Year`, `All Time`)
  - trend line chart (waste over time)
  - donut chart + category table
  - stacked bar chart (event/category view)
  - area chart (impact growth)
  - clickable event cards for chart focus
  - skeleton loading + 20s polling for near-real-time updates.
- Organizer impact hub now includes the same analytics dashboard component, plus organizer-specific rewards/badges sections.
- Waste category color mapping is standardized:
  - Plastic Bottles `#ef4444`
  - Plastic Bags `#3b82f6`
  - Food Wrappers `#eab308`
  - Metal Cans `#8b5cf6`
  - Glass Bottles `#22c55e`
  - Foam `#f97316`
  - Paper `#ec4899`.

## File Structure
```text
final_year_project/
├── prisma/
│   └── schema.prisma             # 12 models + 3 enums (+PointsLog)
├── src/
│   ├── app/
│   │   ├── (auth)/
│   │   │   ├── login/page.tsx
│   │   │   └── register/page.tsx
│   │   ├── actions/
│   │   │   ├── auth.ts           # register, loginWithCredentials
│   │   │   ├── profile.ts       # updateProfile
│   │   │   ├── events.ts        # joinEvent, createEvent
│   │   │   ├── waste.ts         # submitWasteReport
│   │   │   ├── training.ts      # completeTraining (20 pts bonus)
│   │   │   ├── training.ts      # completeTraining (20 pts bonus)
│   │   │   ├── gallery.ts       # uploadGalleryImage
│   │   │   └── certificates.ts  # getUserCertificates, generateCertificate
│   │   ├── api/
│   │   │   ├── auth/[...nextauth]/route.ts
│   │   │   ├── events/route.ts          # GET (search/filter/sort/distance) + POST
│   │   │   ├── events/[id]/join/route.ts
│   │   │   ├── events/[id]/complete/route.ts  # ORGANIZER: mark completed + auto-certs
│   │   │   ├── events/[id]/certificate/route.ts # Save cert on download
│   │   │   ├── content/generate/route.ts # AI content generation (GPT-4o-mini)
│   │   │   ├── geocode/route.ts          # Google Maps Geocoding proxy
│   │   │   ├── organizers/[id]/route.ts # GET organizer trust profile + stats
│   │   │   ├── admin/organizers/route.ts # GET list organizers (ADMIN)
│   │   │   ├── admin/verify-organizer/route.ts # POST toggle isVerified (ADMIN)
│   │   │   ├── waste/detect/route.ts    # AI detection + weight prediction (Gemini-2.5-Flash REST API)
│   │   │   ├── waste/validate/route.ts  # Fraud prevention
│   │   │   ├── leaderboard/update/route.ts # Rank recalculation
│   │   │   └── chat/route.ts            # Streaming AI chatbot (GPT-4o-mini)
│   │   ├── dashboard/
│   │   │   ├── layout.tsx
│   │   │   ├── page.tsx         # Overview + badges + points log
│   │   │   ├── page.tsx         # Overview + badges + points log
│   │   │   ├── page.tsx         # Overview + badges + points log
│   │   │   ├── events/
│   │   │   │   └── page.tsx         # My joined events (volunteer)
│   │   │   ├── organizer/
│   │   │   │   ├── page.tsx         # Manage my events (organizer)
│   │   │   │   └── content/
│   │   │   │       ├── page.tsx         # AI Content Generator (ORGANIZER)
│   │   │   │       └── ContentClient.tsx # Form + output + localStorage history
│   │   │   ├── waste-report/
│   │   │   │   └── page.tsx         # Upload waste photo form
│   │   │   ├── support/
│   │   │   │   └── page.tsx         # Support Chat full page (SupportChat)
│   │   │   ├── certificates/
│   │   │   │   ├── page.tsx         # Certificate listing (server)
│   │   │   │   └── CertificateClient.tsx # PDF generation (jsPDF)
│   │   │   └── profile/
│   │   │       ├── page.tsx     # Profile + emoji badge cards
│   │   │       └── ProfileForm.tsx
│   │   ├── events/
│   │   │   ├── page.tsx         # Server shell for events listing
│   │   │   ├── EventsClient.tsx # Client: debounced search, filters, sort, distance
│   │   │   ├── create/page.tsx  # Create event (ORGANIZER) + AI description gen
│   │   │   └── [id]/
│   │   │       ├── page.tsx     # Detail (map, gallery, ratings)
│   │   │       ├── JoinButton.tsx
│   │   │       ├── EventLocationMap.tsx # Event + volunteer map markers and route line
│   │   │       ├── DirectionsButton.tsx # GPS-based Google Maps directions CTA
│   │   │       └── gallery/
│   │   │           ├── page.tsx       # Event photo gallery (server)
│   │   │           └── GalleryClient.tsx # Grid + filters + lightbox
│   │   ├── organizers/
│   │   │   └── [id]/page.tsx    # Organizer Trust Profile page
│   │   ├── admin/
│   │   │   └── page.tsx         # Admin: verify/unverify organizers
│   │   ├── leaderboard/
│   │   │   ├── layout.tsx           # SEO metadata
│   │   │   ├── loading.tsx          # Skeleton screen
│   │   │   └── page.tsx             # Podium + ranked table + period filters
│   │   ├── stats/
│   │   │   ├── layout.tsx           # SEO metadata
│   │   │   ├── loading.tsx          # Skeleton screen
│   │   │   ├── page.tsx             # Public impact page (charts + tables)
│   │   │   └── StatsClientSection.tsx  # Client counters + Recharts
│   │   ├── training/
│   │   │   ├── layout.tsx           # SEO metadata
│   │   │   ├── loading.tsx          # Skeleton screen
│   │   │   ├── page.tsx             # Training hub (server component)
│   │   │   └── TrainingTabs.tsx     # 4-tab client UI + completion CTA
│   │   ├── loading.tsx              # Root loading skeleton
│   │   ├── error.tsx                # Root error boundary
│   │   ├── not-found.tsx            # Custom 404 page
│   │   ├── globals.css
│   │   ├── layout.tsx               # SessionProvider + Toaster + ChatBot
│   │   └── page.tsx                 # Landing page + mini stats widget
│   ├── components/
│   │   ├── ui/
│   │   │   ├── Button.tsx       # 5 variants + sizes + loading
│   │   │   ├── Card.tsx         # Configurable padding + hover
│   │   │   ├── Badge.tsx        # 6 color variants + dot
│   │   │   ├── Modal.tsx        # Backdrop blur + Escape + scroll lock
│   │   │   ├── Spinner.tsx      # Animated SVG spinner
│   │   │   ├── Avatar.tsx       # Image or gradient initials
│   │   │   ├── Input.tsx        # Label + icon + error state
│   │   │   └── Select.tsx       # Label + options + error state
│   │   ├── chat/
│   │   │   ├── ChatBot.tsx       # Floating chat widget (client)
│   │   │   ├── ChatBotWrapper.tsx # Session-aware loader
│   │   │   └── SupportChat.tsx   # Inline support chat (client)
│   │   ├── stats/
│   │   │   ├── CountUp.tsx        # Animated counter (IntersectionObserver)
│   │   │   ├── WasteBreakdownChart.tsx # Donut pie chart (Recharts)
│   │   │   └── MonthlyWasteChart.tsx   # Bar chart (Recharts)
│   │   ├── layout/
│   │   │   ├── Navbar.tsx
│   │   │   ├── Footer.tsx
│   │   │   └── Sidebar.tsx       # Grouped nav sections, role-filtered (Events, Activity, Organizer, Help)
│   │   └── maps/
│   │       └── EventMap.tsx
│   ├── lib/
│   │   ├── auth.ts
│   │   ├── prisma.ts
│   │   ├── gamification.ts      # Points, badges, leaderboard logic
│   │   └── imageHash.ts         # SHA-256 image hashing
├── middleware.ts
├── types/next-auth.d.ts
├── public/manifest.json          # PWA manifest
├── .env.local
├── .dockerignore
├── Dockerfile                    # Multi-stage (node:20-alpine)
├── docker-compose.yml            # Postgres + Next.js app
├── next.config.mjs               # output: standalone
├── README.md
├── package.json
├── postcss.config.js
├── tailwind.config.ts
└── tsconfig.json
```

## Tech Stack
| Layer          | Technology                          |
|----------------|-------------------------------------|
| Framework      | Next.js 14.2 (App Router)           |
| Language       | TypeScript                          |
| Database       | PostgreSQL 16 (Docker)              |
| ORM            | Prisma                              |
| Auth           | NextAuth.js v5 / Auth.js (`beta`)   |
| Styling        | Tailwind CSS + tailwindcss-animate   |
| State          | Zustand                             |
| Validation     | Zod                                 |
| HTTP Client    | Axios                               |
| Maps           | @googlemaps/js-api-loader            |
| Charts         | Recharts                            |
| PDF            | jspdf + html2canvas                 |
| Dates          | date-fns                            |
| Notifications  | react-hot-toast                     |
| Icons          | lucide-react                        |

## Packages (dependencies)
```
next, react, react-dom,
next-auth@beta, @auth/prisma-adapter, @prisma/client,
bcryptjs, zod, zustand, axios,
@googlemaps/js-api-loader, react-hot-toast, lucide-react,
date-fns, recharts, jspdf, html2canvas,
clsx, tailwind-merge, tailwindcss-animate
```

## Dev Dependencies
```
prisma, typescript, @types/node, @types/react, @types/react-dom,
@types/bcryptjs, eslint, eslint-config-next, postcss, tailwindcss
```

## Environment Variables (`.env.local`)
| Variable                         | Purpose                           |
|----------------------------------|-----------------------------------|
| `DATABASE_URL`                   | Prisma PostgreSQL connection      |
| `NEXTAUTH_SECRET`                | JWT signing secret                |
| `NEXTAUTH_URL`                   | App base URL                      |
| `GOOGLE_CLIENT_ID/SECRET`        | Google OAuth                      |
| `GITHUB_CLIENT_ID/SECRET`        | GitHub OAuth                      |
| `GOOGLE_MAPS_API_KEY`            | Server-side Maps API              |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`| Client-side Maps API              |
| `OPENAI_API_KEY`                 | OpenAI integration                |
| `GOOGLE_GENERATIVE_AI_API_KEY`   | Google Gemini integration         |

## Docker (PostgreSQL)
```yaml
Service: postgres | Image: postgres:16
User: ecoclean | Password: ecoclean123 | DB: ecoclean_db
Port: 5432:5432 | Volume: ecoclean_pgdata
```

## API Endpoints & Routes
| Route                         | Access  | Description                              |
|-------------------------------|---------|------------------------------------------|
| `/`                           | Public  | Landing page                             |
| `/login`                      | Public  | Sign in (OAuth + credentials)            |
| `/register`                   | Public  | New user registration                    |
| `/dashboard`                  | Private | User dashboard (badges, points log)      |
| `/leaderboard`                | Public  | Podium + ranked table + period filters   |
| `/stats`                      | Public  | Impact page (charts, top events/cities)  |
| `/training`                   | Public  | Training & safety hub (4 tabbed modules) |
| `/api/auth/*`                 | System  | NextAuth handler routes                  |
| `/api/events`                 | Public  | GET (list) / POST (create)               |
| `/api/events/[id]/join`       | Private | POST join event                          |
| `/api/events/[id]/complete`   | Private | POST mark event COMPLETED + auto-certs   |
| `/api/events/[id]/certificate`| Private | POST save cert record on PDF download    |
| `/api/events/[id]/feedback`   | Private | POST submit post-event feedback & ratings |
| `/api/gallery/[id]`           | Private | PATCH/DELETE organizer moderation for gallery photos |
| `/api/waste/detect`           | Private | POST AI waste detection + weight estimate (Gemini-2.5-Flash)|
| `/api/waste/validate`         | Private | POST fraud validation                    |
| `/api/leaderboard/update`     | Private | POST recalculate ranks & badges          |
| `/api/chat`                   | Private | POST streaming LLM chatbot (context-aware) |
| `/api/content/generate`       | Private | POST AI content generation (ORGANIZER)   |
| `/api/geocode`                | Public  | GET Google Maps geocode for event creation |
| `/api/organizers/[id]`        | Public  | GET organizer trust profile + stats      |
| `/api/admin/organizers`       | Admin   | GET list all organizers                  |
| `/api/admin/verify-organizer` | Admin   | POST toggle isVerified                   |
| `/api/admin/verification-requests` | Admin | GET pending organizer requests + POST approve/reject |
| `/api/admin/abuse-reports`    | Admin   | GET reports + PATCH resolve/reject       |
| `/api/admin/stats`            | Admin   | GET platform-level stats                 |
| `/api/abuse/report`           | Private | POST submit an abuse report              |
| `/api/organizers/verification-request` | Private | POST request organizer verification |
| `/api/stats`                  | Public  | GET aggregated impact stats (60s cache)  |

## Auth Providers
- **Google OAuth** — `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`
- **GitHub OAuth** — `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET`
- **Credentials** — Email + bcrypt-hashed password, validated with Zod

## Prisma Enums
| Enum          | Values                            |
|---------------|-----------------------------------|
| `Role`        | VOLUNTEER, ORGANIZER, ADMIN       |
| `EventStatus` | UPCOMING, ONGOING, COMPLETED      |
| `GalleryType` | BEFORE, AFTER, DURING             |

## Prisma Models

### User
| Field         | Type       | Notes                              |
|---------------|------------|------------------------------------|
| id            | String     | @id @default(cuid())               |
| name          | String?    |                                    |
| email         | String?    | @unique                            |
| emailVerified | DateTime?  |                                    |
| image         | String?    |                                    |
| password      | String?    | Nullable for OAuth users           |
| role          | Role       | Default VOLUNTEER                  |
| points        | Int        | Default 0                          |
| reliabilityScore | Float   | Default 0 (0–100)                  |
| badges              | String[]   |                                    |
| trainingCompleted   | Boolean    | Default false                      |
| createdAt           | DateTime   |                                    |
| updatedAt     | DateTime   |                                    |

Relations: accounts, sessions, participations, wasteReports, organizedEvents, certificates, leaderboard, organizerProfile, galleryUploads

### Account (NextAuth)
Standard fields: id, userId, type, provider, providerAccountId, refresh_token, access_token, expires_at, token_type, scope, id_token, session_state. Unique on [provider, providerAccountId].

### Session (NextAuth)
Fields: id, sessionToken (@unique), userId, expires.

### VerificationToken (NextAuth)
Fields: identifier, token (@unique), expires. Unique on [identifier, token].

### Event
| Field       | Type        | Notes                              |
|-------------|-------------|------------------------------------|
| id          | String      | @id @default(cuid())               |
| title       | String      |                                    |
| description | String      | @db.Text                           |
| location    | String      |                                    |
| latitude    | Float       |                                    |
| longitude   | Float       |                                    |
| date        | DateTime    |                                    |
| status      | EventStatus | Default UPCOMING                   |
| coverImage  | String?     |                                    |
| wasteGoalKg | Float       |                                    |
| organizerId | String      | FK → User                          |

Relations: organizer (User), participants, wasteReports, gallery, certificates

### EventParticipation
| Field            | Type    | Notes                              |
|------------------|---------|------------------------------------|
| id               | String  | @id @default(cuid())               |
| userId           | String  |                                    |
| eventId          | String  |                                    |
| joinedAt         | DateTime| Default now()                      |
| rating           | Int?    | Event rating (1–5)                 |
| organizerRating  | Int?    | Organizer rating (1–5)             |
| feedback         | String? | @db.Text                           |
| certificateIssued| Boolean | Default false                      |

Unique constraint: [userId, eventId]

### WasteReport
| Field              | Type      | Notes                            |
|--------------------|-----------|----------------------------------|
| id                 | String    | @id @default(cuid())             |
| eventId            | String    |                                  |
| userId             | String    |                                  |
| imageUrl           | String    |                                  |
| imagePHash         | String?   | Perceptual hash for near-duplicate detection |
| detectedWasteTypes | String[]  |                                  |
| weightKg           | Float     |                                  |
| isValid            | Boolean   | Default false                    |
| validatedAt        | DateTime? |                                  |
| fraudScore         | Float     | Default 0                        |
| isSuspicious       | Boolean   | Default false                    |
| suspiciousReasons  | String[]  | Reasons for flagging             |
| metadataCapturedAt | DateTime? | From EXIF when available         |
| metadataLat/Lng    | Float?    | From EXIF GPS when available     |
| createdAt          | DateTime  |                                  |

## Fraud Prevention (MVP)

- **Duplicate image prevention**: SHA-256 hash check blocks submitting the same image twice.
- **Time window restriction**: submissions allowed only within the event time window (±12 hours around the scheduled event time).
- **Submission limit**: max **1 waste photo per user per event** (configurable constant).

## Phase 4 — Intelligence & Differentiation

### Feature: AI Suggestions in Event Creation

- Event creation form includes **Generate with AI** helpers for:
  - **Title suggestions** (multiple options)
  - **Description generation**
- Uses existing AI pipeline: `POST /api/content/generate` (supports `contentType: "Event Title"` and `"Event Description"`).
- Event creation location field uses **Leaflet + Google Maps Geocoding API** inline map behavior:
  - Typing an address triggers debounced (`500ms`) `/api/geocode` lookups and updates the map pin immediately on each valid result.
  - Clicking the map can still select coordinates and update the location text.
  - Selected/geocoded coordinates update `latitude`/`longitude` hidden form fields in real time.
  - Lat/Lng are submitted via hidden form fields and persisted by `createEvent`.

### Feature: Advanced Fraud Detection

- EXIF metadata parsing (timestamp + GPS) to flag mismatches with event time/location.
- Perceptual near-duplicate detection within an event using `imagePHash`.
- Suspicious reports are flagged via `isSuspicious` + `suspiciousReasons`.

### Feature: Smart Chatbot (LLM + Event Context)

- `/api/chat` uses the LLM and (when location is shared) injects nearby upcoming events into context.

### Feature: Event Poster Generator

- Organizer/admin can generate a shareable poster on event detail page.
- Download as PNG/JPEG and optionally share via Web Share API (when supported).

## Phase 2 — Gamification, Discovery & Rewards (in progress)

### Feature 7: Leaderboard 2.0
- Leaderboard supports tabs for `All Time`, `This Month`, `This Week`, and `Per Event`.
- Added region/city filter and optional event filter.
- Current user rank is highlighted (including outside visible top rows when available from all-time leaderboard).
- Added rising-star indicator based on week-over-week point growth.
- Tier display is DB-backed via new `ImpactTier` model (admin-configurable thresholds without code edits).
- Expanded volunteer badge definitions (milestone-style set for motivation and richer profile display).

### Feature 8: Browse Events Reward Collection Widget
- Browse Events header now includes volunteer reward widget (tier + points + badge count + progress to next tier).
- Click-to-expand dropdown shows earned badges and tier progress snapshot.
- Implemented without separate client API request by using server-loaded user/session data on the page shell.
- Mobile behavior collapses naturally to compact icon + points.

### Feature 9: Organizer Impact Hub
- New organizer page: `/dashboard/organizer/impact`.
- Includes cumulative impact stack visualization per event block.
- Shows organizer-specific badges (earned + locked with progress).
- Adds MVP reward redemption panel from DB catalog.
- `Redeem` action writes `RewardRedemption` row (status `PENDING`) for admin follow-up via API route:
  - `POST /api/organizer/rewards/redeem`

### New Schema Additions (Phase 2)
- Enums:
  - `BadgeAudience` (`VOLUNTEER`, `ORGANIZER`)
  - `RewardRedemptionStatus` (`PENDING`, `APPROVED`, `REJECTED`)
- `User`:
  - `referralCount Int @default(0)`
  - relation: `earnedBadges UserBadge[]`
  - relation: `rewardRedemptions RewardRedemption[]`
- `OrganizerProfile`:
  - `organizerBadges String[]`
- New models:
  - `ImpactTier`
  - `BadgeCatalog`
  - `UserBadge`
  - `RewardCatalog`
  - `RewardRedemption`

## New Enhancements (Organizer AI + Discovery + Impact Analytics)

### AI Poster Generator (Organizer Content)
- Added a new poster-generation tab in organizer AI content UI:
  - `src/app/dashboard/organizer/content/ContentClient.tsx`
- New route:
  - `POST /api/content/generate-poster`
- Uses **Gemini API Imagen generation** via `GOOGLE_GENERATIVE_AI_API_KEY`:
  - tries `imagen-4.0-generate-001`, then `imagen-3.0-generate-002`
  - if AI image generation fails or the key/model is unavailable, returns a rich server-built HTML/CSS poster fallback
- Returns generated poster as an image data URL (`imageUrl`) or fallback HTML (`fallbackHtml`) for client preview/download.
- Inputs: event title, date-time, location, short description (100 chars), and named theme palette.
- Poster themes are clickable swatch chips:
  - Eco Green (`#2D6A4F`, `#74C69D`, `#F0FFF4`)
  - Ocean Blue (`#1A6B8A`, `#56CFE1`, `#E0F7FA`)
  - Sunset Orange (`#E85D04`, `#FFBA08`, `#FFF3E0`)
  - Dark Earth (`#3D2B1F`, `#A0522D`, `#1C1C1C`)
  - Blossom Pink (`#C9184A`, `#FF85A1`, `#FFF0F3`)
  - Clean Minimal (`#111827`, `#6366F1`, `#FFFFFF`)
- Output:
  - generated poster preview
  - regenerate option
  - download as PNG; fallback HTML posters are captured with `html2canvas`
- Error and progress UX:
  - loading message: `"Generating your poster…"`
  - AI failure details are logged server-side and surfaced through `react-hot-toast`

### Ongoing Events Emphasis
- Organizer manage page (`/dashboard/organizer`) now includes a top highlighted section:
  - **"🟢 Ongoing Events"** with prominent green-accent cards.
- Public events page (`/events`) now includes:
  - horizontal **"Ongoing Now 🔴 LIVE"** row above filters
  - live pulse indicator on each ongoing card
  - click-through to event detail.
- `GET /api/events` supports status filtering with normalized status values (e.g. `?status=ONGOING`).

## Event Location + Ongoing Contribution Flow

### Event Detail Map
- Public event detail page now includes interactive location section (Leaflet/OSM) with:
  - marker-centered map (`zoom: 15`)
  - event title + location popup
  - `Get Directions` CTA that requests fresh high-accuracy volunteer browser GPS and opens Google Maps driving directions with `origin={volunteer_lat},{volunteer_lng}` and `destination={event_lat},{event_lng}`
  - after GPS resolves, the inline map shows a blue volunteer current-location marker, the green event marker, and a route line between them
  - If geolocation is unavailable/denied, opens destination-only Google Maps and shows toast: `"Enable location access for turn-by-turn directions"`
- About section renders generated event descriptions as safe React Markdown-like content:
  - supports bold/italic text, paragraph spacing, simple bullet lists, and detail rows
  - replaces `[Insert Date]`, `[Insert Time]`, and `[Insert Location]` placeholders with real event values

### Join Guard: Single Active Ongoing Participation
- Join action now blocks joining a second ongoing event:
  - Error: `You are already participating in an ongoing event. Please complete it before joining another.`
- Upcoming event registration remains unrestricted.
- Join feedback now uses toast notifications in event detail join button.

### Volunteer Ongoing Event Before/After Upload
- Volunteer dashboard events page (`/dashboard/events`) includes upload panel for ONGOING events:
  - `📷 Before` + `📸 After` upload inputs
  - preview and upload buttons
  - uploaded thumbnail list with `Pending Approval` / `Approved` badges
  - `✅ Verify & Generate Report` button appears after both image types are present
- New upload API:
  - `POST /api/gallery/upload`

### AI Contribution Verification + Impact Certificate
- New verification API:
  - `POST /api/contributions/verify`
- Verifies before/after cleanup legitimacy using Gemini 2.5 Flash and returns:
  - `isLegitimate`, `reason`, `estimatedWasteKg`, `impactScore`
- On successful verification:
  - updates/creates `WasteReport` with `isValid`, `validatedAt`, `weightKg`, and `impactScore`
  - creates `Certificate` record
  - awards impact points and logs points activity
  - triggers leaderboard refresh logic
- `WasteReport` now includes:
  - `impactScore Float?`

### Certificate Points Claim (Fallback)
- Dashboard Points Activity now includes collapsible:
  - `🏅 Claim Certificate Points`
- Upload `.pdf` certificate file (filename pattern: `ecoclean-cert-{certificateId}.pdf`)
- New API:
  - `POST /api/certificates/claim`
- Validates certificate ownership + duplicate claims, then awards points and refreshes leaderboard stats.

### Public Events Map: Upcoming + Ongoing Pins
- Public events map now shows both UPCOMING and ONGOING events in map view.
- Marker legend + semantics:
  - green pin: upcoming
  - red marker: ongoing/live
  - blue marker: user location (if geolocation available)
- Marker info windows now show:
  - title, status label, date, location, and `View Event` action link.

### Dashboard Impact Stats Page
- Added new sidebar nav item:
  - `📊 Impact Stats` → `/dashboard/impact-stats`
- New pages/components:
  - `src/app/dashboard/impact-stats/page.tsx` (Server Component)
  - `src/app/dashboard/impact-stats/ImpactStatsClient.tsx` (Client Component)
- Features:
  - period filter: This Week / This Month / This Year / All Time
  - summary metrics:
    - Total Events Participated
    - Total Waste Collected (valid reports)
    - Total Impact Score (`wasteKg * 10 + events * 50`)
  - event-wise cards with:
    - impact score badge
    - waste totals
    - expandable details
  - detail panel includes:
    - before/after approved gallery images
    - waste-type breakdown
    - reliability contribution
  - Recharts bar chart for waste per event in selected period.

### EventGallery
| Field        | Type        | Notes                            |
|--------------|-------------|----------------------------------|
| id           | String      | @id @default(cuid())             |
| eventId      | String      |                                  |
| uploadedById | String      |                                  |
| imageUrl     | String      |                                  |
| caption      | String?     |                                  |
| type         | GalleryType | BEFORE / AFTER / DURING          |
| isApproved   | Boolean     | Default false (organizer moderation) |
| createdAt    | DateTime    |                                  |

## Feature: Events Near Me (GPS + Map)

- Uses device GPS (browser geolocation) to fetch user coordinates.
- Events can be sorted by **real distance** (nearest-first) using `/api/events?sortBy=nearest&lat=...&lng=...`.
- Events discovery supports a **Map View** (Leaflet/OSM) with event pins; clicking a pin opens the event detail page.

## Feature: Event Photo Gallery (Public + Moderated)

- Public gallery page: `/events/[id]/gallery` (visible from event detail).
- Volunteers (participants) can upload photos tagged as **Before / During / After**.
- Uploaded photos are **pending by default** and only appear publicly after organizer/admin approval.
- Organizers/Admins can approve, remove, and recategorize photos via `/api/gallery/[id]`.

### Leaderboard
| Field               | Type   | Notes                           |
|---------------------|--------|---------------------------------|
| id                  | String | @id @default(cuid())            |
| userId              | String | @unique                         |
| totalPoints         | Int    | Default 0                       |
| totalEventsAttended | Int    | Default 0                       |
| totalWasteKg        | Float  | Default 0                       |
| rank                | Int    |                                 |
| updatedAt           | DateTime |                               |

### Certificate
| Field          | Type     | Notes                            |
|----------------|----------|----------------------------------|
| id             | String   | @id @default(cuid())             |
| userId         | String   |                                  |
| eventId        | String   |                                  |
| issuedAt       | DateTime | Default now()                    |
| certificateUrl | String   |                                  |

### OrganizerProfile
| Field                | Type    | Notes                           |
|----------------------|---------|---------------------------------|
| id                   | String  | @id @default(cuid())            |
| userId               | String  | @unique                         |
| bio                  | String? | @db.Text                        |
| totalEventsOrganized | Int     | Default 0                       |
| averageRating        | Float   | Default 0                       |
| isVerified           | Boolean | Default false                   |
| trustScore           | Float   | Default 0 (0–100)               |
| verificationRequested| Boolean | Default false                   |
| verificationRequestedAt | DateTime? |                              |

### AbuseReport
| Field        | Type   | Notes |
|--------------|--------|-------|
| id           | String | @id @default(cuid()) |
| targetType   | Enum   | USER / EVENT |
| targetId     | String | Target entity id |
| reason       | String | @db.Text |
| status       | Enum   | OPEN / RESOLVED / REJECTED |
| reporterId   | String | FK → User |
| resolvedById | String? | FK → User |
| createdAt    | DateTime | Default now() |
| resolvedAt   | DateTime? | |

## Reputation System (MVP)

- **Organizer trust score (0–100)** stored on `OrganizerProfile.trustScore` and recomputed on:
  - event completion
  - post-event feedback submission
- **Volunteer reliability score (0–100)** stored on `User.reliabilityScore` and recomputed on:
  - waste report validation
  - event completion
  - post-event feedback submission

## Admin Dashboard

- Route: `/admin` (ADMIN only)
- Can:
  - approve/reject organizer verification requests
  - view/resolve/reject abuse reports
  - view platform stats (events, users, waste collected)

### PointsLog
| Field     | Type     | Notes                           |
|-----------|----------|---------------------------------|
| id        | String   | @id @default(cuid())            |
| userId    | String   |                                 |
| points    | Int      | Positive or negative            |
| reason    | String   | e.g. "Waste report validated"   |
| createdAt | DateTime | Default now()                   |

## Setup Instructions
```bash
# 1. Start PostgreSQL
docker-compose up -d

# 2. Install dependencies
npm install

# 3. Generate Prisma client
npx prisma generate

# 4. Run database migration
npx prisma migrate dev --name init

# 5. Run development server
npm run dev
```
