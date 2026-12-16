export type ListingStatus = 'available' | 'pending' | 'sold' | 'draft' | 'archived';
export type VesselCondition = 'New' | 'Used' | 'Brokerage';
export type CurrencyCode = 'CAD' | 'USD';
export type TrailerFilterValue = 'all' | 'included' | 'excluded';
export type GridSortOption = 'featured' | 'price-asc' | 'price-desc' | 'year-desc' | 'length-desc';

export type WorkspaceView =
  | 'inventory'
  | 'grid'
  | 'editor'
  | 'preview'
  | 'seo-preview';

export interface BoatPhoto {
  id: string;
  url: string;
  alt: string;
  caption: string;
  width: number;
  height: number;
}

export interface KeySpecs {
  lengthFt: string;
  beamFt: string;
  draftFt: string;
  engineSummary: string;
  engineHours: string;
  fuelType: string;
  cabins: string;
  heads: string;
  hullMaterial: string;
  cruisingSpeedKnots: string;
  maxSpeedKnots: string;
}

export interface SpecItem {
  label: string;
  value: string;
}

export interface SpecGroup {
  id: string;
  category: string;
  items: SpecItem[];
}

export interface FinancingConfig {
  enabled: boolean;
  downPaymentPercent: number;
  interestRate: number;
  termYears: number;
  disclaimer: string;
}

export interface InquiryConfig {
  brokerName: string;
  brokerTitle: string;
  phone: string;
  smsPhone: string;
  email: string;
  formEndpoint: string;
  ctaHeading: string;
  defaultMessage: string;
  showScheduleViewing: boolean;
  showTradeInOption: boolean;
}

export interface SeoConfig {
  metaTitle: string;
  metaDescription: string;
  customTitleOverride: boolean;
  customDescriptionOverride: boolean;
  ogImageUrl: string;
}

export interface GridConfig {
  gridTitle: string;
  gridSubtitle: string;
  defaultCategory: string;
  defaultTrailerFilter: TrailerFilterValue;
  defaultSort: GridSortOption;
  showSoldBoats: boolean;
  showComingSoon: boolean;
  showSearchAndFilters: boolean;
  columnsDesktop: 2 | 3;
  linkTarget: '_self' | '_blank';
}

export interface BoatListing {
  id: string;
  ownerId: string;
  status: ListingStatus;
  title: string;
  year: number;
  make: string;
  model: string;
  boatClass: string;
  condition: VesselCondition;
  price: number;
  currency: CurrencyCode;
  priceDisplayNote: string;
  location: string;
  stockNumber: string;
  hullId: string;
  listingUrl: string;
  urlSlug: string;
  summary: string;
  description: string;
  ownershipHistory: string;
  virtualTourUrl: string;
  virtualTourLabel: string;
  youtubeVideoUrl: string;
  youtubeVideoLabel: string;
  showInGrid: boolean;
  gridOrder: number;
  featuredInGrid: boolean;
  trailerIncluded: boolean;
  gridBadge: string;
  photos: BoatPhoto[];
  highlights: string[];
  keySpecs: KeySpecs;
  specGroups: SpecGroup[];
  financing: FinancingConfig;
  inquiryConfig: InquiryConfig;
  seo: SeoConfig;
  relatedListingIds: string[];
  updatedAtIso?: string;
}

export interface BrokerageSettings {
  ownerId: string;
  brokerageName: string;
  siteBaseUrl: string;
  defaultBrokerName: string;
  defaultBrokerTitle: string;
  defaultPhone: string;
  defaultSmsPhone: string;
  defaultEmail: string;
  defaultFormEndpoint: string;
  gridConfig: GridConfig;
}

/**
 * PII-isolated public catalog projection for /publicCatalog/{listingId}.
 * Contains zero broker contact PII (no email, phone, or private endpoints).
 */
