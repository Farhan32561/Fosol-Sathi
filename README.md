# FosolSathi — ফসলসাথী

> **A fair price for your crop, while there is still time — সঠিক দামে, সময় থাকতে**  
> A bilingual (Bengali default + English), mobile-first agricultural marketplace and communication platform built for Bangladeshi farmers and buyers, backed by transparent deterministic net-profit math, spoilage-aware freshness tracking, hybrid local/cloud AI, and dual SQLite / Neon PostgreSQL persistence.

[![Next.js 15](https://img.shields.io/badge/Next.js-15.5-black)](#18-complete-technology-stack)
[![React 19](https://img.shields.io/badge/React-19.1-149eca)](#18-complete-technology-stack)
[![TypeScript 5.8](https://img.shields.io/badge/TypeScript-5.8-3178c6)](#18-complete-technology-stack)
[![Dual DB: SQLite + Neon PostgreSQL](https://img.shields.io/badge/Database-SQLite%20%2B%20Neon%20PostgreSQL-214C32)](#25-sqlite-and-neon-postgresql-configuration)
[![Hybrid AI: Ollama Gemma 4 + Gemini 2.5 Flash](https://img.shields.io/badge/Hybrid%20AI-Gemma%204%20%2B%20Gemini%202.5%20Flash-A66312)](#14-hybrid-agentic-ai-architecture)

---

## Table of Contents

1. [Project Name](#1-project-name)
2. [Project Overview and Mission](#2-project-overview-and-mission)
3. [Agricultural Problems Addressed in Bangladesh](#3-agricultural-problems-addressed-in-bangladesh)
4. [Complete Implemented Feature List](#4-complete-implemented-feature-list)
5. [Farmer and Buyer User Journeys](#5-farmer-and-buyer-user-journeys)
6. [Profit Recommendation Algorithm & Worked Example](#6-profit-recommendation-algorithm--worked-example)
7. [Crop Freshness Categorization & Inventory Lot Splitting](#7-crop-freshness-categorization--inventory-lot-splitting)
8. [Surplus Rescue Marketplace](#8-surplus-rescue-marketplace)
9. [Seasonal Demand Analysis & Market Price References](#9-seasonal-demand-analysis--market-price-references)
10. [Warehouse Rental & Farmer Rating Systems](#10-warehouse-rental--farmer-rating-systems)
11. [English, Bangla & Banglish Communication](#11-english-bangla--banglish-communication)
12. [Voice Transcription & Bengali Text-to-Speech](#12-voice-transcription--bengali-text-to-speech)
13. [Full Bengali / English Website Localization](#13-full-bengali--english-website-localization)
14. [Hybrid Agentic AI Architecture](#14-hybrid-agentic-ai-architecture)
15. [Local Gemma 4 Function Calling & Gemini Cloud Integration](#15-local-gemma-4-function-calling--gemini-cloud-integration)
16. [AI Guardrails & Tool Authorization](#16-ai-guardrails--tool-authorization)
17. [Offline Capabilities & Honest Limitations](#17-offline-capabilities--honest-limitations)
18. [Complete Technology Stack](#18-complete-technology-stack)
19. [System Architecture Diagram](#19-system-architecture-diagram)
20. [Database Schema & Relationships](#20-database-schema--relationships)
21. [API Endpoint Overview](#21-api-endpoint-overview)
22. [Actual Project Folder Structure](#22-actual-project-folder-structure)
23. [Local Installation & Startup Instructions](#23-local-installation--startup-instructions)
24. [Environment Variable Documentation](#24-environment-variable-documentation)
25. [SQLite & Neon PostgreSQL Configuration](#25-sqlite-and-neon-postgresql-configuration)
26. [Vercel Deployment Instructions & Live URL](#26-vercel-deployment-instructions--live-url)
27. [Synthetic Demo Account Credentials](#27-synthetic-demo-account-credentials)
28. [Verified Testing Results](#28-verified-testing-results)
29. [Security Measures & Data Privacy](#29-security-measures--data-privacy)
30. [Future Development Roadmap](#30-future-development-roadmap)
31. [Acknowledgements](#31-acknowledgements)

---

## 1. Project Name

**FosolSathi — ফসলসাথী**

---

## 2. Project Overview and Mission

**FosolSathi** is a transparent crop-marketing, spoilage-prevention, and direct farmer-to-buyer communication web application built for Bangladesh. Its mission is to ensure small and mid-scale farmers keep more of their harvest value by making **true net profit** (after transport, storage, and farmer-private production cost) visible upfront, routing deteriorating crops quickly before they go to waste, and bridging the communication gap between rural Bangla/Banglish speakers and urban or international English-speaking buyers.

**Core design philosophy:**
- **Math over guesswork:** Offers, inventory capacity, lot splits, reservations, and profit totals are computed and re-verified on the server with deterministic rules inside database transactions.
- **AI assists; farmers decide:** AI summarizes real database records, ranks options using server tools, translates messages, and prepares draft surplus listings—nothing is published or sold without explicit human confirmation.
- **Dual-mode architecture:** Runs **100% locally offline** with SQLite (`node:sqlite`) and local Ollama (`gemma4:e2b-it-q4_K_M`), or deploys cleanly to **Vercel** serverless with **Neon PostgreSQL** and **Gemini 2.5 Flash**.

---

## 3. Agricultural Problems Addressed in Bangladesh

| Problem | Real-World Impact | How FosolSathi Addresses It |
|---|---|---|
| **Opaque middleman pricing** | A higher headline price (`৳/kg`) often yields lower profit after distant transport and cold/ambient storage fees. | Ranks buyer offers at the exact quantity a farmer plans to sell, deducting fixed transport, storage, and farmer-private cost per kg. |
| **Post-harvest perishability & waste** | Leafy greens, tomatoes, and uncooled harvest lose value within days; mixed condition in a single harvest forces all-or-nothing losses. | Classifies every lot into **5 freshness categories**, surfaces urgent stock first, allows **partial lot splitting**, and routes rescue stock cleanly. |
| **Unsafe or misrouted surplus** | Partially damaged stock lacks clear separation between edible restaurant surplus and non-food compost/recovery use. | Splits lots cleanly and enforces role-based gates (`edible` → restaurants/processors after farmer confirmation; `nonfood` → non-food recyclers only). |
| **Seasonal gluts & blind planting** | Farmers lack visibility into committed vs. uncommitted buyer demand for upcoming harvests. | Aggregates buyer demand vs. known committed supply, showing **Unknown** (`gapKg = null`) honestly when supply data is missing. |
| **Language & literacy barriers** | Rural farmers speak Bangla or phonetic Banglish, while exporters and urban procurement teams operate in English. | Built-in `/messages` inbox with Bangla/English/Banglish detection, **mandatory preview-before-send**, voice-to-text transcription, and Bengali TTS. |
| **Rural connectivity gaps** | Cloud-only SaaS tools stall when internet drops at the field or market edge. | Local deployment runs on embedded SQLite + local Ollama `gemma4:e2b-it-q4_K_M` with zero external HTTP calls for core marketplace + farmer AI workflows. |

---

## 4. Complete Implemented Feature List

### Implemented Today (Verified in Source & Tests)
- **Authentication & Role Isolation:** Phone + 4–6 digit PIN registration and login (`farmer` or `buyer` with `buyerType`: `wholesaler`, `retailer`, `restaurant`, `processor`, `nonfood_recycler`, `international`, `warehouse_provider`), salted `scrypt` PIN hashing, HTTP-only SHA-256 session cookies (`fs_session`), and per-phone rate limiting (`429` after repeated failed attempts).
- **Farmer Crop Inventory & Private Cost Ledger:** Create, edit, and view inventory lots with crop name, weight (`kg`), private `costPerKg`, harvest date, storage (`ambient` / `cool` / `cold`), physical condition (`good` / `damaged` / `unknown`), and farmer-confirmed edibility (`edibleConfirmed`). Buyer views strictly strip `costPerKg`, `netProfit`, and `netProceeds`.
- **5-Category Crop Freshness & Lot Splitting:** Automated server-side classification into `fresh`, `sell_soon`, `urgent_sale`, `requires_inspection`, and `nonfood_recovery`, reservation-aware interactive distribution chart, category filter bar, and transactional `POST /api/inventory/[id]/split`.
- **Net-Profit Offer Comparison & Atomic Acceptance:** Buyers submit offers with per-kg price, max quantity, fixed transport cost, fixed storage cost, and expiry; farmers compare all open offers side-by-side at a chosen sell quantity and atomically accept partial or full quantities (`POST /api/offers/[id]/accept`).
- **Surplus Rescue Marketplace:** Farmers publish discounted `edible` or `nonfood` rescue listings; stock reserved by active surplus listings is deducted from sellable inventory (`availableQuantityKg`) so double-selling is impossible; buyers filter and reserve eligible listings atomically.
- **Seasonal Demand & Market Price Provenance Board:** Demand listings with optional `committedKg` (never inventing `0` when unknown), demand gap chart (`gapKg`), and market price references tagged transparently as `demo`, `community` (unverified), or `official`.
- **Warehouse Notice Board & Order Ratings:** Seek/offer storage listings (`day` or `month` rent periods, storage types, direct message links), order lifecycle tracking (`accepted` → `completed`), and unique 1–5 star buyer-to-farmer ratings on completed orders.
- **Multilingual Messaging, Voice & TTS (`/messages`):** Bangla, English, and phonetic Banglish translation preview with numeric preservation guardrails, audio recording & Gemini transcription (`POST /api/messages/transcribe`), and Web Speech API read-aloud (`ttsHelper.ts`, `speech.ts`).
- **Complete Bengali / English Localization:** Default Bangla (`bn`) with instant `বাংলা | EN` toggle across landing, auth, dashboards, market boards, and messaging backed by synchronized centralized dictionaries (`bn.ts`, `en.ts`) and locale-aware formatting (`Asia/Dhaka` dates, Bengali/ASCII digits, `৳` BDT).
- **Hybrid Agentic AI Assistant (Farmer-Only):** Mode selector (`auto` / `local` / `cloud`), native tool calling on Ollama `gemma4:e2b-it-q4_K_M`, cloud Gemini 2.5 Flash SDK integration, deterministic server tool verification, bilingual answers (`bn`/`en`), and human-approved surplus drafts.
- **Dual Database Support:** Environment-switched `sqlite` (default local/offline via `node:sqlite`) and `postgres` (Neon PostgreSQL isolated schema `fosol_sathi` via `pg`), plus migration script [`scripts/migrate-sqlite-to-neon.ts`](scripts/migrate-sqlite-to-neon.ts).

---

## 5. Farmer and Buyer User Journeys

### Farmer Journey (`role: "farmer"`)
1. **Sign In & Language Choice:** Open `/` or `/login`, toggle **বাংলা / EN** at any time, and log in with phone + PIN (e.g., `01700000001` / `2468`).
2. **Inspect Harvest & Freshness:** On `/farmer`, review the interactive **Freshness Distribution Chart** (`fresh`, `sell_soon`, `urgent_sale`, `requires_inspection`, `nonfood_recovery`) showing exact `kg` and lot counts; urgent edible/spoilage-risk stock surfaces a priority alert banner.
3. **Split Partial Deteriorated Stock:** If only part of a lot has spoiled or needs inspection, open **Split Lot** (`স্টক ভাগ করুন` / `Split Lot`), enter the exact kg to separate, set the split portion's condition/storage/edibility, and preview its resulting freshness category before atomic confirmation.
4. **Compare Offers by True Net Profit:** Open **Where to sell** (`কোথায় বিক্রি`), select a crop, adjust the quantity to sell (e.g., `100 kg` or `60 kg`), and compare buyer bids sorted automatically by **net profit**, not raw price per kg.
5. **Accept Offer & Rescue Remaining Stock:** Accept e.g. `60 kg` of the top offer (creating an order and leaving `40 kg` sellable), then publish the remaining `40 kg` to **Urgent Sale / Surplus Rescue** with confirmed edibility and target eligibility.
6. **Consult Hybrid AI & Message Buyers:** Ask the **Crop Assistant** in Bangla or English about spoilage, demand, market prices, or draft rescue listings (approved manually before publishing), then coordinate pickup on `/messages` in Bangla/Banglish with automatic English preview for buyers.

### Buyer Journey (`role: "buyer"`)
1. **Sign In by Buyer Category:** Log in as a Wholesaler (`wholesaler`), Restaurant (`restaurant`), Exporter (`international`), Retailer (`retailer`), or Non-food Recycler (`nonfood_recycler`).
2. **Browse & Filter Fresh Stock:** On `/buyer`, filter farmer lots by freshness category (`Fresh`, `Sell Soon`, `Urgent Sale`, `Requires Inspection`, `Non-food Recovery`) and search by crop or region—seeing sellable kg and harvest age without ever seeing the farmer's private production cost.
3. **Place a Transparent Bid:** Submit an offer specifying `offeredPricePerKg`, `maxQuantityKg`, `transportCost`, `storageCost`, and expiration date.
4. **Reserve Eligible Surplus:** On the **Urgent sale** (`জরুরি ছাড়`) tab:
   - **Restaurants & Processors** see and reserve `edible` rescue listings.
   - **Non-food Recyclers** see and reserve `nonfood` listings exclusively.
5. **Plan Demand, Report Community Prices & Post Warehouses:** On the **Market & Plan** tab, publish seasonal demand (`committedKg` optional), submit community wholesale/retail market price quotes, and list or seek storage space.
6. **Complete Orders & Rate Farmers:** Mark accepted orders completed (`accepted` → `completed`) and submit a 1–5 star rating with review feedback.

---

## 6. Profit Recommendation Algorithm & Worked Example

All profit comparisons run through a unified formula shared across [`src/server/core/trade.ts`](src/server/core/trade.ts) and [`src/lib/client/profit.ts`](src/lib/client/profit.ts) (with server recomputation authoritative on acceptance):

$$\text{Revenue} = \text{offeredPricePerKg} \times Q$$
$$\text{Net Proceeds} = \text{Revenue} - \text{transportCost} - \text{storageCost}$$
$$\text{Net Profit} = \text{Net Proceeds} - (\text{costPerKg} \times Q)$$

- **Private cost protection:** `costPerKg`, `netProceeds`, and `netProfit` are computed **only for the owning farmer** and omitted (`undefined`) in buyer-facing API responses.
- **Fixed cost realism:** `transportCost` and `storageCost` are flat bid-level amounts, **not scaled per kg**. Accepting a partial quantity ($Q < \text{maxQuantityKg}$) spreads those fixed logistics costs over fewer kilograms, dynamically changing effective net margin per kg.

### Worked Example (Verified Seed Demo Scenario — `100 kg` Tomatoes, `costPerKg = ৳20`)

Farmer **রহিম উদ্দিন** holds `100 kg` of tomatoes (`costPerKg = ৳20`, production cost = `৳2,000` at `100 kg`). Three buyers submit open offers:

| Buyer Bid | Price/kg | Fixed Transport | Fixed Storage | Revenue (`100 kg`) | Production Cost | **Net Proceeds** | **Net Profit** | Rank |
|---|---|---|---|---|---|---|---|---|
| **Buyer B (Karim Traders)** | `৳45` | `৳400` | `৳0` | `৳4,500` | `৳2,000` | **`৳4,100`** | **`৳2,100`** | **#1 Recommended** |
| **Buyer C (Fresh Bazaar)** | `৳50` | `৳1,100` | `৳0` | `৳5,000` | `৳2,000` | **`৳3,900`** | **`৳1,900`** | **#2** |
| **Buyer A (Dhaka Mart)** | `৳40` | `৳200` | `৳0` | `৳4,000` | `৳2,000` | **`৳3,800`** | **`৳1,800`** | **#3** |

Notice why sorting by raw per-kg price misleads the farmer: **Buyer C** offers the highest headline price (`৳50/kg`), but `৳1,100` transport leaves `৳1,900` profit—`৳200` **less** than **Buyer B** (`৳45/kg`, `৳400` transport → **`৳2,100`**).

#### Partial Acceptance Recomputation (`60 kg` accepted from Buyer B)
If the farmer sells **`60 kg`** (leaving `40 kg` sellable) to **Buyer B**:
- $\text{Revenue} = 45 \times 60 = ৳2,700$
- $\text{Production Cost} = 20 \times 60 = ৳1,200$
- $\text{Net Proceeds} = 2,700 - 400 - 0 = ৳2,300$
- $\text{Net Profit} = 2,300 - 1,200 = ৳1,100$

This exact `1800 / 2100 / 1900` ranking (`B > C > A`) and `60 kg` recomputation (`netProceeds = 2300`, `netProfit = 1100`) are verified continuously in [`tests/frontend/profit-format.test.ts`](tests/frontend/profit-format.test.ts) and [`tests/backend/trade.test.ts`](tests/backend/trade.test.ts).

---

## 7. Crop Freshness Categorization & Inventory Lot Splitting

Implemented in [`src/server/core/domain.ts`](src/server/core/domain.ts) and [`src/lib/client/freshness.ts`](src/lib/client/freshness.ts), every inventory item is evaluated deterministically from crop base shelf life (`tomato = 5d`, `spinach/greens = 2d`, `potato = 30d`, `unknown = 0`), storage multiplier (`ambient × 1`, `cool × 1.5`, `cold × 2`), harvest age ratio, physical `condition`, and `edibleConfirmed`:

| Category Key | Bengali Label | English Label | Classification Rule |
|---|---|---|---|
| `fresh` | তাজা | Fresh | Confirmed edible, known shelf life, `good` condition, age ratio `< 0.4` (`risk: "low"`) |
| `sell_soon` | দ্রুত বিক্রি প্রয়োজন | Sell Soon | Confirmed edible, known shelf life, `good` condition, `0.4 ≤ age ratio < 0.9` (`medium` / `high`) |
| `urgent_sale` | জরুরি বিক্রি | Urgent Sale | Confirmed edible, known shelf life, either `damaged` or `age ratio ≥ 0.9` (`risk: "urgent"`) |
| `requires_inspection` | পরিদর্শন প্রয়োজন | Requires Inspection | Unknown crop shelf life, `condition === "unknown"`, or `!edibleConfirmed` (while not damaged) |
| `nonfood_recovery` | খাওয়ার অনুপযুক্ত | Non-food Recovery | `!edibleConfirmed` AND `condition === "damaged"` |

- **No invented spoilage metrics:** FosolSathi aggregates **actual kilograms** (`totalKg`, `availableKg`, `lotCount`) in `DashboardData.freshnessSummary` rather than fabricating percentages.
- **Atomic Partial Lot Splitting (`POST /api/inventory/[id]/split`):**
  - Validates that the split weight is strictly `0 < splitQty < availableQuantityKg` (protecting any kg already reserved in active `open` surplus listings).
  - Deducts `splitQty` from the parent lot and inserts a new lot inheriting `farmerId`, `crop`, `costPerKg`, and `harvestedAt`, while applying the farmer-specified `condition`, `storage`, and `edibleConfirmed`.
  - Runs inside a database transaction (`transaction(...)`); if inserting the split lot fails, the parent deduction rolls back atomically (explicitly tested in [`tests/backend/freshness.test.ts`](tests/backend/freshness.test.ts)).

---

## 8. Surplus Rescue Marketplace

When produce cannot wait for regular wholesale cycles, farmers create surplus listings (`POST /api/surplus`) tied to an inventory lot:
- **Reservation locking:** `availableQuantityKg = quantityKg - SUM(open unexpired surplus.quantityKg)` prevents overselling the same produce via offers and surplus simultaneously.
- **Strict edible vs. non-food separation:**
  - `eligibility: "edible"` requires the underlying lot to be edible-confirmed (`condition !== "unknown"` and known shelf life) and is restricted exclusively to `restaurant` and `processor` buyer accounts.
  - `eligibility: "nonfood"` is restricted exclusively to `nonfood_recycler` accounts (preventing unsafe food diversion to food buyers and preventing restaurant buyers from seeing/buying `nonfood` listings).
- **Mandatory farmer safety checks:** Publishing requires explicit confirmation in the UI (and server validation on the API) that listings reduce waste risk without guaranteeing a sale.

---

## 9. Seasonal Demand Analysis & Market Price References

- **Seasonal Demand Gap (`insights` in [`src/server/core/market.ts`](src/server/core/market.ts)):** Aggregates buyer `demands` by crop (`demandKg`) alongside optional `committedKg`. Whenever buyer committed supply is omitted (`null`), `committedKg` and `gapKg` remain **`null`** ("Unknown" / "সরবরাহ অজানা") so the platform never invents artificial shortage or surplus figures.
- **Market Price Provenance (`prices`):** Displays wholesale and retail prices (`৳/kg`) alongside date, market, and explicit provenance tags:
  - `demo` — synthetic prototype seed data
  - `community` — buyer-submitted price report, explicitly labeled **unverified**
  - `official` — marked verified only when `verified = true`; otherwise automatically rendered as `(অযাচাইকৃত)` / `(unverified)`

---

## 10. Warehouse Rental & Farmer Rating Systems

- **Warehouse Notice Board (`GET/POST /api/warehouses`):** Both farmers and buyers (`warehouse_provider`, wholesalers, etc.) can post `offer` ("ভাড়া দিচ্ছেন" / "Space for rent") or `seek` ("জায়গা খুঁজছেন" / "Looking for space") storage notices with area, storage type (`cold` / `cool` / `ambient` or custom), capacity (`kg`), rent (`৳` per `day` or `month`), availability dates, and direct `/messages` contact links.
- **Order Completion & Farmer Ratings (`POST /api/orders/[id]/complete`, `POST /api/ratings`):**
  - Only the participating farmer or buyer can mark an accepted order `completed`.
  - Only the participating buyer on a **completed** order can submit a 1–5 star rating (enforced unique per `orderId` in SQL schema and application logic).

---

## 11. English, Bangla & Banglish Communication

Implemented in [`src/server/communication/`](src/server/communication) and [`src/components/communication/MessageCenter.tsx`](src/components/communication/MessageCenter.tsx):
- **Cross-script & phonetic Banglish support:** Heuristic classifier (`detectLanguageHeuristic`) recognizes `bn` (Bengali script), `en`, `banglish` (e.g., *"vai 60 kg tomato kal sokal 45 taka kore lagbe"*), and `mixed` messages.
- **Preview-before-send workflow (`POST /api/messages/preview` → `POST /api/messages`):**
  - Translates drafts via **Gemini 2.5 Flash** (cloud/auto) or **Ollama `gemma4:e2b-it-q4_K_M`** (local/offline) with numeric preservation guardrails (`checkNumericPreservation` extracts quantities, weights, and prices so digits like `60` or `45` cannot be silently altered).
  - Requires `reviewed: true` before saving, persisting **both** `originalText` and `translatedText` alongside `originalLanguage`, `translatedLanguage`, and `provider`.
  - **Participant isolation:** `GET /api/messages?peerId=...` returns strictly messages between the authenticated caller and the selected peer.

---

## 12. Voice Transcription & Bengali Text-to-Speech

- **Voice Recording & Transcription (`VoiceRecorder.tsx` + `POST /api/messages/transcribe`):**
  - Records farmer/buyer voice notes in the browser via `MediaRecorder` (up to `5 MB`; validated MIME allowlist: `audio/webm`, `audio/ogg`, `audio/mp4`, `audio/mpeg`, `audio/wav`, `audio/aac`).
  - Uses `@google/genai` (`gemini-2.5-flash`) on the server to transcribe spoken Bangla, English, or Banglish audio directly into an editable draft + target translation preview (`reviewed` by the user before sending).
  - Note: Voice audio transcription uses Gemini cloud; when offline without Gemini configured, users still type Bangla/English/Banglish directly with local Ollama Gemma 4 translation.
- **Bengali & English Text-to-Speech (`ttsHelper.ts`, `src/lib/client/speech.ts`):**
  - One-tap **Listen / শুনুন** controls on farmer offers, inventory summaries, AI answers, and message bubbles use the browser's `window.speechSynthesis` API (`bn-BD` / `bn-IN` for Bangla, `en-*` for English).
  - Explicitly checks whether a matching voice is installed on the device and surfaces an honest notice if unavailable rather than reading Bangla text with a wrong-language accent.

---

## 13. Full Bengali / English Website Localization

- **Default Language:** Bengali (`bn`), matching rural farmer accessibility first.
- **Instant Toggle (`বাংলা | EN`):** Rendered in [`LanguageToggle.tsx`](src/components/ui/LanguageToggle.tsx) inside the landing navigation, auth frame, authenticated desktop sidebar, mobile navigation drawer, and `/messages` header.
- **Centralized Dictionaries:** All static UI text lives in [`src/lib/client/messages/bn.ts`](src/lib/client/messages/bn.ts) and [`src/lib/client/messages/en.ts`](src/lib/client/messages/en.ts) (verified for exact key parity in [`tests/frontend/i18n-freshness.test.ts`](tests/frontend/i18n-freshness.test.ts)), avoiding duplicate pages or live API translation calls for static UI chrome.
- **Persistent Locale & Formatting:** Selection persists across reloads and SSR via `localStorage` (`fs_locale`), cookie (`fs_locale`), [`locale-server.ts`](src/app/locale-server.ts), and updates `<html lang="bn|en">` plus document `<title>`. Numbers, `৳` BDT currency, weights (`কেজি` / `kg`), crop labels, freshness categories, and `Asia/Dhaka` timestamps reformat automatically via [`format.ts`](src/lib/client/format.ts).

---

## 14. Hybrid Agentic AI Architecture

Implemented in [`src/server/ai/assistant.ts`](src/server/ai/assistant.ts), [`src/server/ai/tools.ts`](src/server/ai/tools.ts), and `GET /api/ai/status` / `POST /api/ai/assist`:
- **Three selectable routing modes:**
  - `auto` — Uses Gemini when `GEMINI_API_KEY` is configured and reachable; on local environments (`!VERCEL`), automatically falls back to local Ollama `gemma4:e2b-it-q4_K_M`.
  - `local` — Targets local Ollama (`127.0.0.1:11434`, `gemma4:e2b-it-q4_K_M`) for offline field use.
  - `cloud` — Targets Gemini (`gemini-2.5-flash`) exclusively.
- **Deployment safety (`VERCEL=1`):** When running on Vercel (`process.env.VERCEL === "1"` or `"true"`), the backend sets `localApp: false`, `ollamaAvailable: false`, never probes `127.0.0.1:11434`, and blocks any local-mode Ollama HTTP call.
- **Bilingual AI output (`language: "bn" | "en"`):** Replies, structured tool summaries, refusals, and vetted follow-up hints match the user's active UI language.

---

## 15. Local Gemma 4 Function Calling & Gemini Cloud Integration

Both local **Ollama (`gemma4:e2b-it-q4_K_M`)** and cloud **Gemini (`gemini-2.5-flash`)** use real native tool/function calling backed by server-verified execution of 6 domain tools:

| Tool Name | Purpose | Required Scope / Arguments |
|---|---|---|
| `get_market_prices` | Fetch wholesale/retail price records with source labels | Optional `crop`, `market` |
| `find_buyers` | Rank open offers for an owned lot at a quantity by net profit | Farmer-owned `inventoryId`, optional `quantityKg` |
| `calculate_profit` | Recompute revenue, transport, storage, net proceeds, net profit | Farmer-owned `offerId`, `quantityKg` |
| `check_spoilage_risk` | Inspect freshness categories, kg totals, urgent lots & reasons | Optional farmer-owned `inventoryId` |
| `get_seasonal_demand` | Summarize published buyer demand vs. known committed supply | Optional `crop` |
| `prepare_surplus_listing` | Build a validated **read-only draft** for farmer review | Validated `SurplusDraft` (`inventoryId`, `quantityKg`, `pricePerKg`, `eligibility`, `expiresAt`) |

Even when natural-language inference executes via Ollama or Gemini, final numeric summaries can fall back deterministically to the verified tool outputs so arithmetic never hallucinates.

---

## 16. AI Guardrails & Tool Authorization

1. **Role & Session Gate:** `/api/ai/assist` and `/api/ai/status` require an authenticated session with `role === "farmer"` (`403 Forbidden` for buyers).
2. **Ownership Isolation:** `find_buyers`, `calculate_profit`, `check_spoilage_risk` (when `inventoryId` is provided), and `prepare_surplus_listing` verify `inventory.farmerId === session.userId` before executing.
3. **Domain & Prompt-Injection Refusal:** Queries attempting prompt overrides (`ignore`, `system`, `prompt`), credential extraction (`api key`, `password`, `pin`, `secret`), SQL dumping, or off-topic domains (politics, sports, medical, investing, weather) are rejected cleanly (`refused: true`) before hitting any LLM.
4. **Strict Argument Schemas:** Every tool call is parsed with `.strict()` Zod schemas (`zod`).
5. **No Side Effects on Drafts:** `prepare_surplus_listing` returns a `draft` object pre-filled into [`SurplusForm.tsx`](src/components/farmer/SurplusForm.tsx); **nothing is written to the `surplus` table** until the farmer reviews and ticks the confirmation checkbox.

---

## 17. Offline Capabilities & Honest Limitations

### Verified Offline Capabilities (Local Mode)
- With `DATABASE_PROVIDER=sqlite` and Ollama running locally with `gemma4:e2b-it-q4_K_M`, **all core marketplace flows, authentication, lot splitting, freshness analysis, Bangla/English UI, Farmer AI native tool calling, and Bangla/English/Banglish message translation** operate completely offline.
- Proven in [`tests/integration/offline-local-proof.test.ts`](tests/integration/offline-local-proof.test.ts), which stubs external HTTP calls (`generativelanguage.googleapis.com`, etc.) and confirms **zero external network calls** while completing live Gemma tool calls and translation.

### Honest Limitations (Prototype Boundaries)
- **Synthetic demo dataset:** Seeded users, stock lots, buyer offers, warehouse notices, and initial market prices are fictional demo records (`dataMode: "demo"`), clearly badged across the UI.
- **Cloud dependency for audio transcription:** Voice-to-text (`POST /api/messages/transcribe`) requires Gemini cloud connectivity; there is no local Whisper/STT engine bundled.
- **Browser-dependent TTS:** Bengali/English Read-Aloud relies on OS/browser `window.speechSynthesis` voices; devices lacking a Bengali voice report TTS unavailable cleanly instead of synthesizing fake audio.
- **No payment gateway or escrow:** FosolSathi calculates and records agreed sales and orders; actual payment and physical delivery occur directly between farmer and buyer outside the app.
- **No live government price feed:** Official/market reference prices are stored locally/in Neon DB rather than fetched live from external agricultural portals.
- **No automatic SQLite ↔ Neon sync:** Local SQLite and deployed Neon PostgreSQL are independent stores managed via `DATABASE_PROVIDER`.
- **Inventory deletion UI:** Contract v1.2 supports inventory create, read, edit (`PATCH`), and split (`POST .../split`); there is no delete endpoint/UI to protect offer/surplus/order referential integrity.

---

## 18. Complete Technology Stack

| Layer | Technology / Package | Exact Role in FosolSathi |
|---|---|---|
| **Framework & Runtime** | Next.js `15.5.31` (App Router), Node.js (`v24` / `node:sqlite`) | SSR + Client React UI, API Route Handlers (`nodejs` runtime) |
| **UI & Styling** | React `19.1.0`, TypeScript `5.8.3`, Tailwind CSS `4.1`, `lucide-react` `0.511`, `motion` `12.12` | Accessible mobile-first UI, SVG charts, motion-safe transitions (`prefers-reduced-motion`) |
| **Validation & Security** | `zod` `3.24.4`, `node:crypto` (`scryptSync`, `createHash`, `timingSafeEqual`) | Strict schema validation, salted PIN hashing, SHA-256 session tokens |
| **Local Database** | Built-in `node:sqlite` (`data/fosolsathi.sqlite`) | Zero-setup embedded local/offline SQL persistence |
| **Cloud Database** | `pg` `8.23.1` + Neon PostgreSQL (`PostgreSQL 18.7`) | Pooled serverless Postgres adapter pinned to dedicated `fosol_sathi` schema |
| **Local AI** | Ollama (`gemma4:e2b-it-q4_K_M`, 4-bit quantized) | Offline native tool calling for Farmer AI + message translation |
| **Cloud AI** | `@google/genai` `1.0.0` (`gemini-2.5-flash`) | Cloud Farmer AI, multilingual translation & 5 MB audio transcription |
| **Testing** | Node.js built-in test runner (`node --experimental-strip-types --test`) | Unit, security, transactional rollback, live Ollama, live Neon + Vercel parity tests |

---

## 19. System Architecture Diagram

```mermaid
flowchart TB
    User["User Browser / Mobile PWA<br/>(bn/en UI, SpeechSynthesis TTS, MediaRecorder)"]

    subgraph LocalMode["Local / Offline Mode (DATABASE_PROVIDER=sqlite)"]
        direction TB
        NextLocal["Next.js App Server (localhost:3000)"]
        DBLocal["Dual DB Adapter (src/server/core/db.ts)<br/>Provider: sqlite"]
        SQLite["SQLite File<br/>data/fosolsathi.sqlite"]
        AILocal["Hybrid AI & Translator<br/>(AI_MODE=auto|local|cloud)"]
        Ollama["Local Ollama Server (127.0.0.1:11434)<br/>gemma4:e2b-it-q4_K_M (Offline Tools + Translation)"]
        GeminiOpt["Optional Gemini Cloud<br/>(gemini-2.5-flash)"]

        NextLocal --> DBLocal --> SQLite
        NextLocal --> AILocal
        AILocal -->|"Primary when local / fallback"| Ollama
        AILocal -.->|"When online + key set"| GeminiOpt
    end

    subgraph CloudMode["Deployed Vercel Cloud Mode (VERCEL=1, DATABASE_PROVIDER=postgres)"]
        direction TB
        NextVercel["Vercel Serverless Functions<br/>Next.js 15 Route Handlers"]
        DBCloud["Dual DB Adapter (src/server/core/db.ts)<br/>Provider: postgres"]
        Neon["Neon Serverless PostgreSQL<br/>neondb / schema: fosol_sathi"]
        AICloud["Cloud-Only AI & Transcriber<br/>(Never calls 127.0.0.1:11434)"]
        GeminiCloud["Google Gemini API<br/>(gemini-2.5-flash)<br/>AI Tools, Translation & Voice STT"]

        NextVercel --> DBCloud --> Neon
        NextVercel --> AICloud --> GeminiCloud
    end

    User -->|"Offline / Local Demo"| NextLocal
    User -->|"HTTPS / Live Deployment"| NextVercel
```

---

## 20. Database Schema & Relationships

Both SQLite and Neon PostgreSQL (`fosol_sathi` schema) share the exact 12-table relational model initialized by [`src/server/core/db.ts`](src/server/core/db.ts) and [`src/server/communication/schema.ts`](src/server/communication/schema.ts):

```mermaid
erDiagram
    users ||--o{ sessions : "authenticates"
    users ||--o{ inventory : "owns crops"
    users ||--o{ offers : "places bids"
    users ||--o{ demands : "publishes demand"
    users ||--o{ warehouses : "posts space"
    users ||--o{ messages : "sends/receives"
    inventory ||--o{ offers : "receives bids"
    inventory ||--o{ surplus : "reserves rescue qty"
    offers ||--o| orders : "converts to"
    surplus ||--o{ orders : "fulfilled via"
    orders ||--o| ratings : "rated once"
```

| Table | Purpose & Key Columns |
|---|---|
| `users` | `id`, `name`, `role` (`farmer`/`buyer`), `buyer_type`, `area`, `phone` (UNIQUE), `pin_hash`, `pin_salt`, `created_at` |
| `sessions` | `digest` (SHA-256 PK), `userId` (FK → `users`), `expiresAt` |
| `inventory` | `id`, `farmerId` (FK → `users`), `crop`, `quantityKg`, `costPerKg`, `harvestedAt`, `storage`, `condition`, `edibleConfirmed` |
| `offers` | `id`, `inventoryId` (FK → `inventory`), `buyerId` (FK → `users`), `offeredPricePerKg`, `maxQuantityKg`, `transportCost`, `storageCost`, `expiresAt`, `status` |
| `surplus` | `id`, `inventoryId` (FK → `inventory`), `farmerId` (FK → `users`), `quantityKg`, `pricePerKg`, `eligibility` (`edible`/`nonfood`), `expiresAt`, `status` |
| `orders` | `id`, `offerId` (UNIQUE FK → `offers`), `surplusId` (FK → `surplus`), `farmerId`, `buyerId`, `crop`, `quantityKg`, `pricePerKg`, `transportCost`, `storageCost`, `netProceeds`, `netProfit`, `status`, `createdAt`, `completedAt` |
| `demands` | `id`, `buyerId` (FK → `users`), `crop`, `quantityKg`, `committedKg` (nullable), `neededBy`, `market`, `createdAt` |
| `prices` | `id`, `crop`, `market`, `pricePerKg`, `kind` (`wholesale`/`retail`), `sourceType` (`demo`/`community`/`official`), `sourceLabel`, `observedAt`, `verified` |
| `warehouses` | `id`, `userId` (FK → `users`), `kind` (`seek`/`offer`), `area`, `storageType`, `capacityKg`, `rentBdt`, `period` (`day`/`month`), `description`, `availableFrom`, `availableUntil` |
| `ratings` | `id`, `orderId` (UNIQUE FK → `orders`), `farmerId`, `buyerId`, `stars` (`1..5`), `comment`, `createdAt` |
| `messages` | `id`, `sender_id`, `recipient_id`, `original_text`, `original_language`, `translated_text`, `translated_language`, `provider`, `reviewed`, `created_at` |
| `seeds` | `version` (PK; ensures idempotent single-time demo seeding without overwriting edits) |

---

## 21. API Endpoint Overview

All 23 Next.js Route Handlers under `src/app/api/` follow the uniform envelope `{ ok: true, data }` / `{ ok: false, error: { code, message } }`:

| Method(s) | Route | Auth / Role | Purpose |
|---|---|---|---|
| `POST` | `/api/auth/login` | Public | Verify phone + PIN (rate-limited), set HTTP-only `fs_session` cookie |
| `POST` | `/api/auth/register` | Public | Create farmer/buyer account + sign in |
| `POST` | `/api/auth/logout` | Any | Revoke current session digest and clear cookie |
| `GET` | `/api/auth/session` | Optional | Return current authenticated session + `dataMode` |
| `GET` | `/api/dashboard` | Authenticated | Role-tailored initial payload (with `freshnessSummary`, optional `?freshnessCategory=`) |
| `GET`, `POST` | `/api/inventory` | Auth / `farmer` (`POST`) | List stock (private cost stripped for buyers; supports `?freshnessCategory=`) / add lot |
| `PATCH` | `/api/inventory/[id]` | Owning `farmer` | Update storage, condition, edibility, cost, or quantity |
| `POST` | `/api/inventory/[id]/split` | Owning `farmer` | Atomically split part of sellable stock into a separate categorized lot |
| `GET`, `POST` | `/api/offers` | Auth / `buyer` (`POST`) | List ranked offers for farmer (`?inventoryId=&quantityKg=`) / buyer bids; place offer |
| `POST` | `/api/offers/[id]/accept` | Owning `farmer` | Atomically accept partial/full kg, recompute profit, create order |
| `GET`, `POST` | `/api/surplus` | Auth / `farmer` (`POST`) | List eligible surplus (role-filtered) / publish rescue listing |
| `POST` | `/api/surplus/[id]/accept` | Eligible `buyer` | Atomically reserve/purchase rescue listing and create order |
| `GET` | `/api/orders` | Authenticated | List orders scoped to farmer or buyer |
| `POST` | `/api/orders/[id]/complete` | Participating user | Mark order `completed` |
| `GET`, `POST` | `/api/demands` | Auth / `buyer` (`POST`) | List buyer demands & supply gaps / publish demand |
| `GET`, `POST` | `/api/prices` | Auth / Authenticated (`POST`) | List market prices / submit unverified community quote |
| `GET`, `POST` | `/api/warehouses` | Authenticated | List & post warehouse `seek`/`offer` notices |
| `GET`, `POST` | `/api/ratings` | Auth / Participating `buyer` (`POST`) | List farmer ratings / submit 1–5 star rating for completed order |
| `GET` | `/api/ai/status` | `farmer` | Check Ollama reachability, Gemini key presence, active models, and `localApp` flag |
| `POST` | `/api/ai/assist` | `farmer` | Bilingual (`bn`/`en`) agentic assistant with guardrails & tool calls |
| `GET`, `POST` | `/api/messages` | Authenticated | List peer messages & peer profiles / persist reviewed translated message |
| `POST` | `/api/messages/preview` | Authenticated | Preview translation with numeric preservation check (`gemini` / `ollama`) |
| `POST` | `/api/messages/transcribe` | Authenticated | Transcribe up to 5 MB audio note + produce target translation preview via Gemini |

---

## 22. Actual Project Folder Structure

```text
FosolSathi_Hackathon_Prompt_Pack_V2/
├── .env.example                      # Safe environment variable template (zero secrets)
├── .gitignore                        # Excludes .env*, SQLite files, backups & internal docs/brief + docs/progress
├── .vercelignore                     # Excludes local DBs, secrets, docs, scripts & tests from Vercel bundle
├── next.config.ts                    # serverExternalPackages: ["node:sqlite", "pg"]
├── package.json                      # Dependencies and scripts (dev, build, start, lint, typecheck, test:*)
├── tsconfig.json
├── public/
│   ├── hero-field.svg                # Original rural Bangladesh vector artwork
│   └── icon.svg
├── scripts/
│   └── migrate-sqlite-to-neon.ts     # Idempotent schema + synthetic demo migration to Neon fosol_sathi
├── tests/
│   ├── backend/                      # adapter, ai, auth, freshness, market, persistence, security, trade, vercel
│   ├── frontend/                     # profit-format.test.ts, i18n-freshness.test.ts
│   └── integration/                  # communication, messages-e2e, neon-dual-provider, offline-local-proof
└── src/
    ├── lib/
    │   ├── contracts.ts              # Shared TypeScript API, DB & UI contracts (v1.2)
    │   └── client/
    │       ├── api.ts                # Typed fetch wrapper
    │       ├── format.ts             # Locale-aware bn/en formatting, Asia/Dhaka dates, BDT, digits
    │       ├── freshness.ts          # Client freshness helpers & bucket summarizer
    │       ├── i18n.tsx              # LocaleProvider, useLocale(), useFmt()
    │       ├── profit.ts             # Client net-profit preview math matching server trade.ts
    │       ├── speech.ts             # Web Speech API Bengali/English wrapper
    │       ├── useDashboard.ts
    │       ├── useSession.ts
    │       └── messages/             # Synchronized bn.ts & en.ts dictionaries + interpolator
    ├── server/
    │   ├── core/                     # db.ts (SQLite + Postgres adapter), auth.ts, domain.ts, trade.ts, market.ts
    │   ├── ai/                       # assistant.ts (Ollama + Gemini router), tools.ts (6 Zod tools)
    │   └── communication/            # schema.ts, repository.ts, translator.ts, transcriber.ts
    ├── app/
    │   ├── globals.css, layout.tsx, locale-server.ts, page.tsx
    │   ├── login/page.tsx, register/page.tsx, farmer/page.tsx, buyer/page.tsx, messages/page.tsx
    │   └── api/                      # 23 REST endpoints (auth, dashboard, inventory, offers, surplus, orders, ai, messages...)
    └── components/
        ├── auth/                     # AuthFrame, LoginForm, RegisterForm
        ├── brand/                    # Logo
        ├── buyer/                    # BuyerDashboard, InventoryBrowse, OfferForm, SurplusBoard, MyOffers
        ├── communication/            # MessageCenter, VoiceRecorder, ttsHelper
        ├── farmer/                   # FarmerDashboard, InventoryList, InventoryForm, FreshnessDistributionChart,
        │                             # SplitLotModal, OfferComparison, AcceptOfferModal, SurplusForm, SurplusList, AssistantPanel
        ├── landing/                  # LandingNav, LandingContent, Reveal
        ├── market/                   # DemandPanel, PricesPanel, WarehouseBoard, OrdersPanel
        ├── shell/                    # AppShell, DashboardStates
        └── ui/                       # Badges, Button, Card, Field, FreshnessFilter, LanguageToggle, Modal, States, Toast, useAction
```

*(Internal hackathon prompt instructions and progress tracking logs remain excluded from version control via `.gitignore`.)*

---

## 23. Local Installation & Startup Instructions

### Prerequisites
- **Node.js 22+ or 24+** (with built-in `node:sqlite` support) and **npm**
- **Ollama** (optional, required for local offline AI & translation) with the quantized Gemma 4 model pulled:
  ```bash
  ollama pull gemma4:e2b-it-q4_K_M
  ```

### Setup & Run
1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Create environment configuration:**
   Copy `.env.example` to `.env.local` and fill in your values (never commit `.env.local`):
   ```bash
   cp .env.example .env.local
   ```
3. **Run development server (default SQLite at `data/fosolsathi.sqlite`):**
   ```bash
   npm run dev
   ```
4. **Or build and start the production server:**
   ```bash
   npm run build
   npm run start
   ```
5. Open **http://localhost:3000** in your browser.

---

## 24. Environment Variable Documentation

All values below use safe placeholders matching [`.env.example`](.env.example):

| Variable | Example / Allowed Values | Purpose |
|---|---|---|
| `GEMINI_API_KEY` | `<your-google-gemini-api-key>` | Server-side key for Gemini `2.5-flash` (AI assistant, translation, audio transcription). Never exposed to client bundles. |
| `GEMINI_MODEL` | `gemini-2.5-flash` | Gemini model ID used by `@google/genai`. |
| `DATABASE_PROVIDER` | `sqlite` (local default) \| `postgres` | Selects embedded SQLite or Neon PostgreSQL adapter. Defaults to `postgres` automatically if `VERCEL=1` and `DATABASE_URL` is set, otherwise `sqlite`. |
| `DATABASE_URL` | `postgresql://<user>:<password>@<neon-host>/<db>?sslmode=require` | Neon PostgreSQL connection string (used when `DATABASE_PROVIDER=postgres`). |
| `DATABASE_SCHEMA` | `fosol_sathi` | Isolated PostgreSQL schema used on every pooled client via `SET search_path` so existing `public` tables stay untouched. |
| `OLLAMA_BASE_URL` | `http://127.0.0.1:11434` | Local Ollama endpoint (local development only; never called when `VERCEL=1`). |
| `OLLAMA_MODEL` | `gemma4:e2b-it-q4_K_M` | Local Gemma 4 model tag for offline tool calling and translation. |
| `AI_MODE` | `auto` \| `local` \| `cloud` | Routing preference (`auto` prefers Gemini online with local Gemma fallback when running locally; set `cloud` on Vercel). |
| `DEMO_MODE` | `true` \| `false` | Enables synthetic hackathon seed data & Demo Data badges. |
| `DATABASE_PATH` | `data/fosolsathi.sqlite` | Optional custom path for the local SQLite database file. |

---

## 25. SQLite & Neon PostgreSQL Configuration

- **SQLite (Local / Offline Default):** Stores data in `data/fosolsathi.sqlite` using Node's native `node:sqlite`, enforcing foreign keys and atomic transactions. Automated tests run safely against `:memory:` databases without modifying `data/fosolsathi.sqlite`.
- **Neon PostgreSQL (`fosol_sathi` Schema):** Uses `pg.Pool` with `AsyncLocalStorage` transaction binding, translating `?` placeholders to `$1, $2, ...` and pinning every checked-out client to `fosol_sathi` (`CREATE SCHEMA IF NOT EXISTS fosol_sathi; SET search_path TO fosol_sathi, public`).
- **One-Command Safe Migration:** To populate a Neon database from local SQLite synthetic demo records (while excluding active `sessions` and preserving `public` untouched):
  ```bash
  node --env-file=.env.local --experimental-strip-types scripts/migrate-sqlite-to-neon.ts
  ```

---

## 26. Vercel Deployment Instructions & Live URL

### Live Application
- **Public Live URL:** _Pending final Vercel deployment — to be updated once published._
- **Local Verified Production Preview:** `http://localhost:3000` (verified with `next start`, SQLite, and hybrid Ollama + Gemini AI)

### Deploying to Vercel
1. Connect the GitHub repository (`https://github.com/Farhan32561/Fosol-Sathi.git`) in the **Vercel Dashboard**.
2. Keep root directory `./` and standard Next.js build settings (`npm run build`). `.vercelignore` automatically excludes `.env*`, `/data/`, `*.sqlite*`, `/docs/`, `/tests/`, `/scripts/`, and logs.
3. Configure **only** these Environment Variables in **Vercel Project → Settings → Environment Variables** (never set `OLLAMA_BASE_URL` on Vercel):

| Variable | Value on Vercel |
|---|---|
| `DATABASE_PROVIDER` | `postgres` |
| `DATABASE_URL` | `<your-neon-postgresql-connection-string>` |
| `DATABASE_SCHEMA` | `fosol_sathi` |
| `GEMINI_API_KEY` | `<your-google-gemini-api-key>` |
| `GEMINI_MODEL` | `gemini-2.5-flash` |
| `AI_MODE` | `cloud` |
| `DEMO_MODE` | `true` |

4. Deploy. `next.config.ts` marks `node:sqlite` and `pg` in `serverExternalPackages` for clean Node serverless bundling.

---

## 27. Synthetic Demo Account Credentials

All demo accounts are synthetic hackathon test profiles (`DEMO_MODE=true`) using PIN **`2468`**:

| Role | Buyer Type | Display Name | Phone | PIN | Primary Demo Use |
|---|---|---|---|---|---|
| **Farmer** | — | ডেমো কৃষক (রহিম উদ্দিন) | `01700000001` | `2468` | View 4 seeded lots, freshness chart, split lots, rank offers, accept `60 kg`, rescue `40 kg`, Farmer AI, messaging |
| **Buyer** | `wholesaler` | ডেমো পাইকারি ক্রেতা (করিম ট্রেডার্স) | `01700000002` | `2468` | Browse stock, submit wholesale bids, post demand & market prices, message farmer |
| **Buyer** | `restaurant` | ডেমো রেস্তোরাঁ ক্রেতা (ঢাকা কিচেন) | `01700000003` | `2468` | Filter & reserve **edible** surplus rescue listings, coordinate pickup |
| **Buyer** | `international` | ডেমো বিদেশি ক্রেতা (Global Fresh) | `01700000004` | `2468` | English buyer view + Bangla/Banglish → English message translation |
| **Buyer** | `retailer` | ডেমো খুচরা বিক্রেতা (সবুজ বাজার) | `01700000005` | `2468` | Secondary retail buyer account for competition & order flows |

*(Users can also register a brand-new `nonfood_recycler` or `processor` buyer on `/register` to test non-food recovery isolation.)*

---

## 28. Verified Testing Results

Every result below was directly observed on the final codebase prior to submission:

| Check / Suite | Scope & Environment | Exact Result |
|---|---|---|
| **TypeScript Check** | `npx tsc --noEmit --incremental false` | **Exit `0`** (`0` errors across all routes, components, tests & server modules) |
| **ESLint** | `npm run lint` | **Exit `0`** (`No ESLint warnings or errors`) |
| **Production Build** | `npm run build` (Next.js `15.5.31`) | **Exit `0`** (all **27/27** routes compiled & collected cleanly) |
| **Backend Tests (SQLite + Live Ollama)** | `DATABASE_PROVIDER=sqlite`, `TEST_OLLAMA=1`, `tests/backend/*.test.ts` | **22 passed, 0 failed, 0 skipped** (covers `adapter`, `ai` w/ live Gemma tool calls, `auth`, `freshness`, `market`, `persistence`, `security`, `trade`, `vercel`) |
| **Frontend Tests** | `tests/frontend/*.test.ts` (`profit-format`, `i18n-freshness`) | **9 passed, 0 failed, 0 skipped** (offers math, Bangla digit parsing, `bn`/`en` key parity, 5 freshness labels, formatting) |
| **Integration Tests (Local & Offline)** | `communication.test.ts`, `messages-e2e.test.ts`, `offline-local-proof.test.ts` | **5 passed, 0 failed, 0 skipped** (includes verified zero-external-HTTP-call proof with live Gemma 4) |
| **Neon PostgreSQL Dual-Provider Suite** | `DATABASE_PROVIDER=postgres` (`tests/backend/*.test.ts` + `neon-dual-provider.test.ts` against isolated temp schema) | **21 passed, 0 failed, 2 skipped** *(only the 2 opt-in `TEST_OLLAMA` local-inference tests skipped when running Neon suite without `TEST_OLLAMA=1`)* |
| **Live `VERCEL=1` + Neon + Gemini Cloud Smoke** | Isolated `fosol_sathi_test_deploy_*` schema (dropped after run) | **PASS**: `/api/dashboard` (`freshnessSummary`), `/api/inventory/[id]/split` (`201`), `/api/ai/status` (`localApp:false, ollamaAvailable:false, geminiConfigured:true`), `/api/ai/assist` (`bn` & `en` via `gemini`), `/api/messages/preview` (`gemini`), `0` localhost Ollama calls |
| **Neon Schema Integrity** | `information_schema` & `fosol_sathi` row-count verification | Only `fosol_sathi` and untouched empty `public` schema present; demo seed preserved (`users=6, inventory=4, offers=3, demands=3, prices=3, warehouses=2, messages=3, seeds=1, sessions=0`) |
| **Live Local Server Verification** | `http://localhost:3000` (`next start`, `sqlite`, `DEMO_MODE=true`) | HTTP `200` on `/`, `/login`, `/register`, `/farmer`, `/buyer`, `/messages`; `/api/ai/status` reports `ollamaAvailable: true, geminiConfigured: true`; live farmer & buyer login/dashboard/logout PASS |
| **Client Bundle Secret Scan** | `.next/static` (`51` files scanned) & `.env.example` | **`0` secret hits** (`GEMINI_API_KEY` and `DATABASE_URL` absent from client bundles and template) |

---

## 29. Security Measures & Data Privacy

- **Password / PIN Cryptography:** User PINs are hashed per-user with a unique 16-byte random salt via `scryptSync(..., 64)` and verified with constant-time comparison (`timingSafeEqual`).
- **Opaque Session Tokens:** Session cookies (`fs_session`) carry random 32-byte tokens (`HttpOnly; SameSite=Lax; Path=/`; `Secure` in production); only SHA-256 digests are stored in the `sessions` table and revoked server-side on logout.
- **Same-Origin Enforcement & Rate Limiting:** Mutating API requests check `Origin === url.origin` (`403` otherwise); login and translation preview endpoints enforce sliding-window rate limits (`429`).
- **Strict Role & Field Privacy:**
  - Farmer `costPerKg`, `netProceeds`, and `netProfit` are stripped on all buyer queries.
  - Farmer AI endpoints reject buyers (`403`); tool calls enforce inventory/offer ownership.
  - Messages are strictly isolated to `(sender_id, recipient_id)` participants.
  - Surplus reservations distinguish `edible` vs. `nonfood` buyer eligibility on both server and client.
- **Zero Secret Exposure:** `.env*`, `/data/`, `*.sqlite*`, and database backups are excluded in both `.gitignore` and `.vercelignore`; `0` secrets exist in `.env.example`, documentation, or compiled `.next/static` assets.

---

## 30. Future Development Roadmap

The items below are **planned future enhancements** and are explicitly **not** implemented in the current prototype:
- Live integration with Bangladesh Department of Agricultural Marketing (DAM) wholesale price APIs
- Verified logistics fleet matching and escrow payment rails (bKash / Nagad / bank settlement)
- SMS and USSD fallback channel for feature-phone farmers without smartphones
- Offline PWA IndexedDB mutation queue with automatic conflict-safe synchronization
- Local on-device Bangla speech-to-text (Whisper/MMS) so voice transcription works offline too
- Multi-photo harvest quality grading and regional dialect expansion (Sylheti, Chittagonian, Rangpuri)

---

## 31. Acknowledgements

Built during the **GDG Hackathon** using a coordinated multi-agent engineering workflow:
- **Google Antigravity:** Lead engineering, system integration, bilingual UI handoff completion, `/messages` & voice/TTS pipeline, and end-to-end verification
- **OpenAI Codex CLI:** Backend API routes, transactional trade & freshness logic, dual SQLite/PostgreSQL adapter, and hybrid AI tool orchestration
- **Anthropic Claude Code CLI:** Frontend design system, responsive mobile-first farmer & buyer UI components, and `bn`/`en` dictionary architecture
- **Core Platforms & Models:** Next.js 15, React, Tailwind CSS, Ollama with Google **Gemma 4 (`gemma4:e2b-it-q4_K_M`)**, Google **Gemini API (`gemini-2.5-flash`)**, **Neon** Serverless PostgreSQL, and **Vercel**
