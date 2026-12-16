import {
  BLUEPRINT_LIMITS,
  BOAT_IMAGE_TAG_OPTIONS,
  BoatListing,
  BoatPhoto,
  BrokerageSettings,
  CurrencyCode,
  KeySpecs,
  ListingStatus,
  SpecGroup,
  VesselCondition,
  clipString,
  slugifyListing,
} from '../types/listing';
import { PreparedAiAttachment } from './imageUpload';

export interface AiUploadedPhotoAction {
  attachmentId: string;
  classification: 'boat_photo' | 'document_screenshot';
  shouldAddToGallery: boolean;
  makePrimaryHero: boolean;
  caption: string;
  alt: string;
}

export interface AiExistingPhotoActions {
  setPrimaryPhotoId?: string;
  removePhotoIds?: string[];
  updates?: Array<{ id: string; caption: string; alt: string }>;
  newPhotoUrls?: Array<{ url: string; caption: string; alt: string }>;
}

export interface AiListingFieldsPatch {
  title?: string;
  year?: number;
  make?: string;
  model?: string;
  boatClass?: string;
  condition?: VesselCondition;
  status?: ListingStatus;
  price?: number;
  currency?: CurrencyCode;
  priceDisplayNote?: string;
  location?: string;
  stockNumber?: string;
  hullId?: string;
  urlSlug?: string;
  listingUrl?: string;
  summary?: string;
  description?: string;
  ownershipHistory?: string;
  virtualTourUrl?: string;
  virtualTourLabel?: string;
  youtubeVideoUrl?: string;
  youtubeVideoLabel?: string;
  trailerIncluded?: boolean;
  gridBadge?: string;
  showInGrid?: boolean;
  featuredInGrid?: boolean;
  highlights?: string[];
  highlightsMode?: 'replace' | 'append';
  keySpecs?: Partial<KeySpecs>;
  specGroups?: Array<{
    category: string;
    items: Array<{ label: string; value: string }>;
  }>;
  specGroupsMode?: 'replace' | 'merge';
  seoMetaTitle?: string;
  seoMetaDescription?: string;
}

export interface AiListingAssistantResponse {
  assistantMessage: string;
  changesSummary?: string[];
  fields?: AiListingFieldsPatch;
  uploadedPhotoActions?: AiUploadedPhotoAction[];
  existingPhotoActions?: AiExistingPhotoActions;
}

export interface SkippedAttachmentInfo {
  attachment: PreparedAiAttachment;
  caption: string;
  alt: string;
}

export interface AiApplyResult {
  nextListing: BoatListing;
  appliedLabels: string[];
  photosAdded: number;
  skippedScreenshots: SkippedAttachmentInfo[];
}

const VALID_CONDITIONS = new Set<VesselCondition>(['New', 'Used', 'Brokerage']);
const VALID_STATUSES = new Set<ListingStatus>(['available', 'pending', 'sold', 'draft']);
const VALID_CURRENCIES = new Set<CurrencyCode>(['CAD', 'USD']);
const VALID_BADGES = new Set<string>(['', ...BOAT_IMAGE_TAG_OPTIONS.map((o) => o.value)]);