export interface PublicCatalogItem {
  id: string;
  ownerId: string;
  status: ListingStatus;
  title: string;
  year: number;
  make: string;
  model: string;
  boatClass: string;
  condition: VesselCondition;
  price: number;
  currency: CurrencyCode;
  priceDisplayNote: string;
  location: string;
  lengthFt: string;
  engineSummary: string;
  engineHours: string;
  listingUrl: string;
  primaryPhotoUrl: string;
  primaryPhotoAlt: string;
  hasVirtualTour: boolean;
  hasYoutubeVideo: boolean;
  showInGrid: boolean;
  gridOrder: number;
  featuredInGrid: boolean;
  trailerIncluded: boolean;
  gridBadge: string;
}

/**
 * PII-isolated public boat page projection for /publicPages/{listingId}.
 * Powers automatic live updates on individual Squarespace boat pages without exposing personal broker PII.
 */
export interface PublicPageItem {
  id: string;
  ownerId: string;
  isPublished: boolean;
  status: ListingStatus;
  title: string;
  year: number;
  make: string;
  model: string;
  boatClass: string;
  condition: VesselCondition;
  price: number;
  currency: CurrencyCode;
  priceDisplayNote: string;
  location: string;
  stockNumber: string;
  hullId: string;
  listingUrl: string;
  urlSlug: string;
  summary: string;
  description: string;
  ownershipHistory: string;
  virtualTourUrl: string;
  virtualTourLabel: string;
  youtubeVideoUrl: string;
  youtubeVideoLabel: string;
  showInGrid: boolean;
  gridOrder: number;
  featuredInGrid: boolean;
  trailerIncluded: boolean;
  gridBadge: string;
  photos: BoatPhoto[];
  highlights: string[];
  keySpecs: KeySpecs;
  specGroups: SpecGroup[];
  financing: FinancingConfig;
  publicInquiryMeta: {
    ctaHeading: string;
    defaultMessage: string;
    showScheduleViewing: boolean;
    showTradeInOption: boolean;
  };
  relatedListingIds: string[];
}

/**
 * PII-isolated public grid display settings for /publicSiteConfig/default.
 */
export interface PublicSiteConfig {
  id: string;
  ownerId: string;
  brokerageName: string;
  siteBaseUrl: string;
  gridConfig: GridConfig;
}

export const DEFAULT_GRID_CONFIG: GridConfig = {
  gridTitle: 'Current Boat Inventory',
  gridSubtitle: 'Explore curated brokerage, used, and new boats across Muskoka, Lake Simcoe, and Ontario.',
  defaultCategory: 'all',
  defaultTrailerFilter: 'all',
  defaultSort: 'featured',
  showSoldBoats: true,
  showComingSoon: true,
  showSearchAndFilters: true,
  columnsDesktop: 3,
  linkTarget: '_self',
};

export interface BoatImageTagOption {
  value: string;
  label: string;
  tone: 'black' | 'red';
}

export const BOAT_IMAGE_TAG_OPTIONS: readonly BoatImageTagOption[] = [
  { value: 'New Arrival', label: 'New Arrival', tone: 'black' },
  { value: 'Unique Buy', label: 'Unique Buy', tone: 'black' },
  { value: 'Great Value', label: 'Great Value', tone: 'black' },
  { value: 'New Price!', label: 'New Price!', tone: 'black' },
  { value: 'Sale Pending', label: 'Sale Pending', tone: 'red' },
  { value: 'Sold', label: 'Sold', tone: 'red' },
  { value: 'Coming Soon', label: 'Coming Soon', tone: 'black' },
] as const;

export function isRedImageTag(tag: string): boolean {
  const normalized = (tag || '').trim().toLowerCase();
  return normalized === 'sale pending' || normalized === 'sold';
}

/**
 * Volumetric & Regex bounds synchronized verbatim with firebase-blueprint.json & firestore.rules.
 */
