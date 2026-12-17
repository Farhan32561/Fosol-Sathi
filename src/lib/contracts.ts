/**
 * Frozen Shared API & Domain Contract v1 — ফসলসাথী (FosolSathi)
 * Owner: Antigravity (Lead). Additive changes only via docs/progress/HANDOFF.md.
 * Must stay strictly types/constants only (no server-only imports, safe for client & server).
 */

export type UserRole = "farmer" | "buyer";

export type BuyerType =
  | "wholesaler"
  | "retailer"
  | "restaurant"
  | "processor"
  | "nonfood_recycler"
  | "international"
  | "warehouse_provider";

export type UiLocale = "bn" | "en";
export type FreshnessCategory =
  | "fresh"
  | "sell_soon"
  | "urgent_sale"
  | "requires_inspection"
  | "nonfood_recovery";

export interface FreshnessBucket {
  category: FreshnessCategory;
  totalKg: number;
  availableKg: number;
  lotCount: number;
}

export type StorageType = "ambient" | "cool" | "cold";
export type ProduceCondition = "good" | "damaged" | "unknown";
export type RiskLevel = "low" | "medium" | "high" | "urgent" | "inspect";
export type OfferStatus = "open" | "accepted" | "expired";
export type OrderStatus = "accepted" | "completed";
export type PriceKind = "wholesale" | "retail";
export type PriceSourceType = "demo" | "community" | "official";
export type SurplusEligibility = "edible" | "nonfood";
export type SurplusStatus = "open" | "reserved" | "expired";
export type WarehouseKind = "seek" | "offer";
export type WarehousePeriod = "day" | "month";
export type MessageLanguage = "bn" | "en" | "banglish" | "mixed";
export type TargetLanguage = "bn" | "en";
export type TranslationProvider = "gemini" | "ollama" | "none";
export type AiMode = "auto" | "local" | "cloud";
export type AiProvider = "gemini" | "ollama" | "rules" | "none";
export type AiStatus = "ok" | "refused" | "unavailable";

// ---- Standard API Envelope ----

export interface ApiErrorBody {
  code: string;
  message: string;
  details?: unknown;
}

export type ApiResponse<T> =
  | { ok: true; data: T }
  | { ok: false; error: ApiErrorBody };

// ---- Core Domain Entities ----

export interface Session {
  userId: string;
  role: UserRole;
  name: string;
  buyerType?: BuyerType | string;
  area?: string;
}

export interface InventoryItem {
  id: string;
  farmerId: string;
  farmerName?: string;
  crop: string;
  quantityKg: number;
  /** Private to owning farmer; omitted (undefined) in buyer-facing responses */
  costPerKg?: number;
  harvestedAt: string;
  storage: StorageType;
  condition: ProduceCondition;
  edibleConfirmed: boolean;
  risk: RiskLevel;
  riskReason: string;
  riskReasonEn?: string;
  freshnessCategory?: FreshnessCategory;
  availableQuantityKg?: number;
}

export interface OfferItem {
  id: string;
  inventoryId: string;
  crop?: string;
  buyerId: string;
  buyerName: string;
  buyerType?: BuyerType | string;
  offeredPricePerKg: number;
  maxQuantityKg: number;
  transportCost: number;
  storageCost: number;
  expiresAt: string;
  status: OfferStatus;
  /** Private to owning farmer; omitted (undefined) in buyer-facing responses */
  netProfit?: number;
  /** Revenue minus transport & storage; omitted for buyer when private */
  netProceeds?: number;
  evaluatedQuantityKg: number;
  capacitySufficient?: boolean;
  assumptionsNote?: string;
}

export interface OrderItem {
  id: string;
  offerId?: string;
  surplusId?: string;
  farmerId: string;
  farmerName?: string;
  buyerId: string;
  buyerName?: string;
  crop: string;
  quantityKg: number;
  pricePerKg: number;
  transportCost?: number;
  storageCost?: number;
  netProceeds?: number;
  netProfit?: number;
  status: OrderStatus;
  createdAt: string;
  completedAt?: string;
  rated?: boolean;
}

export interface DemandItem {
  id: string;
  buyerId: string;
  buyerName: string;
  crop: string;
  quantityKg: number;
  committedKg?: number | null;
  neededBy: string;
  market: string;
  createdAt?: string;
}