export function isSafeHttpUrl(raw: string): boolean {
  const trimmed = (raw || '').trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isListingSparse(listing: BoatListing): boolean {
  const looksDefaultTitle =
    !listing.title.trim() ||
    /^(new boat|untitled|draft boat|new vessel)/i.test(listing.title.trim());
  const noSpecs = !listing.keySpecs.lengthFt.trim() && !listing.keySpecs.engineSummary.trim();
  const noDesc = listing.description.trim().length < 40;
  return (looksDefaultTitle && noDesc) || (listing.price <= 0 && noSpecs && noDesc);
}

/**
 * Strips heavy data:image/... strings so the LLM receives clean listing context without bloating payloads.
 */
export function buildCompactListingForAi(listing: BoatListing) {
  return {
    id: listing.id,
    status: listing.status,
    title: listing.title,
    year: listing.year,
    make: listing.make,
    model: listing.model,
    boatClass: listing.boatClass,
    condition: listing.condition,
    price: listing.price,
    currency: listing.currency,
    priceDisplayNote: listing.priceDisplayNote,
    location: listing.location,
    stockNumber: listing.stockNumber,
    hullId: listing.hullId,
    urlSlug: listing.urlSlug,
    listingUrl: listing.listingUrl,
    summary: listing.summary,
    description: listing.description,
    ownershipHistory: listing.ownershipHistory,
    virtualTourUrl: listing.virtualTourUrl,
    virtualTourLabel: listing.virtualTourLabel,
    youtubeVideoUrl: listing.youtubeVideoUrl,
    youtubeVideoLabel: listing.youtubeVideoLabel,
    showInGrid: listing.showInGrid,
    featuredInGrid: listing.featuredInGrid,
    trailerIncluded: listing.trailerIncluded,
    gridBadge: listing.gridBadge,
    highlights: listing.highlights,
    keySpecs: listing.keySpecs,
    specGroups: listing.specGroups,
    seo: {
      metaTitle: listing.seo.metaTitle,
      metaDescription: listing.seo.metaDescription,
      customTitleOverride: listing.seo.customTitleOverride,
      customDescriptionOverride: listing.seo.customDescriptionOverride,
    },
    photos: listing.photos.map((p, idx) => ({
      index: idx + 1,
      id: p.id,
      caption: p.caption,
      alt: p.alt,
      sourceType: p.url.startsWith('data:') ? 'uploaded-local-photo' : p.url,
    })),
  };
}

export function applyAiPatchToListing(
  listing: BoatListing,
  ai: AiListingAssistantResponse,
  attachments: PreparedAiAttachment[],
  settings?: BrokerageSettings
): AiApplyResult {
  const next: BoatListing = {
    ...listing,
    keySpecs: { ...listing.keySpecs },
    highlights: [...listing.highlights],
    specGroups: listing.specGroups.map((g) => ({ ...g, items: g.items.map((i) => ({ ...i })) })),
    photos: listing.photos.map((p) => ({ ...p })),
    seo: { ...listing.seo },
  };

  const appliedSet = new Set<string>();
  const f = ai.fields;

  if (f && typeof f === 'object') {
    if (typeof f.year === 'number' && Number.isFinite(f.year) && f.year >= 1900 && f.year <= 2100) {
      next.year = Math.round(f.year);
      appliedSet.add('Core Vessel Info');
    }
    if (typeof f.make === 'string' && f.make.trim()) {
      next.make = clipString(f.make, BLUEPRINT_LIMITS.MAKE_MAX);
      appliedSet.add('Core Vessel Info');
    }
    if (typeof f.model === 'string' && f.model.trim()) {
      next.model = clipString(f.model, BLUEPRINT_LIMITS.MODEL_MAX);
      appliedSet.add('Core Vessel Info');
    }
    if (typeof f.title === 'string' && f.title.trim()) {
      next.title = clipString(f.title, BLUEPRINT_LIMITS.TITLE_MAX);
      appliedSet.add('Core Vessel Info');
    } else if (
      appliedSet.has('Core Vessel Info') &&
      (!next.title.trim() || /^(new boat|untitled|new vessel)/i.test(next.title.trim()))
    ) {
      next.title = clipString(`${next.year} ${next.make} ${next.model}`, BLUEPRINT_LIMITS.TITLE_MAX);
    }

    if (typeof f.boatClass === 'string' && f.boatClass.trim()) {
      next.boatClass = clipString(f.boatClass, BLUEPRINT_LIMITS.BOAT_CLASS_MAX);
      appliedSet.add('Core Vessel Info');
    }
    if (f.condition && VALID_CONDITIONS.has(f.condition)) {
      next.condition = f.condition;
      appliedSet.add('Core Vessel Info');
    }
    if (f.status && VALID_STATUSES.has(f.status)) {
      next.status = f.status;
      appliedSet.add('Status & Pricing');
    }
    if (typeof f.price === 'number' && Number.isFinite(f.price) && f.price >= 0) {
      next.price = Math.min(500000000, Math.round(f.price));
      appliedSet.add('Status & Pricing');
    }
    if (f.currency && VALID_CURRENCIES.has(f.currency)) {
      next.currency = f.currency;
      appliedSet.add('Status & Pricing');
    }
    if (typeof f.priceDisplayNote === 'string') {
      next.priceDisplayNote = clipString(f.priceDisplayNote, BLUEPRINT_LIMITS.PRICE_NOTE_MAX);
      appliedSet.add('Status & Pricing');
    }
    if (typeof f.location === 'string' && f.location.trim()) {
      next.location = clipString(f.location, BLUEPRINT_LIMITS.LOCATION_MAX);
      appliedSet.add('Core Vessel Info');
    }
    if (typeof f.stockNumber === 'string' && f.stockNumber.trim()) {
      next.stockNumber = clipString(f.stockNumber, BLUEPRINT_LIMITS.STOCK_MAX);
      appliedSet.add('Core Vessel Info');
    }
    if (typeof f.hullId === 'string' && f.hullId.trim()) {
      next.hullId = clipString(f.hullId, BLUEPRINT_LIMITS.HULL_ID_MAX);
      appliedSet.add('Core Vessel Info');
    }

    if (typeof f.urlSlug === 'string' && f.urlSlug.trim()) {
      const cleanedSlug = f.urlSlug
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, BLUEPRINT_LIMITS.SLUG_MAX);
      if (cleanedSlug) {
        next.urlSlug = cleanedSlug;
        appliedSet.add('URL & SEO');
      }
    } else if (
      appliedSet.has('Core Vessel Info') &&
      (!next.urlSlug.trim() || /^(new-boat|new-vessel|vessel-listing|untitled)/i.test(next.urlSlug))
    ) {
      next.urlSlug = slugifyListing(next.year, next.make, next.model);
      if (settings?.siteBaseUrl && !next.listingUrl.trim()) {
        next.listingUrl = `${settings.siteBaseUrl.replace(/\/+$/, '')}/${next.urlSlug}`;
      }
    }

    if (typeof f.listingUrl === 'string' && isSafeHttpUrl(f.listingUrl)) {
      next.listingUrl = clipString(f.listingUrl, BLUEPRINT_LIMITS.LISTING_URL_MAX);
      appliedSet.add('URL & SEO');
    }

    if (typeof f.summary === 'string' && f.summary.trim()) {
      next.summary = clipString(f.summary, BLUEPRINT_LIMITS.SUMMARY_MAX);
      appliedSet.add('Description & Story');
    }
    if (typeof f.description === 'string' && f.description.trim()) {
      next.description = clipString(f.description, BLUEPRINT_LIMITS.DESCRIPTION_MAX);
      appliedSet.add('Description & Story');
    }
    if (typeof f.ownershipHistory === 'string' && f.ownershipHistory.trim()) {
      next.ownershipHistory = clipString(f.ownershipHistory, BLUEPRINT_LIMITS.OWNERSHIP_MAX);
      appliedSet.add('Description & Story');
    }

    if (typeof f.virtualTourUrl === 'string' && isSafeHttpUrl(f.virtualTourUrl)) {
      next.virtualTourUrl = clipString(f.virtualTourUrl, BLUEPRINT_LIMITS.TOUR_URL_MAX);
      appliedSet.add('360° Tour & Video');
    }
    if (typeof f.virtualTourLabel === 'string' && f.virtualTourLabel.trim()) {
      next.virtualTourLabel = clipString(f.virtualTourLabel, BLUEPRINT_LIMITS.TOUR_LABEL_MAX);
    }
    if (typeof f.youtubeVideoUrl === 'string' && isSafeHttpUrl(f.youtubeVideoUrl)) {
      next.youtubeVideoUrl = clipString(f.youtubeVideoUrl, BLUEPRINT_LIMITS.YOUTUBE_URL_MAX);
      appliedSet.add('360° Tour & Video');
    }
    if (typeof f.youtubeVideoLabel === 'string' && f.youtubeVideoLabel.trim()) {
      next.youtubeVideoLabel = clipString(f.youtubeVideoLabel, BLUEPRINT_LIMITS.YOUTUBE_LABEL_MAX);
    }

    if (typeof f.trailerIncluded === 'boolean') {
      next.trailerIncluded = f.trailerIncluded;
      appliedSet.add('Grid Controls');
    }
    if (typeof f.showInGrid === 'boolean') {
      next.showInGrid = f.showInGrid;
      appliedSet.add('Grid Controls');
    }
    if (typeof f.featuredInGrid === 'boolean') {
      next.featuredInGrid = f.featuredInGrid;
      appliedSet.add('Grid Controls');
    }
    if (typeof f.gridBadge === 'string') {
      const normalized = f.gridBadge.trim();
      const matchedOpt = BOAT_IMAGE_TAG_OPTIONS.find(
        (o) => o.value.toLowerCase() === normalized.toLowerCase()
      );
      const resolvedBadge = normalized === '' ? '' : matchedOpt ? matchedOpt.value : '';
      if (VALID_BADGES.has(resolvedBadge)) {
        next.gridBadge = resolvedBadge;
        appliedSet.add('Image Tag');
      }
    }

    if (Array.isArray(f.highlights) && f.highlights.length > 0) {
      const cleanedHighlights = f.highlights
        .map((h) => clipString(String(h || ''), BLUEPRINT_LIMITS.HIGHLIGHT_ITEM_MAX))
        .filter(Boolean);
      if (cleanedHighlights.length > 0) {
        if (f.highlightsMode === 'append' && next.highlights.length > 0) {
          const seen = new Set(next.highlights.map((h) => h.toLowerCase()));
          for (const h of cleanedHighlights) {
            if (!seen.has(h.toLowerCase()) && next.highlights.length < BLUEPRINT_LIMITS.HIGHLIGHTS_MAX) {
              next.highlights.push(h);
              seen.add(h.toLowerCase());
            }
          }
        } else {
          next.highlights = cleanedHighlights.slice(0, BLUEPRINT_LIMITS.HIGHLIGHTS_MAX);
        }
        appliedSet.add('Highlights');
      }
    }

    if (f.keySpecs && typeof f.keySpecs === 'object') {
      const specKeys: Array<keyof KeySpecs> = [
        'lengthFt',
        'beamFt',
        'draftFt',
        'engineSummary',
        'engineHours',
        'fuelType',
        'cabins',
        'heads',
        'hullMaterial',
        'cruisingSpeedKnots',
        'maxSpeedKnots',
      ];
      let updatedKeySpecsCount = 0;
      for (const k of specKeys) {
        const val = f.keySpecs[k];
        if (typeof val === 'string' && val.trim()) {
          const maxLen = k === 'engineSummary' ? 100 : k === 'hullMaterial' ? 60 : 40;
          next.keySpecs[k] = clipString(val, maxLen);
          updatedKeySpecsCount++;
        }
      }
      if (updatedKeySpecsCount > 0) {
        appliedSet.add(`${updatedKeySpecsCount} Key Specs`);
      }
    }

    if (Array.isArray(f.specGroups) && f.specGroups.length > 0) {
      const sanitizedGroups: SpecGroup[] = f.specGroups
        .map((g, gIdx) => ({
          id: `sg-ai-${Date.now()}-${gIdx}`,
          category: clipString(g.category || '', 80),
          items: (Array.isArray(g.items) ? g.items : [])
            .map((it) => ({
              label: clipString(it.label || '', 80),
              value: clipString(it.value || '', 180),
            }))
            .filter((it) => it.label && it.value)
            .slice(0, 24),
        }))
        .filter((g) => g.category && g.items.length > 0);

      if (sanitizedGroups.length > 0) {
        if (f.specGroupsMode === 'replace' || next.specGroups.length === 0) {
          next.specGroups = sanitizedGroups.slice(0, BLUEPRINT_LIMITS.SPEC_GROUPS_MAX);
        } else {
          for (const incomingGroup of sanitizedGroups) {
            const existingIdx = next.specGroups.findIndex(
              (eg) => eg.category.trim().toLowerCase() === incomingGroup.category.trim().toLowerCase()
            );
            if (existingIdx !== -1) {
              const target = next.specGroups[existingIdx];
              const updatedItems = [...target.items];
              for (const row of incomingGroup.items) {
                const rowIdx = updatedItems.findIndex(
                  (r) => r.label.trim().toLowerCase() === row.label.trim().toLowerCase()
                );
                if (rowIdx !== -1) {
                  updatedItems[rowIdx] = row;
                } else if (updatedItems.length < 24) {
                  updatedItems.push(row);
                }
              }
              next.specGroups[existingIdx] = { ...target, items: updatedItems };
            } else if (next.specGroups.length < BLUEPRINT_LIMITS.SPEC_GROUPS_MAX) {
              next.specGroups.push(incomingGroup);
            }
          }
        }
        appliedSet.add('Technical Spec Groups');
      }
    }

    if (typeof f.seoMetaTitle === 'string' && f.seoMetaTitle.trim()) {
      next.seo.metaTitle = clipString(f.seoMetaTitle, 120);
      next.seo.customTitleOverride = true;
      appliedSet.add('URL & SEO');
    }
    if (typeof f.seoMetaDescription === 'string' && f.seoMetaDescription.trim()) {
      next.seo.metaDescription = clipString(f.seoMetaDescription, 260);
      next.seo.customDescriptionOverride = true;
      appliedSet.add('URL & SEO');
    }
  }

  // Apply edits to existing gallery photos
  const existingActions = ai.existingPhotoActions;
  if (existingActions && typeof existingActions === 'object') {
    if (Array.isArray(existingActions.updates) && existingActions.updates.length > 0) {
      const updateMap = new Map(existingActions.updates.map((u) => [u.id, u]));
      let touched = false;
      next.photos = next.photos.map((photo) => {
        const u = updateMap.get(photo.id);
        if (!u) return photo;
        touched = true;
        return {
          ...photo,
          caption: typeof u.caption === 'string' && u.caption.trim() ? clipString(u.caption, 180) : photo.caption,
          alt: typeof u.alt === 'string' && u.alt.trim() ? clipString(u.alt, 220) : photo.alt,
        };
      });
      if (touched) appliedSet.add('Photo Alt & Captions');
    }

    if (Array.isArray(existingActions.removePhotoIds) && existingActions.removePhotoIds.length > 0) {
      const removeSet = new Set(existingActions.removePhotoIds);
      const before = next.photos.length;
      next.photos = next.photos.filter((p) => !removeSet.has(p.id));
      if (next.photos.length !== before) appliedSet.add('Gallery Updated');
    }

    if (typeof existingActions.setPrimaryPhotoId === 'string' && existingActions.setPrimaryPhotoId.trim()) {
      const idx = next.photos.findIndex((p) => p.id === existingActions.setPrimaryPhotoId);
      if (idx > 0) {
        const [hero] = next.photos.splice(idx, 1);
        next.photos.unshift(hero);
        appliedSet.add('Primary Photo Updated');
      }
    }

    if (Array.isArray(existingActions.newPhotoUrls) && existingActions.newPhotoUrls.length > 0) {
      const existingUrlSet = new Set(next.photos.map((p) => p.url));
      let urlAdded = 0;
      for (const item of existingActions.newPhotoUrls) {
        if (next.photos.length >= BLUEPRINT_LIMITS.PHOTOS_MAX) break;
        if (!item || !isSafeHttpUrl(item.url) || existingUrlSet.has(item.url.trim())) continue;
        next.photos.push({
          id: `ai-url-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          url: item.url.trim(),
          caption: clipString(item.caption || '', 180),
          alt: clipString(
            item.alt || `${next.year} ${next.make} ${next.model} – ${item.caption || 'Vessel view'}`,
            220
          ),
          width: 1600,
          height: 900,
        });
        existingUrlSet.add(item.url.trim());
        urlAdded++;
      }
      if (urlAdded > 0) appliedSet.add(`${urlAdded} Photo URL${urlAdded === 1 ? '' : 's'} Added`);
    }
  }

  // Handle newly uploaded image files classified by Gemini
  const imageAttachments = attachments.filter((a) => a.kind === 'image' && a.galleryDataUrl);
  const actionMap = new Map<string, AiUploadedPhotoAction>(
    (Array.isArray(ai.uploadedPhotoActions) ? ai.uploadedPhotoActions : []).map((act) => [
      act.attachmentId,
      act,
    ])
  );

  let photosAdded = 0;
  const skippedScreenshots: SkippedAttachmentInfo[] = [];
  const heroCandidates: BoatPhoto[] = [];
  const regularPhotos: BoatPhoto[] = [];

  for (const att of imageAttachments) {
    const action = actionMap.get(att.id);
    const cleanFileName = att.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim();
    const caption = clipString(action?.caption || cleanFileName || 'Vessel Photo', 180);
    const alt = clipString(
      action?.alt || `${next.year} ${next.make} ${next.model} – ${caption}`,
      220
    );

    const shouldAdd =
      att.galleryPreference === 'include'
        ? true
        : att.galleryPreference === 'reference-only'
          ? false
          : action
            ? Boolean(action.shouldAddToGallery)
            : true;

    if (!shouldAdd) {
      skippedScreenshots.push({ attachment: att, caption, alt });
      continue;
    }

    const photoObj: BoatPhoto = {
      id: `ai-upload-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      url: att.galleryDataUrl!,
      caption,
      alt,
      width: att.width || 1120,
      height: att.height || 750,
    };

    if (action?.makePrimaryHero && heroCandidates.length === 0) {
      heroCandidates.push(photoObj);
    } else {
      regularPhotos.push(photoObj);
    }
  }

  const remainingSlots = Math.max(0, BLUEPRINT_LIMITS.PHOTOS_MAX - next.photos.length);
  if (remainingSlots > 0 && (heroCandidates.length > 0 || regularPhotos.length > 0)) {
    const toInsert = [...heroCandidates, ...regularPhotos].slice(0, remainingSlots);
    const hadPhotosBefore = next.photos.length > 0;

    if (heroCandidates.length > 0 && (!hadPhotosBefore || ai.uploadedPhotoActions?.some((a) => a.makePrimaryHero))) {
      const [hero, ...rest] = toInsert;
      next.photos = [hero, ...next.photos, ...rest].slice(0, BLUEPRINT_LIMITS.PHOTOS_MAX);
    } else {
      next.photos = [...next.photos, ...toInsert].slice(0, BLUEPRINT_LIMITS.PHOTOS_MAX);
    }
    photosAdded = toInsert.length;
    appliedSet.add(`${photosAdded} Photo${photosAdded === 1 ? '' : 's'} Uploaded`);
  }

  return {
    nextListing: next,
    appliedLabels: Array.from(appliedSet),
    photosAdded,
    skippedScreenshots,
  };
}