export const BLUEPRINT_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  ID_MAX: 128,
  TITLE_MAX: 160,
  MAKE_MAX: 80,
  MODEL_MAX: 100,
  BOAT_CLASS_MAX: 80,
  PRICE_NOTE_MAX: 120,
  LOCATION_MAX: 140,
  STOCK_MAX: 40,
  HULL_ID_MAX: 40,
  LISTING_URL_MAX: 300,
  SLUG_MAX: 120,
  SUMMARY_MAX: 400,
  DESCRIPTION_MAX: 6000,
  OWNERSHIP_MAX: 3000,
  TOUR_URL_MAX: 400,
  TOUR_LABEL_MAX: 100,
  YOUTUBE_URL_MAX: 400,
  YOUTUBE_LABEL_MAX: 100,
  GRID_BADGE_MAX: 40,
  GRID_ORDER_MAX: 9999,
  PHOTOS_MAX: 24,
  HIGHLIGHTS_MAX: 20,
  HIGHLIGHT_ITEM_MAX: 240,
  SPEC_GROUPS_MAX: 12,
  RELATED_IDS_MAX: 6,
  BROKERAGE_NAME_MAX: 120,
  BASE_URL_MAX: 200,
  BROKER_NAME_MAX: 100,
  BROKER_TITLE_MAX: 100,
  PHONE_MAX: 40,
  EMAIL_MAX: 140,
  ENDPOINT_MAX: 300,
} as const;

export function clipString(value: string, max: number): string {
  return (value ?? '').trim().slice(0, max);
}

export function slugifyListing(year: number, make: string, model: string): string {
  const raw = `${year || ''} ${make || ''} ${model || ''}`.toLowerCase();
  const slug = raw
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, BLUEPRINT_LIMITS.SLUG_MAX);
  return slug || 'vessel-listing';
}

export function sanitizeDocumentId(raw: string): string {
  const cleaned = raw
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, BLUEPRINT_LIMITS.ID_MAX);
  return cleaned || `boat-${Date.now()}`;
}

export function extractYouTubeVideoId(url: string): string | null {
  const trimmed = (url ?? '').trim();
  if (!trimmed) return null;
  const match = trimmed.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/i
  );
  return match ? match[1] : null;
}

export function getYouTubeEmbedUrl(url: string): string | null {
  const id = extractYouTubeVideoId(url);
  return id ? `https://www.youtube-nocookie.com/embed/${id}?rel=0` : null;
}