export interface DemandInsight {
  crop: string;
  demandKg: number;
  committedKg: number | null;
  gapKg: number | null;
}

export interface PriceItem {
  id: string;
  crop: string;
  market: string;
  pricePerKg: number;
  kind: PriceKind;
  sourceType: PriceSourceType;
  sourceLabel: string;
  sourceUrl?: string;
  observedAt: string;
  verified: boolean;
}

export interface SurplusItem {
  id: string;
  inventoryId: string;
  farmerId: string;
  farmerName?: string;
  crop: string;
  quantityKg: number;
  pricePerKg: number;
  eligibility: SurplusEligibility;
  expiresAt: string;
  status: SurplusStatus;
  edibleConfirmed?: boolean;
  createdAt?: string;
}

export interface WarehouseItem {
  id: string;
  userId: string;
  userName?: string;
  userRole?: UserRole;
  kind: WarehouseKind;
  area: string;
  storageType: string;
  capacityKg: number;
  rentBdt: number;
  period: WarehousePeriod;
  description: string;
  availableFrom: string;
  availableUntil: string;
  createdAt?: string;
}

export interface RatingItem {
  id: string;
  orderId: string;
  farmerId: string;
  buyerId: string;
  buyerName?: string;
  stars: number;
  comment: string;
  createdAt: string;
}

export interface PublicProfile {
  id: string;
  name: string;
  role?: UserRole;
  buyerType?: BuyerType | string;
  area?: string;
}

export interface MessageItem {
  id: string;
  senderId: string;
  recipientId: string;
  originalText: string;
  originalLanguage: MessageLanguage;
  translatedText: string;
  translatedLanguage: TargetLanguage;
  provider: TranslationProvider;
  createdAt: string;
  reviewed: boolean;
}

export interface MessagePreview {
  originalText: string;
  originalLanguage: MessageLanguage;
  translatedText: string;
  translatedLanguage: TargetLanguage;
  provider: TranslationProvider;
  needsReview: true;
  warningBn?: string;
}

// ---- Dashboard & AI DTOs ----

export interface DashboardData {
  session: Session;
  inventory: InventoryItem[];
  offers: OfferItem[];
  orders: OrderItem[];
  demands: DemandItem[];
  prices: PriceItem[];
  surplus: SurplusItem[];
  warehouses: WarehouseItem[];
  ratings: RatingItem[];
  buyers: PublicProfile[];
  farmers?: PublicProfile[];
  demandInsights: DemandInsight[];
  freshnessSummary?: FreshnessBucket[];
  dataMode: "demo" | "live";
  asOf: string;
}

export interface AiToolResult {
  name: string;
  summary: string;
  data: unknown;
}

export interface SurplusDraft {
  inventoryId: string;
  quantityKg: number;
  pricePerKg: number;
  eligibility: SurplusEligibility;
  expiresAt: string;
}

export interface AiResult {
  answerBn: string;
  language?: UiLocale;
  provider: AiProvider;
  status: AiStatus;
  toolResults: AiToolResult[];
  dataAsOf: string;
  isDemo: boolean;
  draft?: SurplusDraft;
}

export interface AiStatusResponse {
  ollamaAvailable: boolean;
  geminiConfigured: boolean;
  mode: AiMode;
  model: string;
  geminiModel?: string;
  localApp: boolean;
}

// ---- Request Payloads ----

export interface LoginInput {
  phone: string;
  pin: string;
}

export interface RegisterInput {
  name: string;
  phone: string;
  pin: string;
  role: UserRole;
  buyerType?: BuyerType;
  area?: string;
}

export interface CreateInventoryInput {
  crop: string;
  quantityKg: number;
  costPerKg: number;
  harvestedAt: string;
  storage: StorageType;
  condition: ProduceCondition;
  edibleConfirmed: boolean;
}

export type UpdateInventoryInput = Partial<CreateInventoryInput>;

export interface SplitInventoryInput {
  quantityKg: number;
  condition: ProduceCondition;
  edibleConfirmed: boolean;
  storage?: StorageType;
}

export interface SplitInventoryResponse {
  source: InventoryItem;
  splitLot: InventoryItem;
}

export interface CreateOfferInput {
  inventoryId: string;
  offeredPricePerKg: number;
  maxQuantityKg: number;
  transportCost: number;
  storageCost: number;
  expiresAt: string;
}

export interface AcceptOfferInput {
  quantityKg: number;
}