export function formatCurrency(amount: number, currency: CurrencyCode = 'CAD'): string {
  if (!Number.isFinite(amount) || amount <= 0) {
    return 'Price on Request';
  }
  const formatted = new Intl.NumberFormat('en-CA', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
  return `${formatted} ${currency}`;
}

export function computeMonthlyPayment(
  price: number,
  downPaymentPercent: number,
  annualInterestRate: number,
  termYears: number
): number {
  if (!Number.isFinite(price) || price <= 0) return 0;
  const principal = Math.max(0, price * (1 - downPaymentPercent / 100));
  const months = Math.max(12, termYears * 12);
  const monthlyRate = annualInterestRate / 100 / 12;
  if (monthlyRate <= 0) return Math.round(principal / months);
  const factor = Math.pow(1 + monthlyRate, months);
  return Math.round((principal * monthlyRate * factor) / (factor - 1));
}

export function generateAutoSeoTitle(listing: BoatListing, brokerageName = 'Bentley Dockside Boat Sales'): string {
  const locationShort = listing.location.split('—')[0].trim();
  const base = `${listing.year} ${listing.make} ${listing.model} for Sale`;
  const withLocation = locationShort ? `${base} in ${locationShort}` : base;
  const full = `${withLocation} | ${brokerageName}`;
  if (full.length <= 65) return full;
  const compact = `${base} | Bentley Dockside`;
  return compact.slice(0, 68);
}

export function generateAutoSeoDescription(listing: BoatListing, brokerageName = 'Bentley Dockside Boat Sales'): string {
  const priceStr = listing.price > 0 ? formatCurrency(listing.price, listing.currency) : 'Price on request';
  const lengthStr = listing.keySpecs.lengthFt ? `${listing.keySpecs.lengthFt} ft` : '';
  const engineStr = listing.keySpecs.engineSummary ? `powered by ${listing.keySpecs.engineSummary}` : '';
  const locationStr = listing.location ? `Located in ${listing.location}.` : '';
  const parts = [
    `Explore this ${listing.condition.toLowerCase()} ${listing.year} ${listing.make} ${listing.model}`,
    lengthStr ? `(${lengthStr})` : '',
    engineStr,
    `listed at ${priceStr}.`,
    locationStr,
    `View full specs, photos & inquire with ${brokerageName}.`,
  ].filter(Boolean);
  const joined = parts.join(' ').replace(/\s+/g, ' ').trim();
  return joined.length <= 165 ? joined : `${joined.slice(0, 157).trim()}...`;
}

export function inferTrailerIncluded(listing: Pick<BoatListing, 'priceDisplayNote' | 'summary' | 'description' | 'highlights'>): boolean {
  const corpus = [
    listing.priceDisplayNote,
    listing.summary,
    listing.description,
    ...(listing.highlights || []),
  ]
    .join(' ')
    .toLowerCase();
  if (/no trailer|without trailer|trailer not included|boat only/i.test(corpus)) {
    return false;
  }
  return /\btrailer\b/i.test(corpus);
}

export function normalizeListing(raw: Partial<BoatListing> & { id: string }, fallbackIndex = 0): BoatListing {
  const base = raw as BoatListing;
  const inferredTrailer =
    typeof base.trailerIncluded === 'boolean'
      ? base.trailerIncluded
      : inferTrailerIncluded({
          priceDisplayNote: base.priceDisplayNote || '',
          summary: base.summary || '',
          description: base.description || '',
          highlights: base.highlights || [],
        });

  return {
    ...base,
    youtubeVideoUrl: base.youtubeVideoUrl ?? '',
    youtubeVideoLabel: base.youtubeVideoLabel ?? 'Video Walkthrough',
    showInGrid: typeof base.showInGrid === 'boolean' ? base.showInGrid : base.status !== 'archived',
    gridOrder:
      typeof base.gridOrder === 'number' && Number.isFinite(base.gridOrder)
        ? Math.max(0, Math.min(BLUEPRINT_LIMITS.GRID_ORDER_MAX, Math.round(base.gridOrder)))
        : fallbackIndex + 1,
    featuredInGrid: typeof base.featuredInGrid === 'boolean' ? base.featuredInGrid : false,
    trailerIncluded: inferredTrailer,
    gridBadge:
      typeof base.gridBadge === 'string'
        ? base.gridBadge
        : base.status === 'draft' && /coming soon/i.test(base.priceDisplayNote || '')
          ? 'Coming Soon'
          : '',
  };
}

export function sortListingsByGridOrder<T extends { featuredInGrid?: boolean; gridOrder?: number; year?: number }>(
  items: T[]
): T[] {
  return [...items].sort((a, b) => {
    const orderA = typeof a.gridOrder === 'number' ? a.gridOrder : 9999;
    const orderB = typeof b.gridOrder === 'number' ? b.gridOrder : 9999;
    if (orderA !== orderB) return orderA - orderB;
    return (b.year || 0) - (a.year || 0);
  });
}

export function sanitizeGridConfig(config?: Partial<GridConfig>): GridConfig {
  const merged = { ...DEFAULT_GRID_CONFIG, ...(config || {}) };
  return {
    gridTitle: clipString(merged.gridTitle || DEFAULT_GRID_CONFIG.gridTitle, 120) || DEFAULT_GRID_CONFIG.gridTitle,
    gridSubtitle: clipString(merged.gridSubtitle || '', 260),
    defaultCategory: clipString(merged.defaultCategory || 'all', 80) || 'all',
    defaultTrailerFilter:
      merged.defaultTrailerFilter === 'included' || merged.defaultTrailerFilter === 'excluded'
        ? merged.defaultTrailerFilter
        : 'all',
    defaultSort:
      merged.defaultSort === 'price-asc' ||
      merged.defaultSort === 'price-desc' ||
      merged.defaultSort === 'year-desc' ||
      merged.defaultSort === 'length-desc'
        ? merged.defaultSort
        : 'featured',
    showSoldBoats: Boolean(merged.showSoldBoats),
    showComingSoon: Boolean(merged.showComingSoon),
    showSearchAndFilters: Boolean(merged.showSearchAndFilters),
    columnsDesktop: merged.columnsDesktop === 2 ? 2 : 3,
    linkTarget: merged.linkTarget === '_blank' ? '_blank' : '_self',
  };
}

export function sanitizeListingPayload(listing: BoatListing, ownerId: string) {
  const safeId = sanitizeDocumentId(listing.id);
  const year = Math.min(2100, Math.max(1900, Math.round(Number(listing.year) || new Date().getFullYear())));
  const price = Math.min(500000000, Math.max(0, Math.round(Number(listing.price) || 0)));
  const gridOrder = Math.min(
    BLUEPRINT_LIMITS.GRID_ORDER_MAX,
    Math.max(0, Math.round(Number(listing.gridOrder) || 0))
  );

  return {
    id: safeId,
    ownerId: sanitizeDocumentId(ownerId),
    status: listing.status,
    title: clipString(listing.title || `${year} ${listing.make} ${listing.model}`, BLUEPRINT_LIMITS.TITLE_MAX) || 'Untitled Vessel',
    year,
    make: clipString(listing.make || 'Custom', BLUEPRINT_LIMITS.MAKE_MAX) || 'Custom',
    model: clipString(listing.model || 'Vessel', BLUEPRINT_LIMITS.MODEL_MAX) || 'Vessel',
    boatClass: clipString(listing.boatClass, BLUEPRINT_LIMITS.BOAT_CLASS_MAX),
    condition: listing.condition,
    price,
    currency: listing.currency,
    priceDisplayNote: clipString(listing.priceDisplayNote, BLUEPRINT_LIMITS.PRICE_NOTE_MAX),
    location: clipString(listing.location, BLUEPRINT_LIMITS.LOCATION_MAX),
    stockNumber: clipString(listing.stockNumber, BLUEPRINT_LIMITS.STOCK_MAX),
    hullId: clipString(listing.hullId, BLUEPRINT_LIMITS.HULL_ID_MAX),
    listingUrl: clipString(listing.listingUrl, BLUEPRINT_LIMITS.LISTING_URL_MAX),
    urlSlug: clipString(listing.urlSlug || slugifyListing(year, listing.make, listing.model), BLUEPRINT_LIMITS.SLUG_MAX),
    summary: clipString(listing.summary, BLUEPRINT_LIMITS.SUMMARY_MAX),
    description: clipString(listing.description, BLUEPRINT_LIMITS.DESCRIPTION_MAX),
    ownershipHistory: clipString(listing.ownershipHistory, BLUEPRINT_LIMITS.OWNERSHIP_MAX),
    virtualTourUrl: clipString(listing.virtualTourUrl, BLUEPRINT_LIMITS.TOUR_URL_MAX),
    virtualTourLabel: clipString(listing.virtualTourLabel, BLUEPRINT_LIMITS.TOUR_LABEL_MAX),
    youtubeVideoUrl: clipString(listing.youtubeVideoUrl, BLUEPRINT_LIMITS.YOUTUBE_URL_MAX),
    youtubeVideoLabel: clipString(listing.youtubeVideoLabel, BLUEPRINT_LIMITS.YOUTUBE_LABEL_MAX),
    showInGrid: Boolean(listing.showInGrid),
    gridOrder,
    featuredInGrid: Boolean(listing.featuredInGrid),
    trailerIncluded: Boolean(listing.trailerIncluded),
    gridBadge: clipString(listing.gridBadge, BLUEPRINT_LIMITS.GRID_BADGE_MAX),
    photos: listing.photos.slice(0, BLUEPRINT_LIMITS.PHOTOS_MAX).map((p, idx) => ({
      id: sanitizeDocumentId(p.id || `photo-${idx + 1}`),
      url: p.url.trim(),
      alt: clipString(p.alt, 220),
      caption: clipString(p.caption, 180),
      width: Number(p.width) || 1600,
      height: Number(p.height) || 900,
    })),
    highlights: listing.highlights
      .map((h) => clipString(h, BLUEPRINT_LIMITS.HIGHLIGHT_ITEM_MAX))
      .filter(Boolean)
      .slice(0, BLUEPRINT_LIMITS.HIGHLIGHTS_MAX),
    keySpecs: {
      lengthFt: clipString(listing.keySpecs.lengthFt, 40),
      beamFt: clipString(listing.keySpecs.beamFt, 40),
      draftFt: clipString(listing.keySpecs.draftFt, 40),
      engineSummary: clipString(listing.keySpecs.engineSummary, 100),
      engineHours: clipString(listing.keySpecs.engineHours, 40),
      fuelType: clipString(listing.keySpecs.fuelType, 40),
      cabins: clipString(listing.keySpecs.cabins, 30),
      heads: clipString(listing.keySpecs.heads, 30),
      hullMaterial: clipString(listing.keySpecs.hullMaterial, 60),
      cruisingSpeedKnots: clipString(listing.keySpecs.cruisingSpeedKnots, 30),
      maxSpeedKnots: clipString(listing.keySpecs.maxSpeedKnots, 30),
    },
    specGroups: listing.specGroups.slice(0, BLUEPRINT_LIMITS.SPEC_GROUPS_MAX).map((g, idx) => ({
      id: sanitizeDocumentId(g.id || `group-${idx + 1}`),
      category: clipString(g.category, 80),
      items: g.items.slice(0, 24).map((item) => ({
        label: clipString(item.label, 80),
        value: clipString(item.value, 180),
      })),
    })),
    financing: {
      enabled: Boolean(listing.financing.enabled),
      downPaymentPercent: Math.min(80, Math.max(0, Number(listing.financing.downPaymentPercent) || 20)),
      interestRate: Math.min(25, Math.max(0, Number(listing.financing.interestRate) || 7.49)),
      termYears: Math.min(30, Math.max(1, Number(listing.financing.termYears) || 15)),
      disclaimer: clipString(listing.financing.disclaimer, 320),
    },
    inquiryConfig: {
      brokerName: clipString(listing.inquiryConfig.brokerName, BLUEPRINT_LIMITS.BROKER_NAME_MAX),
      brokerTitle: clipString(listing.inquiryConfig.brokerTitle, BLUEPRINT_LIMITS.BROKER_TITLE_MAX),
      phone: clipString(listing.inquiryConfig.phone, BLUEPRINT_LIMITS.PHONE_MAX),
      smsPhone: clipString(listing.inquiryConfig.smsPhone, BLUEPRINT_LIMITS.PHONE_MAX),
      email: clipString(listing.inquiryConfig.email, BLUEPRINT_LIMITS.EMAIL_MAX),
      formEndpoint: clipString(listing.inquiryConfig.formEndpoint, BLUEPRINT_LIMITS.ENDPOINT_MAX),
      ctaHeading: clipString(listing.inquiryConfig.ctaHeading, 100),
      defaultMessage: clipString(listing.inquiryConfig.defaultMessage, 300),
      showScheduleViewing: Boolean(listing.inquiryConfig.showScheduleViewing),
      showTradeInOption: Boolean(listing.inquiryConfig.showTradeInOption),
    },
    seo: {
      metaTitle: clipString(listing.seo.metaTitle, 120),
      metaDescription: clipString(listing.seo.metaDescription, 260),
      customTitleOverride: Boolean(listing.seo.customTitleOverride),
      customDescriptionOverride: Boolean(listing.seo.customDescriptionOverride),
      ogImageUrl: clipString(listing.seo.ogImageUrl, 300),
    },
    relatedListingIds: listing.relatedListingIds
      .map((id) => sanitizeDocumentId(id))
      .filter((id) => id && id !== safeId)
      .slice(0, BLUEPRINT_LIMITS.RELATED_IDS_MAX),
  };
}

export function toPublicCatalogItem(
  listing: BoatListing,
  ownerId: string,
  baseUrl = 'https://www.bentleydockside.com'
): PublicCatalogItem {
  const safeId = sanitizeDocumentId(listing.id);
  const cleanBase = (baseUrl || 'https://www.bentleydockside.com').replace(/\/+$/, '');
  const year = Math.min(2100, Math.max(1900, Math.round(Number(listing.year) || new Date().getFullYear())));
  const price = Math.min(500000000, Math.max(0, Math.round(Number(listing.price) || 0)));
  const gridOrder = Math.min(
    BLUEPRINT_LIMITS.GRID_ORDER_MAX,
    Math.max(0, Math.round(Number(listing.gridOrder) || 0))
  );
  const primaryPhoto = listing.photos[0];
  const primaryUrl =
    primaryPhoto?.url && /^https?:\/\//i.test(primaryPhoto.url.trim())
      ? primaryPhoto.url.trim()
      : '';

  return {
    id: safeId,
    ownerId: sanitizeDocumentId(ownerId),
    status: listing.status,
    title: clipString(listing.title || `${year} ${listing.make} ${listing.model}`, BLUEPRINT_LIMITS.TITLE_MAX) || 'Untitled Vessel',
    year,
    make: clipString(listing.make || 'Custom', BLUEPRINT_LIMITS.MAKE_MAX) || 'Custom',
    model: clipString(listing.model || 'Vessel', BLUEPRINT_LIMITS.MODEL_MAX) || 'Vessel',
    boatClass: clipString(listing.boatClass, BLUEPRINT_LIMITS.BOAT_CLASS_MAX),
    condition: listing.condition,
    price,
    currency: listing.currency,
    priceDisplayNote: clipString(listing.priceDisplayNote, BLUEPRINT_LIMITS.PRICE_NOTE_MAX),
    location: clipString(listing.location, BLUEPRINT_LIMITS.LOCATION_MAX),
    lengthFt: clipString(listing.keySpecs.lengthFt, 40),
    engineSummary: clipString(listing.keySpecs.engineSummary, 100),
    engineHours: clipString(listing.keySpecs.engineHours, 40),
    listingUrl: clipString(
      listing.listingUrl.trim() || `${cleanBase}/${listing.urlSlug || safeId}`,
      BLUEPRINT_LIMITS.LISTING_URL_MAX
    ),
    primaryPhotoUrl: clipString(primaryUrl, 500),
    primaryPhotoAlt: clipString(primaryPhoto?.alt || listing.title, 220),
    hasVirtualTour: Boolean(listing.virtualTourUrl.trim()),
    hasYoutubeVideo: Boolean(extractYouTubeVideoId(listing.youtubeVideoUrl)),
    showInGrid: Boolean(listing.showInGrid) && listing.status !== 'archived',
    gridOrder,
    featuredInGrid: Boolean(listing.featuredInGrid),
    trailerIncluded: Boolean(listing.trailerIncluded),
    gridBadge: clipString(listing.gridBadge, BLUEPRINT_LIMITS.GRID_BADGE_MAX),
  };
}

export function sanitizeBrokerageSettingsPayload(settings: BrokerageSettings, ownerId: string) {
  return {
    ownerId: sanitizeDocumentId(ownerId),
    brokerageName: clipString(settings.brokerageName || 'Bentley Dockside Boat Sales', BLUEPRINT_LIMITS.BROKERAGE_NAME_MAX) || 'Bentley Dockside Boat Sales',
    siteBaseUrl: clipString(settings.siteBaseUrl, BLUEPRINT_LIMITS.BASE_URL_MAX),
    defaultBrokerName: clipString(settings.defaultBrokerName, BLUEPRINT_LIMITS.BROKER_NAME_MAX),
    defaultBrokerTitle: clipString(settings.defaultBrokerTitle, BLUEPRINT_LIMITS.BROKER_TITLE_MAX),
    defaultPhone: clipString(settings.defaultPhone, BLUEPRINT_LIMITS.PHONE_MAX),
    defaultSmsPhone: clipString(settings.defaultSmsPhone, BLUEPRINT_LIMITS.PHONE_MAX),
    defaultEmail: clipString(settings.defaultEmail, BLUEPRINT_LIMITS.EMAIL_MAX),
    defaultFormEndpoint: clipString(settings.defaultFormEndpoint, BLUEPRINT_LIMITS.ENDPOINT_MAX),
    gridConfig: sanitizeGridConfig(settings.gridConfig),
  };
}

export function toPublicPageItem(
  listing: BoatListing,
  ownerId: string,
  baseUrl = 'https://www.bentleydockside.com'
): PublicPageItem {
  const sanitized = sanitizeListingPayload(listing, ownerId);
  const cleanBase = (baseUrl || 'https://www.bentleydockside.com').replace(/\/+$/, '');
  const resolvedListingUrl =
    sanitized.listingUrl || `${cleanBase}/${sanitized.urlSlug || sanitized.id}`;

  return {
    id: sanitized.id,
    ownerId: sanitized.ownerId,
    isPublished: sanitized.status !== 'archived',
    status: sanitized.status,
    title: sanitized.title,
    year: sanitized.year,
    make: sanitized.make,
    model: sanitized.model,
    boatClass: sanitized.boatClass,
    condition: sanitized.condition,
    price: sanitized.price,
    currency: sanitized.currency,
    priceDisplayNote: sanitized.priceDisplayNote,
    location: sanitized.location,
    stockNumber: sanitized.stockNumber,
    hullId: sanitized.hullId,
    listingUrl: clipString(resolvedListingUrl, BLUEPRINT_LIMITS.LISTING_URL_MAX),
    urlSlug: sanitized.urlSlug,
    summary: sanitized.summary,
    description: sanitized.description,
    ownershipHistory: sanitized.ownershipHistory,
    virtualTourUrl: sanitized.virtualTourUrl,
    virtualTourLabel: sanitized.virtualTourLabel,
    youtubeVideoUrl: sanitized.youtubeVideoUrl,
    youtubeVideoLabel: sanitized.youtubeVideoLabel,
    showInGrid: sanitized.showInGrid,
    gridOrder: sanitized.gridOrder,
    featuredInGrid: sanitized.featuredInGrid,
    trailerIncluded: sanitized.trailerIncluded,
    gridBadge: sanitized.gridBadge,
    photos: sanitized.photos.filter((p) => /^https?:\/\//i.test(p.url)),
    highlights: sanitized.highlights,
    keySpecs: sanitized.keySpecs,
    specGroups: sanitized.specGroups,
    financing: sanitized.financing,
    publicInquiryMeta: {
      ctaHeading: sanitized.inquiryConfig.ctaHeading,
      defaultMessage: sanitized.inquiryConfig.defaultMessage,
      showScheduleViewing: sanitized.inquiryConfig.showScheduleViewing,
      showTradeInOption: sanitized.inquiryConfig.showTradeInOption,
    },
    relatedListingIds: sanitized.relatedListingIds,
  };
}

export function toPublicSiteConfig(
  settings: BrokerageSettings,
  ownerId: string
): PublicSiteConfig {
  return {
    id: 'default',
    ownerId: sanitizeDocumentId(ownerId),
    brokerageName:
      clipString(settings.brokerageName || 'Bentley Dockside Boat Sales', BLUEPRINT_LIMITS.BROKERAGE_NAME_MAX) ||
      'Bentley Dockside Boat Sales',
    siteBaseUrl: clipString(settings.siteBaseUrl, BLUEPRINT_LIMITS.BASE_URL_MAX),
    gridConfig: sanitizeGridConfig(settings.gridConfig),
  };
}