export interface AcceptOfferResponse {
  order: OrderItem;
  inventory: InventoryItem;
}

export interface CreateDemandInput {
  crop: string;
  quantityKg: number;
  neededBy: string;
  market: string;
  committedKg?: number | null;
}

export interface CreatePriceInput {
  crop: string;
  market: string;
  pricePerKg: number;
  kind: PriceKind;
  observedAt: string;
}

export interface CreateSurplusInput {
  inventoryId: string;
  quantityKg: number;
  pricePerKg: number;
  eligibility: SurplusEligibility;
  expiresAt: string;
}

export interface AcceptSurplusInput {
  quantityKg: number;
}

export interface AcceptSurplusResponse {
  order: OrderItem;
  surplus: SurplusItem;
  inventory?: InventoryItem;
}

export interface CreateWarehouseInput {
  kind: WarehouseKind;
  area: string;
  storageType: string;
  capacityKg: number;
  rentBdt: number;
  period: WarehousePeriod;
  description: string;
  availableFrom: string;
  availableUntil: string;
}

export interface CreateRatingInput {
  orderId: string;
  stars: number;
  comment: string;
}

export interface AiAssistInput {
  message: string;
  mode?: AiMode;
  inventoryId?: string;
  language?: UiLocale;
}

export interface MessagePreviewInput {
  peerId: string;
  originalText: string;
  targetLanguage: TargetLanguage;
}

export interface SendMessageInput {
  peerId: string;
  originalText: string;
  originalLanguage: MessageLanguage;
  translatedText: string;
  translatedLanguage: TargetLanguage;
  provider: TranslationProvider;
  reviewed: true;
}

// ---- Frozen Seed Constants (Demo Mode Only) ----

export const DEMO_USER_IDS = {
  farmer: "f-demo",
  buyerWholesaler: "b-demo",
  buyerRetailer: "b-retail",
  buyerRestaurant: "b-restaurant",
  buyerExport: "b-export",
  buyerRecycler: "b-recycler",
} as const;

export const DEMO_CREDENTIALS = [
  {
    id: DEMO_USER_IDS.farmer,
    role: "farmer" as const,
    labelBn: "ডেমো কৃষক (রহিম উদ্দিন)",
    phone: "01700000001",
    pin: "2468",
  },
  {
    id: DEMO_USER_IDS.buyerWholesaler,
    role: "buyer" as const,
    buyerType: "wholesaler" as const,
    labelBn: "ডেমো পাইকারি ক্রেতা (করিম ট্রেডার্স)",
    phone: "01700000002",
    pin: "2468",
  },
  {
    id: DEMO_USER_IDS.buyerRestaurant,
    role: "buyer" as const,
    buyerType: "restaurant" as const,
    labelBn: "ডেমো রেস্তোরাঁ ক্রেতা (ঢাকা কিচেন)",
    phone: "01700000003",
    pin: "2468",
  },
  {
    id: DEMO_USER_IDS.buyerExport,
    role: "buyer" as const,
    buyerType: "international" as const,
    labelBn: "ডেমো বিদেশি ক্রেতা (Global Fresh)",
    phone: "01700000004",
    pin: "2468",
  },
] as const;

// ---- Cross-Lane Server DB Contract (types only) ----

export interface SqliteStatement {
  get<T = Record<string, unknown>>(...params: unknown[]): T | undefined;
  all<T = Record<string, unknown>>(...params: unknown[]): T[];
  run(...params: unknown[]): { changes: number | bigint; lastInsertRowid: number | bigint };
}

export interface SqliteDatabaseAdapter {
  exec(sql: string): void;
  prepare(sql: string): SqliteStatement;
  transaction?<T>(fn: () => T): T;
}

export type DatabaseProvider = "sqlite" | "postgres";

export interface AsyncStatement {
  get<T = Record<string, unknown>>(...params: unknown[]): Promise<T | undefined>;
  all<T = Record<string, unknown>>(...params: unknown[]): Promise<T[]>;
  run(...params: unknown[]): Promise<{ changes: number; lastInsertRowid?: number | bigint }>;
}

export interface AsyncDatabaseAdapter {
  readonly provider: DatabaseProvider;
  exec(sql: string): Promise<void>;
  prepare(sql: string): AsyncStatement;
  transaction<T>(fn: () => Promise<T>): Promise<T>;
  close?(): Promise<void>;
}
