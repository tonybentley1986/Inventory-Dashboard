import firebaseConfig from '../../firebase-applet-config.json';
import {
  BoatListing,
  BrokerageSettings,
  computeMonthlyPayment,
  formatCurrency,
  generateAutoSeoDescription,
  generateAutoSeoTitle,
  getYouTubeEmbedUrl,
  isRedImageTag,
} from '../types/listing';

export interface GeneratedSquarespaceBundle {
  seoTitle: string;
  seoDescription: string;
  canonicalUrl: string;
  jsonLdObject: Record<string, unknown>;
  jsonLdString: string;
  squarespaceCodeBlock: string;
  htmlByteSize: number;
  seoChecks: SeoAuditItem[];
}

export interface SeoAuditItem {
  id: string;
  label: string;
  status: 'pass' | 'warning';
  detail: string;
}

function escapeHtml(raw: string): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeJsonForScript(obj: unknown): string {
  return JSON.stringify(obj, null, 2).replace(/</g, '\\u003c');
}

function sanitizeTelHref(phone: string): string {
  const cleaned = phone.replace(/[^+\d]/g, '');
  return cleaned ? `tel:${cleaned}` : '#bds-inquiry-form';
}

function sanitizeSmsHref(phone: string, title: string): string {
  const cleaned = phone.replace(/[^+\d]/g, '');
  if (!cleaned) return '#bds-inquiry-form';
  const body = encodeURIComponent(`Hi, I'm interested in the ${title}.`);
  return `sms:${cleaned}?&body=${body}`;
}

function resolveAbsoluteUrl(url: string, baseUrl: string): string {
  const trimmed = (url ?? '').trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed) || /^data:image\//i.test(trimmed)) {
    return trimmed;
  }
  const cleanBase = (baseUrl || 'https://www.bentleydockside.com').replace(/\/+$/, '');
  const cleanPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `${cleanBase}${cleanPath}`;
}

function isSafeEmbedUrl(url: string): boolean {
  const trimmed = (url ?? '').trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function getSchemaAvailability(status: BoatListing['status']): string {
  switch (status) {
    case 'available':
      return 'https://schema.org/InStock';
    case 'pending':
      return 'https://schema.org/LimitedAvailability';
    case 'sold':
    case 'archived':
      return 'https://schema.org/SoldOut';
    default:
      return 'https://schema.org/PreOrder';
  }
}

function getStatusLabel(status: BoatListing['status']): string {
  switch (status) {
    case 'available':
      return 'Available';
    case 'pending':
      return 'Sale Pending';
    case 'sold':
      return 'Sold';
    case 'draft':
      return 'Draft';
    case 'archived':
      return 'Archived';
  }
}

const ICONS = {
  length: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.41 2.41 0 0 1 0-3.4l2.6-2.6a2.41 2.41 0 0 1 3.4 0Z"/><path d="m14.5 12.5 2-2"/><path d="m11.5 9.5 2-2"/><path d="m8.5 6.5 2-2"/><path d="m17.5 15.5 2-2"/></svg>`,
  beam: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3H5a2 2 0 0 0-2 2v14c0 1.1.9 2 2 2h3"/><path d="M16 3h3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-3"/><path d="M12 20v2"/><path d="M12 14v2"/><path d="M12 8v2"/><path d="M12 2v2"/><path d="M5 12h14"/></svg>`,
  engine: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1Z"/></svg>`,
  clock: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`,
  fuel: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 22h12"/><path d="M4 9h10"/><path d="M14 22V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v18"/><path d="M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 2 2a2 2 0 0 0 2-2V9.83a2 2 0 0 0-.59-1.42L18 5"/></svg>`,
  cabins: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 4v16"/><path d="M2 8h18a2 2 0 0 1 2 2v10"/><path d="M2 17h20"/><path d="M6 8v9"/></svg>`,
  hull: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/></svg>`,
  speed: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/></svg>`,
  phone: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>`,
  message: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`,
  expand: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>`,
  chevronLeft: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>`,
  chevronRight: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>`,
  chevronDown: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>`,
  close: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
};

export function generateSquarespaceBundle(
  listing: BoatListing,
  allListings: BoatListing[],
  settings: BrokerageSettings,
  options?: { resolveLocalImagesForPreview?: boolean }
): GeneratedSquarespaceBundle {
  const brokerageName = settings.brokerageName || 'Bentley Dockside Boat Sales';
  const baseUrl = (settings.siteBaseUrl || 'https://www.bentleydockside.com').replace(/\/+$/, '');
  const canonicalUrl =
    listing.listingUrl.trim() || `${baseUrl}/${listing.urlSlug || listing.id}`;

  const seoTitle =
    listing.seo.customTitleOverride && listing.seo.metaTitle.trim()
      ? listing.seo.metaTitle.trim()
      : generateAutoSeoTitle(listing, brokerageName);

  const seoDescription =
    listing.seo.customDescriptionOverride && listing.seo.metaDescription.trim()
      ? listing.seo.metaDescription.trim()
      : generateAutoSeoDescription(listing, brokerageName);

  const normalizedPhotos = listing.photos.map((photo, index) => {
    const resolvedUrl = options?.resolveLocalImagesForPreview
      ? photo.url
      : resolveAbsoluteUrl(photo.url, baseUrl);
    const descriptiveAlt =
      photo.alt.trim() ||
      `${listing.year} ${listing.make} ${listing.model} – View ${index + 1}${
        listing.location ? ` in ${listing.location}` : ''
      }`;
    return {
      ...photo,
      resolvedUrl,
      alt: descriptiveAlt,
    };
  });

  const relatedBoats = listing.relatedListingIds
    .map((id) => allListings.find((b) => b.id === id))
    .filter((b): b is BoatListing => Boolean(b && b.id !== listing.id))
    .slice(0, 3);

  const additionalProperties: Array<{ '@type': string; name: string; value: string }> = [
    listing.keySpecs.lengthFt ? { '@type': 'PropertyValue', name: 'Length Overall', value: `${listing.keySpecs.lengthFt} ft` } : null,
    listing.keySpecs.beamFt ? { '@type': 'PropertyValue', name: 'Beam', value: `${listing.keySpecs.beamFt} ft` } : null,
    listing.keySpecs.draftFt ? { '@type': 'PropertyValue', name: 'Draft', value: `${listing.keySpecs.draftFt} ft` } : null,
    listing.keySpecs.engineSummary ? { '@type': 'PropertyValue', name: 'Propulsion', value: listing.keySpecs.engineSummary } : null,
    listing.keySpecs.engineHours ? { '@type': 'PropertyValue', name: 'Engine Hours', value: listing.keySpecs.engineHours } : null,
    listing.keySpecs.fuelType ? { '@type': 'PropertyValue', name: 'Fuel Type', value: listing.keySpecs.fuelType } : null,
    listing.keySpecs.hullMaterial ? { '@type': 'PropertyValue', name: 'Hull Material', value: listing.keySpecs.hullMaterial } : null,
    listing.keySpecs.cabins ? { '@type': 'PropertyValue', name: 'Cabins', value: listing.keySpecs.cabins } : null,
    listing.location ? { '@type': 'PropertyValue', name: 'Location', value: listing.location } : null,
  ].filter((item): item is { '@type': string; name: string; value: string } => item !== null);

  const jsonLdObject: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: listing.title,
    description: listing.summary || seoDescription,
    sku: listing.stockNumber || listing.id,
    ...(listing.hullId ? { mpn: listing.hullId } : {}),
    category: listing.boatClass || 'Boat',
    brand: {
      '@type': 'Brand',
      name: listing.make,
    },
    model: listing.model,
    productionDate: String(listing.year),
    image: normalizedPhotos
      .map((p) => resolveAbsoluteUrl(p.url, baseUrl))
      .filter((u) => /^https?:\/\//i.test(u)),
    additionalProperty: additionalProperties,
    offers: {
      '@type': 'Offer',
      url: canonicalUrl,
      priceCurrency: listing.currency,
      ...(listing.price > 0 ? { price: String(listing.price) } : {}),
      availability: getSchemaAvailability(listing.status),
      itemCondition:
        listing.condition === 'New'
          ? 'https://schema.org/NewCondition'
          : 'https://schema.org/UsedCondition',
      seller: {
        '@type': 'Organization',
        name: brokerageName,
        url: baseUrl,
        ...(listing.inquiryConfig.phone ? { telephone: listing.inquiryConfig.phone } : {}),
        ...(listing.inquiryConfig.email ? { email: listing.inquiryConfig.email } : {}),
      },
    },
  };

  const jsonLdString = escapeJsonForScript(jsonLdObject);

  const rootDomId = `bds-listing-${listing.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const formattedPrice = formatCurrency(listing.price, listing.currency);
  const monthlyEstimate = computeMonthlyPayment(
    listing.price,
    listing.financing.downPaymentPercent,
    listing.financing.interestRate,
    listing.financing.termYears
  );

  const keySpecCards = [
    { icon: ICONS.length, label: 'Length', value: listing.keySpecs.lengthFt ? `${listing.keySpecs.lengthFt} ft` : '' },
    { icon: ICONS.beam, label: 'Beam', value: listing.keySpecs.beamFt ? `${listing.keySpecs.beamFt} ft` : '' },
    { icon: ICONS.engine, label: 'Power', value: listing.keySpecs.engineSummary },
    { icon: ICONS.clock, label: 'Engine Hours', value: listing.keySpecs.engineHours },
    { icon: ICONS.fuel, label: 'Fuel', value: listing.keySpecs.fuelType },
    { icon: ICONS.cabins, label: 'Cabins / Heads', value: listing.keySpecs.cabins ? `${listing.keySpecs.cabins}${listing.keySpecs.heads ? ` / ${listing.keySpecs.heads}` : ''}` : '' },
    { icon: ICONS.hull, label: 'Hull', value: listing.keySpecs.hullMaterial },
    { icon: ICONS.speed, label: 'Cruise / Max', value: listing.keySpecs.cruisingSpeedKnots ? `${listing.keySpecs.cruisingSpeedKnots}${listing.keySpecs.maxSpeedKnots ? ` / ${listing.keySpecs.maxSpeedKnots}` : ''}` : '' },
  ].filter((spec) => Boolean(spec.value));

  const primaryPhoto = normalizedPhotos[0];
  const heroTag = (listing.gridBadge || '').trim();
  const heroGalleryHtml = primaryPhoto
    ? `
      <div class="bds-gallery" data-bds-gallery>
        <div class="bds-stage">
          <img
            src="${escapeHtml(primaryPhoto.resolvedUrl)}"
            alt="${escapeHtml(primaryPhoto.alt)}"
            width="${primaryPhoto.width}"
            height="${primaryPhoto.height}"
            loading="eager"
            fetchpriority="high"
            decoding="async"
            class="bds-stage-img"
            data-bds-main-img
            itemprop="image"
          />
          <span data-bds-stage-tag-wrap>${
            heroTag
              ? `<span class="bds-stage-tag${isRedImageTag(heroTag) ? ' is-red' : ''}">${escapeHtml(heroTag)}</span>`
              : ''
          }</span>
          <button type="button" class="bds-nav-btn bds-nav-prev" data-bds-prev aria-label="Previous photo"${normalizedPhotos.length <= 1 ? ' style="display:none"' : ''}>${ICONS.chevronLeft}</button>
          <button type="button" class="bds-nav-btn bds-nav-next" data-bds-next aria-label="Next photo"${normalizedPhotos.length <= 1 ? ' style="display:none"' : ''}>${ICONS.chevronRight}</button>
          <div class="bds-stage-bar">
            <span class="bds-caption" data-bds-caption>${escapeHtml(primaryPhoto.caption || primaryPhoto.alt)}</span>
            <div class="bds-stage-actions">
              <span class="bds-counter" data-bds-counter>1 / ${normalizedPhotos.length}</span>
              <button type="button" class="bds-fullscreen-btn" data-bds-open-lightbox aria-label="Open full-screen photo gallery">${ICONS.expand}<span>Full Screen</span></button>
            </div>
          </div>
        </div>
        <div class="bds-thumbs" role="list" aria-label="Vessel gallery thumbnails" data-bds-thumbs${normalizedPhotos.length <= 1 ? ' style="display:none"' : ''}>
                ${normalizedPhotos
                  .map(
                    (photo, idx) => `
                  <button
                    type="button"
                    class="bds-thumb${idx === 0 ? ' is-active' : ''}"
                    data-bds-thumb="${idx}"
                    data-src="${escapeHtml(photo.resolvedUrl)}"
                    data-alt="${escapeHtml(photo.alt)}"
                    data-caption="${escapeHtml(photo.caption || photo.alt)}"
                    aria-label="View photo ${idx + 1}: ${escapeHtml(photo.caption || photo.alt)}"
                    aria-current="${idx === 0 ? 'true' : 'false'}"
                  >
                    <img
                      src="${escapeHtml(photo.resolvedUrl)}"
                      alt="${escapeHtml(photo.alt)}"
                      width="320"
                      height="180"
                      loading="lazy"
                      decoding="async"
                    />
                  </button>`
                  )
                  .join('')}
              </div>
      </div>`
    : `
      <div class="bds-gallery-empty">
        <p>Vessel photography coming soon. Contact ${escapeHtml(brokerageName)} for an advance photo portfolio.</p>
      </div>`;

  const descriptionParagraphs = listing.description
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${escapeHtml(p).replace(/\n/g, '<br />')}</p>`)
    .join('\n          ');

  const ownershipParagraphs = listing.ownershipHistory
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${escapeHtml(p).replace(/\n/g, '<br />')}</p>`)
    .join('\n          ');

  const highlightsHtml =
    listing.highlights.length > 0
      ? `
        <div class="bds-highlights">
          <h3 class="bds-subheading">Notable Equipment &amp; Highlights</h3>
          <ul class="bds-highlight-list">
            ${listing.highlights.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}
          </ul>
        </div>`
      : '';

  const specGroupsHtml =
    listing.specGroups.some((g) => g.items.some((i) => i.label && i.value))
      ? `
      <section class="bds-section" id="bds-specs" aria-labelledby="bds-specs-heading">
        <div class="bds-section-head">
          <h2 id="bds-specs-heading" class="bds-section-title">Technical Specifications</h2>
          <button type="button" class="bds-text-btn" data-bds-toggle-all-specs>Expand all</button>
        </div>
        <div class="bds-accordion">
          ${listing.specGroups
            .filter((g) => g.category && g.items.some((i) => i.label && i.value))
            .map(
              (group, idx) => `
            <details class="bds-spec-group"${idx === 0 ? ' open' : ''}>
              <summary class="bds-spec-summary">
                <span>${escapeHtml(group.category)}</span>
                <span class="bds-spec-chevron">${ICONS.chevronDown}</span>
              </summary>
              <dl class="bds-spec-dl">
                ${group.items
                  .filter((item) => item.label && item.value)
                  .map(
                    (item) => `
                  <div class="bds-spec-row">
                    <dt>${escapeHtml(item.label)}</dt>
                    <dd>${escapeHtml(item.value)}</dd>
                  </div>`
                  )
                  .join('')}
              </dl>
            </details>`
            )
            .join('')}
        </div>
      </section>`
      : '';

  const virtualTourHtml = isSafeEmbedUrl(listing.virtualTourUrl)
    ? `
      <section class="bds-section" id="bds-virtual-tour" aria-labelledby="bds-tour-heading">
        <div class="bds-section-head">
          <h2 id="bds-tour-heading" class="bds-section-title">${escapeHtml(
            listing.virtualTourLabel || 'Interactive 360° CloudPano Tour'
          )}</h2>
          <a href="${escapeHtml(listing.virtualTourUrl)}" target="_blank" rel="noopener noreferrer" class="bds-text-link">Open 360° tour</a>
        </div>
        <div class="bds-tour-frame">
          <iframe
            src="${escapeHtml(listing.virtualTourUrl)}"
            title="${escapeHtml(`${listing.title} ${listing.virtualTourLabel || '360° Virtual Tour'}`)}"
            loading="lazy"
            allow="fullscreen; vr; xr-spatial-tracking; gyroscope; accelerometer"
            allowfullscreen
            referrerpolicy="no-referrer-when-downgrade"
          ></iframe>
        </div>
      </section>`
    : '';

  const youtubeEmbedUrl = getYouTubeEmbedUrl(listing.youtubeVideoUrl || '');
  const youtubeVideoHtml = youtubeEmbedUrl
    ? `
      <section class="bds-section" id="bds-video" aria-labelledby="bds-video-heading">
        <div class="bds-section-head">
          <h2 id="bds-video-heading" class="bds-section-title">${escapeHtml(
            listing.youtubeVideoLabel || 'Video Walkthrough'
          )}</h2>
          <a href="${escapeHtml(listing.youtubeVideoUrl)}" target="_blank" rel="noopener noreferrer" class="bds-text-link">Watch on YouTube</a>
        </div>
        <div class="bds-tour-frame">
          <iframe
            src="${escapeHtml(youtubeEmbedUrl)}"
            title="${escapeHtml(`${listing.title} ${listing.youtubeVideoLabel || 'Video Walkthrough'}`)}"
            loading="lazy"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowfullscreen
            referrerpolicy="strict-origin-when-cross-origin"
          ></iframe>
        </div>
      </section>`
    : '';

  const financingHtml =
    listing.financing.enabled && listing.price > 0
      ? `
      <section class="bds-section" id="bds-financing" aria-labelledby="bds-financing-heading">
        <h2 id="bds-financing-heading" class="bds-section-title">Marine Financing Estimator</h2>
        <div class="bds-finance-box" data-bds-finance data-price="${listing.price}" data-currency="${escapeHtml(listing.currency)}">
          <div class="bds-finance-inputs">
            <label class="bds-field">
              <span class="bds-field-label">Down Payment (<strong data-bds-down-label>${listing.financing.downPaymentPercent}%</strong>)</span>
              <input type="range" min="10" max="50" step="5" value="${listing.financing.downPaymentPercent}" data-bds-down />
            </label>
            <label class="bds-field">
              <span class="bds-field-label">Interest Rate (APR %)</span>
              <input type="number" min="1" max="20" step="0.25" value="${listing.financing.interestRate}" data-bds-rate />
            </label>
            <label class="bds-field">
              <span class="bds-field-label">Amortization Term</span>
              <select data-bds-term>
                ${[5, 10, 15, 20]
                  .map(
                    (yr) =>
                      `<option value="${yr}"${yr === listing.financing.termYears ? ' selected' : ''}>${yr} Years</option>`
                  )
                  .join('')}
              </select>
            </label>
          </div>
          <div class="bds-finance-output">
            <span class="bds-finance-kicker">Estimated Monthly Payment</span>
            <p class="bds-finance-amount" data-bds-monthly>${escapeHtml(
              formatCurrency(monthlyEstimate, listing.currency)
            )}<span>/mo</span></p>
            <p class="bds-finance-meta" data-bds-principal>Based on ${escapeHtml(
              formatCurrency(Math.round(listing.price * (1 - listing.financing.downPaymentPercent / 100)), listing.currency)
            )} financed</p>
          </div>
        </div>
        <p class="bds-disclaimer" data-bds-disclaimer${!listing.financing.disclaimer ? ' style="display:none"' : ''}>${escapeHtml(listing.financing.disclaimer)}</p>
      </section>`
      : '';

  const formActionAttr = isSafeEmbedUrl(listing.inquiryConfig.formEndpoint)
    ? `action="${escapeHtml(listing.inquiryConfig.formEndpoint)}" method="POST"`
    : `action="mailto:${escapeHtml(listing.inquiryConfig.email || settings.defaultEmail)}" method="POST" enctype="text/plain"`;

  const inquiryFormHtml = `
      <section class="bds-section" id="bds-inquiry-form" aria-labelledby="bds-inquiry-heading">
        <h2 id="bds-inquiry-heading" class="bds-section-title" data-bds-inquiry-heading>${escapeHtml(
          listing.inquiryConfig.ctaHeading || 'Inquire About This Vessel'
        )}</h2>
        <p class="bds-section-sub">Connect directly with ${escapeHtml(
          listing.inquiryConfig.brokerName || brokerageName
        )} for full survey documentation, sea-trial scheduling, or trade-in valuation.</p>
        <form class="bds-form" ${formActionAttr} data-bds-form data-endpoint="${escapeHtml(
          listing.inquiryConfig.formEndpoint || ''
        )}" data-email="${escapeHtml(listing.inquiryConfig.email || settings.defaultEmail)}" data-vessel="${escapeHtml(
          listing.title
        )}">
          <input type="hidden" name="vessel" value="${escapeHtml(listing.title)}" />
          <input type="hidden" name="stock_number" value="${escapeHtml(listing.stockNumber)}" />
          <input type="hidden" name="listing_url" value="${escapeHtml(canonicalUrl)}" />
          <div class="bds-form-grid">
            <label class="bds-field">
              <span class="bds-field-label">Full Name *</span>
              <input type="text" name="name" required autocomplete="name" placeholder="Jordan Taylor" />
            </label>
            <label class="bds-field">
              <span class="bds-field-label">Email Address *</span>
              <input type="email" name="email" required autocomplete="email" placeholder="jordan@example.com" />
            </label>
            <label class="bds-field">
              <span class="bds-field-label">Phone Number</span>
              <input type="tel" name="phone" autocomplete="tel" placeholder="+1 (705) 555-0100" />
            </label>
            ${
              listing.inquiryConfig.showScheduleViewing
                ? `<label class="bds-field">
                    <span class="bds-field-label">Preferred Viewing Date</span>
                    <input type="date" name="preferred_date" />
                  </label>`
                : ''
            }
          </div>
          <label class="bds-field">
            <span class="bds-field-label">Message</span>
            <textarea name="message" rows="4">${escapeHtml(
              listing.inquiryConfig.defaultMessage ||
                `I would like more information about the ${listing.title}.`
            )}</textarea>
          </label>
          ${
            listing.inquiryConfig.showTradeInOption
              ? `<label class="bds-checkbox">
                  <input type="checkbox" name="has_trade_in" value="Yes" />
                  <span>I have a current vessel to discuss for trade-in or brokerage</span>
                </label>`
              : ''
          }
          <div class="bds-form-actions">
            <button type="submit" class="bds-btn bds-btn-primary">Send Vessel Inquiry</button>
            <span class="bds-form-status" data-bds-form-status role="status" aria-live="polite"></span>
          </div>
        </form>
      </section>`;

  const relatedBoatsHtml =
    relatedBoats.length > 0
      ? `
      <section class="bds-related" aria-labelledby="bds-related-heading">
        <h2 id="bds-related-heading" class="bds-section-title">Similar Vessels from ${escapeHtml(brokerageName)}</h2>
        <div class="bds-related-grid">
          ${relatedBoats
            .map((boat) => {
              const boatHref =
                boat.listingUrl.trim() || `${baseUrl}/${boat.urlSlug || boat.id}`;
              const boatImg = boat.photos[0]
                ? options?.resolveLocalImagesForPreview
                  ? boat.photos[0].url
                  : resolveAbsoluteUrl(boat.photos[0].url, baseUrl)
                : '';
              const boatAlt =
                boat.photos[0]?.alt || `${boat.year} ${boat.make} ${boat.model} for sale`;
              return `
            <a href="${escapeHtml(boatHref)}" class="bds-related-card">
              <div class="bds-related-media">
                ${
                  boatImg
                    ? `<img src="${escapeHtml(boatImg)}" alt="${escapeHtml(
                        boatAlt
                      )}" width="800" height="600" loading="lazy" decoding="async" />`
                    : `<div class="bds-related-fallback">${escapeHtml(boat.make)}</div>`
                }
              </div>
              <div class="bds-related-body">
                <p class="bds-related-meta">${escapeHtml(
                  [boat.boatClass, boat.keySpecs.lengthFt ? `${boat.keySpecs.lengthFt} ft` : '', boat.location.split('—')[0].trim()]
                    .filter(Boolean)
                    .join(' · ')
                )}</p>
                <h3 class="bds-related-title">${escapeHtml(boat.title)}</h3>
                <p class="bds-related-price">${escapeHtml(formatCurrency(boat.price, boat.currency))}</p>
              </div>
            </a>`;
            })
            .join('')}
        </div>
      </section>`
      : '';

  const scopedCss = `
body:not(.sqs-edit-mode-active) .fluid-engine:has(> .fe-block:only-child #${rootDomId}) {
  grid-template-rows: auto !important;
  min-height: 0 !important;
}
body:not(.sqs-edit-mode-active) .fluid-engine > .fe-block:only-child:has(#${rootDomId}) {
  grid-row: 1 / -1 !important;
}
#${rootDomId}.bds-root, #${rootDomId}.bds-root *, #${rootDomId}.bds-root *::before, #${rootDomId}.bds-root *::after {
  box-sizing: border-box;
}
#${rootDomId}.bds-root {
  --bds-bg: #ffffff;
  --bds-surface: #f6f6f5;
  --bds-border: #e4e4e2;
  --bds-ink: #141416;
  --bds-muted: #55575e;
  --bds-subtle: #767880;
  --bds-radius: 8px;
  position: relative;
  display: block;
  width: 100%;
  font-family: "DM Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  color: var(--bds-ink);
  background: var(--bds-bg);
  max-width: 1280px;
  margin: 0 auto;
  padding: 24px 20px 88px;
  line-height: 1.6;
  text-align: left;
  -webkit-font-smoothing: antialiased;
}
#${rootDomId}.bds-root img {
  position: static !important;
  top: auto !important;
  right: auto !important;
  bottom: auto !important;
  left: auto !important;
  min-width: 0 !important;
  min-height: 0 !important;
  max-width: 100% !important;
  max-height: none !important;
  margin: 0 !important;
  padding: 0 !important;
  border: 0 !important;
  transform: none !important;
}
#${rootDomId}.bds-root button {
  appearance: none;
  -webkit-appearance: none;
  font-family: inherit;
}
#${rootDomId}.bds-root svg {
  display: inline-block;
  flex-shrink: 0;
  vertical-align: middle;
}
#${rootDomId} h1, #${rootDomId} h2, #${rootDomId} h3 {
  font-family: "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  color: var(--bds-ink);
  margin: 0;
  letter-spacing: -0.02em;
  text-transform: none;
  font-style: normal;
}
#${rootDomId} .bds-header {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: flex-end;
  gap: 16px;
  padding-bottom: 20px;
  border-bottom: 1px solid var(--bds-border);
  margin-bottom: 24px;
}
#${rootDomId} .bds-kicker {
  font-size: 13px;
  color: var(--bds-muted);
  margin: 0 0 6px;
}
#${rootDomId} .bds-title {
  font-size: clamp(1.75rem, 3vw, 2.5rem);
  font-weight: 700;
  line-height: 1.15;
  text-wrap: balance;
}
#${rootDomId} .bds-header-price {
  text-align: right;
  font-variant-numeric: tabular-nums;
}
#${rootDomId} .bds-header-price strong {
  display: block;
  font-size: 1.5rem;
  font-weight: 700;
  font-family: "Plus Jakarta Sans", sans-serif;
}
#${rootDomId} .bds-header-price span {
  font-size: 13px;
  color: var(--bds-muted);
}
#${rootDomId} .bds-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 360px;
  gap: 40px;
  align-items: start;
}
#${rootDomId} .bds-main {
  min-width: 0;
}
#${rootDomId} .bds-gallery {
  margin-bottom: 32px;
}
#${rootDomId} .bds-stage {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 9;
  background: #ececeb;
  border-radius: var(--bds-radius);
  overflow: hidden;
  contain: layout style;
}
#${rootDomId} .bds-stage-img {
  position: absolute !important;
  inset: 0 !important;
  display: block !important;
  width: 100% !important;
  height: 100% !important;
  min-width: 0 !important;
  min-height: 0 !important;
  max-width: 100% !important;
  max-height: 100% !important;
  object-fit: cover !important;
  z-index: 1;
}
#${rootDomId} .bds-stage-tag {
  position: absolute;
  top: 14px;
  left: 14px;
  z-index: 3;
  padding: 5px 12px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.01em;
  background: #141416;
  color: #ffffff;
  pointer-events: none;
}
#${rootDomId} .bds-stage-tag.is-red {
  background: #dc2626;
}
#${rootDomId} .bds-nav-btn {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  z-index: 3;
  width: 42px;
  height: 42px;
  padding: 0;
  border-radius: 50%;
  border: 1px solid rgba(255,255,255,0.22);
  background: rgba(20,20,22,0.72);
  color: #fff;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background-color 150ms ease;
}
#${rootDomId} .bds-nav-btn:hover { background: #141416; }
#${rootDomId} .bds-nav-prev { left: 14px; }
#${rootDomId} .bds-nav-next { right: 14px; }
#${rootDomId} .bds-stage-bar {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 2;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding: 24px 16px 12px;
  background: linear-gradient(to top, rgba(20,20,22,0.82), rgba(20,20,22,0.35) 60%, transparent);
  color: #fff;
  font-size: 13px;
}
#${rootDomId} .bds-caption {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
#${rootDomId} .bds-stage-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}
#${rootDomId} .bds-counter {
  font-variant-numeric: tabular-nums;
  font-size: 12px;
  opacity: 0.9;
}
#${rootDomId} .bds-fullscreen-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 6px;
  border: 1px solid rgba(255,255,255,0.3);
  background: rgba(20,20,22,0.68);
  color: #fff;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
}
#${rootDomId} .bds-fullscreen-btn:hover { background: #141416; }
#${rootDomId} .bds-thumbs {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(112px, 1fr));
  gap: 10px;
  margin-top: 12px;
}
#${rootDomId} .bds-thumb {
  position: relative;
  display: block;
  width: 100%;
  padding: 0;
  border: 2px solid transparent;
  border-radius: 6px;
  overflow: hidden;
  background: var(--bds-surface);
  aspect-ratio: 16 / 9;
  cursor: pointer;
  opacity: 0.72;
  transition: opacity 150ms ease, border-color 150ms ease;
}
#${rootDomId} .bds-thumb:hover, #${rootDomId} .bds-thumb.is-active {
  opacity: 1;
  border-color: var(--bds-ink);
}
#${rootDomId} .bds-thumb img {
  position: absolute !important;
  inset: 0 !important;
  display: block !important;
  width: 100% !important;
  height: 100% !important;
  min-width: 0 !important;
  min-height: 0 !important;
  max-width: 100% !important;
  max-height: 100% !important;
  object-fit: cover !important;
}
#${rootDomId} .bds-gallery-empty {
  aspect-ratio: 16 / 9;
  border: 1px solid var(--bds-border);
  border-radius: var(--bds-radius);
  background: var(--bds-surface);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  text-align: center;
  color: var(--bds-muted);
  margin-bottom: 32px;
}
#${rootDomId} .bds-key-specs {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 1px;
  background: var(--bds-border);
  border: 1px solid var(--bds-border);
  border-radius: var(--bds-radius);
  overflow: hidden;
  margin-bottom: 40px;
}
#${rootDomId} .bds-key-spec {
  background: var(--bds-bg);
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
#${rootDomId} .bds-key-spec-head {
  display: flex;
  align-items: center;
  gap: 7px;
  color: var(--bds-subtle);
  font-size: 12px;
}
#${rootDomId} .bds-key-spec-val {
  font-size: 14px;
  font-weight: 600;
  color: var(--bds-ink);
  font-variant-numeric: tabular-nums;
}
#${rootDomId} .bds-section {
  padding-top: 32px;
  margin-top: 32px;
  border-top: 1px solid var(--bds-border);
}
#${rootDomId} .bds-section-first {
  padding-top: 0;
  margin-top: 0;
  border-top: none;
}
#${rootDomId} .bds-section-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  margin-bottom: 18px;
}
#${rootDomId} .bds-section-title {
  font-size: 1.35rem;
  font-weight: 700;
  margin-bottom: 14px;
}
#${rootDomId} .bds-section-head .bds-section-title {
  margin-bottom: 0;
}
#${rootDomId} .bds-section-sub {
  font-size: 15px;
  color: var(--bds-muted);
  margin: 0 0 20px;
  max-width: 66ch;
}
#${rootDomId} .bds-prose {
  font-size: 15.5px;
  line-height: 1.7;
  color: #27282d;
  max-width: 68ch;
}
#${rootDomId} .bds-prose p {
  margin: 0 0 14px;
}
#${rootDomId} .bds-prose p:last-child {
  margin-bottom: 0;
}
#${rootDomId} .bds-lead {
  font-size: 17px;
  color: var(--bds-ink);
  font-weight: 500;
  line-height: 1.55;
  margin: 0 0 18px;
  max-width: 68ch;
}
#${rootDomId} .bds-subheading {
  font-size: 1rem;
  font-weight: 600;
  margin: 24px 0 12px;
}
#${rootDomId} .bds-highlight-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 24px;
}
#${rootDomId} .bds-highlight-list li {
  position: relative;
  padding-left: 16px;
  font-size: 14.5px;
  color: #27282d;
}
#${rootDomId} .bds-highlight-list li::before {
  content: "";
  position: absolute;
  left: 0;
  top: 10px;
  width: 6px;
  height: 1.5px;
  background: var(--bds-ink);
}
#${rootDomId} .bds-text-btn, #${rootDomId} .bds-text-link {
  background: none;
  border: none;
  padding: 0;
  font-size: 13px;
  font-weight: 500;
  color: var(--bds-ink);
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
}
#${rootDomId} .bds-accordion {
  border-top: 1px solid var(--bds-border);
}
#${rootDomId} .bds-spec-group {
  border-bottom: 1px solid var(--bds-border);
}
#${rootDomId} .bds-spec-summary {
  list-style: none;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 0;
  font-family: "Plus Jakarta Sans", sans-serif;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
}
#${rootDomId} .bds-spec-summary::-webkit-details-marker { display: none; }
#${rootDomId} .bds-spec-chevron {
  transition: transform 160ms ease;
  display: inline-flex;
  color: var(--bds-muted);
}
#${rootDomId} .bds-spec-group[open] .bds-spec-chevron {
  transform: rotate(180deg);
}
#${rootDomId} .bds-spec-dl {
  margin: 0 0 18px;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 28px;
}
#${rootDomId} .bds-spec-row {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 0;
  border-bottom: 1px solid #f0f0ee;
  font-size: 14px;
}
#${rootDomId} .bds-spec-row dt {
  color: var(--bds-muted);
  margin: 0;
}
#${rootDomId} .bds-spec-row dd {
  margin: 0;
  text-align: right;
  font-weight: 500;
  color: var(--bds-ink);
  font-variant-numeric: tabular-nums;
}
#${rootDomId} .bds-tour-frame {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 9;
  border-radius: var(--bds-radius);
  overflow: hidden;
  border: 1px solid var(--bds-border);
  background: var(--bds-surface);
  contain: layout style;
}
#${rootDomId} .bds-tour-frame iframe {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  border: 0;
}
#${rootDomId} .bds-finance-box {
  display: grid;
  grid-template-columns: minmax(0, 1.3fr) minmax(220px, 0.9fr);
  gap: 24px;
  background: var(--bds-surface);
  border: 1px solid var(--bds-border);
  border-radius: var(--bds-radius);
  padding: 24px;
  align-items: center;
}
#${rootDomId} .bds-finance-inputs {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
#${rootDomId} .bds-finance-inputs .bds-field:first-child {
  grid-column: 1 / -1;
}
#${rootDomId} .bds-finance-output {
  background: var(--bds-bg);
  border: 1px solid var(--bds-border);
  border-radius: 6px;
  padding: 20px;
}
#${rootDomId} .bds-finance-kicker {
  display: block;
  font-size: 12px;
  color: var(--bds-muted);
  margin-bottom: 6px;
}
#${rootDomId} .bds-finance-amount {
  margin: 0;
  font-family: "Plus Jakarta Sans", sans-serif;
  font-size: 1.75rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
#${rootDomId} .bds-finance-amount span {
  font-size: 14px;
  font-weight: 500;
  color: var(--bds-muted);
}
#${rootDomId} .bds-finance-meta {
  margin: 6px 0 0;
  font-size: 12.5px;
  color: var(--bds-muted);
  font-variant-numeric: tabular-nums;
}
#${rootDomId} .bds-disclaimer {
  font-size: 12px;
  color: var(--bds-subtle);
  margin: 12px 0 0;
  max-width: 72ch;
}
#${rootDomId} .bds-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
#${rootDomId} .bds-form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
#${rootDomId} .bds-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
#${rootDomId} .bds-field-label {
  font-size: 13px;
  font-weight: 500;
  color: var(--bds-ink);
}
#${rootDomId} input[type="text"],
#${rootDomId} input[type="email"],
#${rootDomId} input[type="tel"],
#${rootDomId} input[type="date"],
#${rootDomId} input[type="number"],
#${rootDomId} select,
#${rootDomId} textarea {
  width: 100%;
  padding: 11px 13px;
  font: inherit;
  font-size: 14.5px;
  color: var(--bds-ink);
  background: var(--bds-bg);
  border: 1px solid #d5d5d2;
  border-radius: 6px;
  transition: border-color 150ms ease;
}
#${rootDomId} input:focus, #${rootDomId} select:focus, #${rootDomId} textarea:focus {
  outline: 2px solid #141416;
  outline-offset: 1px;
  border-color: #141416;
}
#${rootDomId} input[type="range"] {
  accent-color: #141416;
  width: 100%;
}
#${rootDomId} .bds-checkbox {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 14px;
  color: var(--bds-muted);
  cursor: pointer;
}
#${rootDomId} .bds-form-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 14px;
}
#${rootDomId} .bds-form-status {
  font-size: 13.5px;
  color: var(--bds-muted);
}
#${rootDomId} .bds-sidebar {
  position: sticky;
  top: 96px;
  min-width: 0;
}
#${rootDomId} .bds-panel {
  background: var(--bds-bg);
  border: 1px solid var(--bds-border);
  border-radius: var(--bds-radius);
  padding: 24px;
}
#${rootDomId} .bds-panel-status {
  font-size: 12.5px;
  color: var(--bds-muted);
  margin: 0 0 8px;
}
#${rootDomId} .bds-panel-price {
  font-family: "Plus Jakarta Sans", sans-serif;
  font-size: 1.9rem;
  font-weight: 700;
  line-height: 1.15;
  margin: 0;
  font-variant-numeric: tabular-nums;
}
#${rootDomId} .bds-panel-note {
  font-size: 13px;
  color: var(--bds-muted);
  margin: 6px 0 0;
}
#${rootDomId} .bds-panel-est {
  font-size: 13px;
  color: var(--bds-ink);
  margin: 12px 0 0;
  padding-top: 12px;
  border-top: 1px solid var(--bds-border);
  font-variant-numeric: tabular-nums;
}
#${rootDomId} .bds-panel-actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 20px;
}
#${rootDomId} .bds-panel-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}
#${rootDomId} .bds-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 44px;
  padding: 10px 18px;
  border-radius: 6px;
  font-size: 14px;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 150ms ease, color 150ms ease, border-color 150ms ease;
}
#${rootDomId} .bds-btn-primary,
#${rootDomId} a.bds-btn-primary {
  background: var(--bds-ink);
  color: #ffffff;
  border: 1px solid var(--bds-ink);
}
#${rootDomId} .bds-btn-primary:hover,
#${rootDomId} a.bds-btn-primary:hover {
  background: #2b2c31;
  color: #ffffff;
}
#${rootDomId} .bds-btn-secondary,
#${rootDomId} a.bds-btn-secondary {
  background: var(--bds-bg);
  color: var(--bds-ink);
  border: 1px solid #d1d1ce;
}
#${rootDomId} .bds-btn-secondary:hover,
#${rootDomId} a.bds-btn-secondary:hover {
  background: var(--bds-surface);
  border-color: var(--bds-ink);
  color: var(--bds-ink);
}
#${rootDomId} .bds-panel-facts {
  margin: 20px 0 0;
  padding: 16px 0 0;
  border-top: 1px solid var(--bds-border);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
#${rootDomId} .bds-panel-fact {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  font-size: 13px;
}
#${rootDomId} .bds-panel-fact dt { color: var(--bds-muted); }
#${rootDomId} .bds-panel-fact dd { margin: 0; font-weight: 500; text-align: right; font-variant-numeric: tabular-nums; }
#${rootDomId} .bds-broker {
  margin-top: 18px;
  padding-top: 16px;
  border-top: 1px solid var(--bds-border);
  font-size: 13px;
}
#${rootDomId} .bds-broker strong {
  display: block;
  font-size: 14px;
  color: var(--bds-ink);
}
#${rootDomId} .bds-broker span {
  color: var(--bds-muted);
}
#${rootDomId} .bds-related {
  margin-top: 56px;
  padding-top: 36px;
  border-top: 1px solid var(--bds-border);
}
#${rootDomId} .bds-related-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 24px;
  margin-top: 18px;
}
#${rootDomId} .bds-related-card {
  display: flex;
  flex-direction: column;
  text-decoration: none;
  color: inherit;
  border: 1px solid var(--bds-border);
  border-radius: var(--bds-radius);
  overflow: hidden;
  background: var(--bds-bg);
  transition: transform 160ms ease, border-color 160ms ease;
}
#${rootDomId} .bds-related-card:hover {
  transform: translateY(-2px);
  border-color: var(--bds-ink);
}
#${rootDomId} .bds-related-media {
  position: relative;
  width: 100%;
  aspect-ratio: 4 / 3;
  background: var(--bds-surface);
  overflow: hidden;
}
#${rootDomId} .bds-related-media img {
  position: absolute !important;
  inset: 0 !important;
  display: block !important;
  width: 100% !important;
  height: 100% !important;
  min-width: 0 !important;
  min-height: 0 !important;
  max-width: 100% !important;
  max-height: 100% !important;
  object-fit: cover !important;
}
#${rootDomId} .bds-related-fallback {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 600;
  color: var(--bds-muted);
}
#${rootDomId} .bds-related-body {
  padding: 16px;
}
#${rootDomId} .bds-related-meta {
  margin: 0 0 6px;
  font-size: 12px;
  color: var(--bds-muted);
}
#${rootDomId} .bds-related-title {
  font-size: 16px;
  font-weight: 600;
  margin-bottom: 8px;
}
#${rootDomId} .bds-related-price {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
#${rootDomId} .bds-mobile-bar {
  display: none;
}
#${rootDomId} .bds-lightbox {
  position: fixed;
  inset: 0;
  z-index: 99999;
  background: rgba(14,14,16,0.95);
  color: #fff;
  display: none;
  flex-direction: column;
  justify-content: space-between;
  padding: 20px;
}
#${rootDomId} .bds-lightbox.is-open {
  display: flex;
}
#${rootDomId} .bds-lb-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
}
#${rootDomId} .bds-lb-close {
  background: rgba(255,255,255,0.12);
  color: #fff;
  border: 1px solid rgba(255,255,255,0.2);
  border-radius: 6px;
  width: 40px;
  height: 40px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}
#${rootDomId} .bds-lb-stage {
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px 48px;
}
#${rootDomId} .bds-lb-stage img {
  position: static !important;
  top: auto !important;
  right: auto !important;
  bottom: auto !important;
  left: auto !important;
  min-width: 0 !important;
  min-height: 0 !important;
  width: auto !important;
  height: auto !important;
  max-width: 100% !important;
  max-height: 78vh !important;
  object-fit: contain !important;
  border-radius: 4px;
}
#${rootDomId} .bds-lb-caption {
  text-align: center;
  font-size: 14px;
  color: rgba(255,255,255,0.86);
  margin: 0;
}
@media (max-width: 980px) {
  #${rootDomId} .bds-layout {
    grid-template-columns: minmax(0, 1fr);
    gap: 28px;
  }
  #${rootDomId} .bds-sidebar {
    position: static;
    order: -1;
  }
  #${rootDomId} .bds-header-price {
    display: none;
  }
  #${rootDomId} .bds-key-specs {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  #${rootDomId} .bds-related-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 680px) {
  #${rootDomId}.bds-root {
    padding: 16px 14px 86px;
  }
  #${rootDomId} .bds-highlight-list,
  #${rootDomId} .bds-spec-dl,
  #${rootDomId} .bds-form-grid,
  #${rootDomId} .bds-finance-box,
  #${rootDomId} .bds-related-grid {
    grid-template-columns: minmax(0, 1fr);
  }
  #${rootDomId} .bds-fullscreen-btn span {
    display: none;
  }
  #${rootDomId} .bds-mobile-bar {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 9990;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
    padding: 8px 12px calc(8px + env(safe-area-inset-bottom, 0px));
    background: rgba(255,255,255,0.97);
    border-top: 1px solid var(--bds-border);
    backdrop-filter: blur(8px);
  }
  #${rootDomId} .bds-mobile-bar .bds-btn {
    min-height: 44px;
    padding: 8px 10px;
    font-size: 13px;
  }
}
`.trim();

  const fsProjectId = firebaseConfig.projectId || '';
  const fsDatabaseId = firebaseConfig.firestoreDatabaseId || '(default)';
  const fsApiKey = firebaseConfig.apiKey || '';

  const scopedJs = `
(function () {
  var root = document.getElementById('${rootDomId}');
  if (!root || root.dataset.bdsInit === '1') return;
  root.dataset.bdsInit = '1';

  var FS_BASE = ${JSON.stringify(
    `https://firestore.googleapis.com/v1/projects/${fsProjectId}/databases/${fsDatabaseId}/documents`
  )};
  var FS_KEY = ${JSON.stringify(`?key=${encodeURIComponent(fsApiKey)}`)};
  var LISTING_ID = ${JSON.stringify(listing.id)};
  var LISTING_SLUG = ${JSON.stringify(listing.urlSlug || listing.id)};
  var DEFAULT_BASE_URL = ${JSON.stringify(baseUrl)};
  var BROKERAGE_NAME = ${JSON.stringify(brokerageName)};
  var ICONS_MAP = ${escapeJsonForScript({
    length: ICONS.length,
    beam: ICONS.beam,
    engine: ICONS.engine,
    clock: ICONS.clock,
    fuel: ICONS.fuel,
    cabins: ICONS.cabins,
    hull: ICONS.hull,
    speed: ICONS.speed,
    chevronDown: ICONS.chevronDown,
  })};

  var thumbsWrap = root.querySelector('[data-bds-thumbs]');
  var thumbs = Array.prototype.slice.call(root.querySelectorAll('[data-bds-thumb]'));
  var mainImg = root.querySelector('[data-bds-main-img]');
  var captionEl = root.querySelector('[data-bds-caption]');
  var counterEl = root.querySelector('[data-bds-counter]');
  var lightbox = root.querySelector('[data-bds-lightbox]');
  var lbImg = root.querySelector('[data-bds-lb-img]');
  var lbCap = root.querySelector('[data-bds-lb-caption]');
  var lbCounter = root.querySelector('[data-bds-lb-counter]');
  var currentIndex = 0;

  var slides = thumbs.length > 0
    ? thumbs.map(function (btn) {
        return {
          src: btn.getAttribute('data-src') || '',
          alt: btn.getAttribute('data-alt') || '',
          caption: btn.getAttribute('data-caption') || ''
        };
      })
    : mainImg
      ? [{ src: mainImg.src, alt: mainImg.alt, caption: captionEl ? captionEl.textContent : '' }]
      : [];

  function escHtml(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeUrl(u) {
    var s = String(u || '').trim();
    return /^https?:\\/\\//i.test(s) ? s : '';
  }

  function isRedTag(tag) {
    var t = String(tag || '').trim().toLowerCase();
    return t === 'sale pending' || t === 'sold';
  }

  function fmtCurrency(amount, curr) {
    var n = Number(amount);
    if (!isFinite(n) || n <= 0) return 'Price on Request';
    var c = curr === 'USD' ? 'USD' : 'CAD';
    try {
      return new Intl.NumberFormat('en-CA', { style: 'currency', currency: c, maximumFractionDigits: 0 }).format(n) + ' ' + c;
    } catch (e) {
      return '$' + Math.round(n).toLocaleString() + ' ' + c;
    }
  }

  function statusText(st) {
    if (st === 'pending') return 'Sale Pending';
    if (st === 'sold') return 'Sold';
    if (st === 'draft') return 'Draft';
    if (st === 'archived') return 'Archived';
    return 'Available';
  }

  function extractYtId(url) {
    var m = String(url || '').trim().match(/(?:youtube\\.com\\/(?:watch\\?v=|embed\\/|shorts\\/)|youtu\\.be\\/)([a-zA-Z0-9_-]{11})/i);
    return m ? m[1] : '';
  }

  function renderParagraphs(text) {
    return String(text || '')
      .split(/\\n{2,}/)
      .map(function (p) { return p.trim(); })
      .filter(Boolean)
      .map(function (p) { return '<p>' + escHtml(p).replace(/\\n/g, '<br />') + '</p>'; })
      .join('');
  }

  function fromFsVal(v) {
    if (!v || typeof v !== 'object') return undefined;
    if ('stringValue' in v) return v.stringValue;
    if ('booleanValue' in v) return Boolean(v.booleanValue);
    if ('integerValue' in v) return Number(v.integerValue);
    if ('doubleValue' in v) return Number(v.doubleValue);
    if ('nullValue' in v) return null;
    if ('timestampValue' in v) return v.timestampValue;
    if ('arrayValue' in v) return (v.arrayValue.values || []).map(fromFsVal);
    if ('mapValue' in v) {
      var out = {};
      var fields = v.mapValue.fields || {};
      Object.keys(fields).forEach(function (k) { out[k] = fromFsVal(fields[k]); });
      return out;
    }
    return undefined;
  }

  function fromFsDoc(doc) {
    if (!doc || !doc.fields) return null;
    var out = {};
    Object.keys(doc.fields).forEach(function (k) { out[k] = fromFsVal(doc.fields[k]); });
    return out;
  }

  function setSlide(idx) {
    if (!slides.length) return;
    currentIndex = (idx + slides.length) % slides.length;
    var slide = slides[currentIndex];
    if (mainImg) {
      mainImg.src = slide.src;
      mainImg.alt = slide.alt;
    }
    if (captionEl) captionEl.textContent = slide.caption;
    if (counterEl) counterEl.textContent = (currentIndex + 1) + ' / ' + slides.length;
    if (lbImg) {
      lbImg.src = slide.src;
      lbImg.alt = slide.alt;
    }
    if (lbCap) lbCap.textContent = slide.caption;
    if (lbCounter) lbCounter.textContent = (currentIndex + 1) + ' / ' + slides.length;
    thumbs.forEach(function (btn, i) {
      var active = i === currentIndex;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-current', active ? 'true' : 'false');
    });
  }

  function bindThumbs() {
    thumbs = Array.prototype.slice.call(root.querySelectorAll('[data-bds-thumb]'));
    thumbs.forEach(function (btn, i) {
      btn.addEventListener('click', function () { setSlide(i); });
    });
  }

  bindThumbs();

  var prevBtns = root.querySelectorAll('[data-bds-prev]');
  var nextBtns = root.querySelectorAll('[data-bds-next]');
  Array.prototype.forEach.call(prevBtns, function (btn) {
    btn.addEventListener('click', function () { setSlide(currentIndex - 1); });
  });
  Array.prototype.forEach.call(nextBtns, function (btn) {
    btn.addEventListener('click', function () { setSlide(currentIndex + 1); });
  });

  var openLbBtn = root.querySelector('[data-bds-open-lightbox]');
  var closeLbBtn = root.querySelector('[data-bds-close-lightbox]');
  function closeLightbox() {
    if (lightbox) {
      lightbox.classList.remove('is-open');
      lightbox.setAttribute('aria-hidden', 'true');
    }
  }
  if (openLbBtn && lightbox) {
    openLbBtn.addEventListener('click', function () {
      setSlide(currentIndex);
      lightbox.classList.add('is-open');
      lightbox.setAttribute('aria-hidden', 'false');
    });
  }
  if (closeLbBtn) closeLbBtn.addEventListener('click', closeLightbox);
  if (lightbox) {
    lightbox.addEventListener('click', function (e) {
      if (e.target === lightbox) closeLightbox();
    });
  }
  document.addEventListener('keydown', function (e) {
    if (!lightbox || !lightbox.classList.contains('is-open')) return;
    if (e.key === 'Escape') closeLightbox();
    if (e.key === 'ArrowLeft') setSlide(currentIndex - 1);
    if (e.key === 'ArrowRight') setSlide(currentIndex + 1);
  });

  function bindToggleAllSpecs() {
    var toggleAllBtn = root.querySelector('[data-bds-toggle-all-specs]');
    if (!toggleAllBtn || toggleAllBtn.dataset.bdsBound === '1') return;
    toggleAllBtn.dataset.bdsBound = '1';
    toggleAllBtn.addEventListener('click', function () {
      var groups = Array.prototype.slice.call(root.querySelectorAll('.bds-spec-group'));
      var allOpen = groups.every(function (d) { return d.open; });
      groups.forEach(function (d) { d.open = !allOpen; });
      toggleAllBtn.textContent = allOpen ? 'Expand all' : 'Collapse all';
    });
  }
  bindToggleAllSpecs();

  var financeState = {
    price: 0,
    currency: 'CAD'
  };

  function recalcFinance() {
    var financeBox = root.querySelector('[data-bds-finance]');
    if (!financeBox) return;
    var price = Number(financeBox.getAttribute('data-price')) || financeState.price || 0;
    var currency = financeBox.getAttribute('data-currency') || financeState.currency || 'CAD';
    var downInput = financeBox.querySelector('[data-bds-down]');
    var downLabel = financeBox.querySelector('[data-bds-down-label]');
    var rateInput = financeBox.querySelector('[data-bds-rate]');
    var termInput = financeBox.querySelector('[data-bds-term]');
    var monthlyOut = financeBox.querySelector('[data-bds-monthly]');
    var principalOut = financeBox.querySelector('[data-bds-principal]');
    var sidebarEst = root.querySelector('[data-bds-sidebar-est]');
    var dp = downInput ? Number(downInput.value) || 0 : 20;
    var rate = rateInput ? Math.max(0, Number(rateInput.value) || 0) : 7.49;
    var years = termInput ? Math.max(1, Number(termInput.value) || 15) : 15;
    var principal = Math.max(0, price * (1 - dp / 100));
    var months = years * 12;
    var r = rate / 100 / 12;
    var monthly = price <= 0 ? 0 : (r <= 0 ? Math.round(principal / months) : Math.round((principal * r * Math.pow(1 + r, months)) / (Math.pow(1 + r, months) - 1)));
    if (downLabel) downLabel.textContent = dp + '%';
    if (monthlyOut) monthlyOut.innerHTML = escHtml(fmtCurrency(monthly, currency)) + '<span>/mo</span>';
    if (principalOut) principalOut.textContent = 'Based on ' + fmtCurrency(Math.round(principal), currency) + ' financed';
    if (sidebarEst) {
      if (monthly > 0) {
        sidebarEst.textContent = 'Est. ' + fmtCurrency(monthly, currency) + '/mo (' + dp + '% down)';
        sidebarEst.style.display = '';
      } else {
        sidebarEst.style.display = 'none';
      }
    }
  }

  function bindFinanceBox() {
    var financeBox = root.querySelector('[data-bds-finance]');
    if (!financeBox || financeBox.dataset.bdsBound === '1') return;
    financeBox.dataset.bdsBound = '1';
    financeState.price = Number(financeBox.getAttribute('data-price')) || 0;
    financeState.currency = financeBox.getAttribute('data-currency') || 'CAD';
    var downInput = financeBox.querySelector('[data-bds-down]');
    var rateInput = financeBox.querySelector('[data-bds-rate]');
    var termInput = financeBox.querySelector('[data-bds-term]');
    ['input', 'change'].forEach(function (evt) {
      if (downInput) downInput.addEventListener(evt, recalcFinance);
      if (rateInput) rateInput.addEventListener(evt, recalcFinance);
      if (termInput) termInput.addEventListener(evt, recalcFinance);
    });
  }
  bindFinanceBox();

  var form = root.querySelector('[data-bds-form]');
  if (form) {
    form.addEventListener('submit', function (e) {
      var endpoint = form.getAttribute('data-endpoint') || '';
      var statusEl = form.querySelector('[data-bds-form-status]');
      if (!endpoint) {
        e.preventDefault();
        var data = new FormData(form);
        var email = form.getAttribute('data-email') || '';
        var vessel = form.getAttribute('data-vessel') || 'Boat Listing';
        var subject = encodeURIComponent('Vessel Inquiry: ' + vessel);
        var lines = [];
        data.forEach(function (val, key) { if (val) lines.push(key + ': ' + val); });
        if (statusEl) {
          statusEl.textContent = 'Inquiry prepared. Opening your email client or reach us directly by phone.';
        }
        if (email) {
          window.location.href = 'mailto:' + email + '?subject=' + subject + '&body=' + encodeURIComponent(lines.join('\\n'));
        }
        return;
      }
      e.preventDefault();
      if (statusEl) statusEl.textContent = 'Sending inquiry...';
      fetch(endpoint, {
        method: 'POST',
        body: new FormData(form),
        headers: { 'Accept': 'application/json' }
      }).then(function (res) {
        if (res.ok) {
          form.reset();
          if (statusEl) statusEl.textContent = 'Thank you. Your inquiry has been received by Bentley Dockside Boat Sales.';
        } else {
          if (statusEl) statusEl.textContent = 'Unable to send automatically. Please call or email our brokerage team directly.';
        }
      }).catch(function () {
        if (statusEl) statusEl.textContent = 'Unable to send automatically. Please call or email our brokerage team directly.';
      });
    });
  }

  function applyLiveBoatData(boat) {
    if (!boat || !boat.title) return;
    var formattedPrice = fmtCurrency(boat.price, boat.currency);

    var kickerEl = root.querySelector('[data-bds-kicker]');
    if (kickerEl) {
      kickerEl.textContent = [
        boat.condition,
        boat.boatClass,
        boat.location,
        boat.stockNumber ? 'Stock #' + boat.stockNumber : ''
      ].filter(Boolean).join(' \\u00b7 ');
    }
    var titleEl = root.querySelector('[data-bds-title]');
    if (titleEl) titleEl.textContent = boat.title;

    var headerPriceEl = root.querySelector('[data-bds-header-price]');
    if (headerPriceEl) headerPriceEl.textContent = formattedPrice;
    var headerNoteEl = root.querySelector('[data-bds-header-note]');
    if (headerNoteEl) {
      headerNoteEl.textContent = boat.priceDisplayNote || '';
      headerNoteEl.style.display = boat.priceDisplayNote ? '' : 'none';
    }

    var tagWrap = root.querySelector('[data-bds-stage-tag-wrap]');
    if (tagWrap) {
      var tag = String(boat.gridBadge || '').trim();
      tagWrap.innerHTML = tag
        ? '<span class="bds-stage-tag' + (isRedTag(tag) ? ' is-red' : '') + '">' + escHtml(tag) + '</span>'
        : '';
    }

    if (Array.isArray(boat.photos) && boat.photos.length > 0) {
      var validPhotos = boat.photos.filter(function (p) { return p && safeUrl(p.url); });
      if (validPhotos.length > 0) {
        var nextSlides = validPhotos.map(function (p, i) {
          var alt = (p.alt && String(p.alt).trim()) || (boat.year + ' ' + boat.make + ' ' + boat.model + ' - View ' + (i + 1));
          return {
            src: safeUrl(p.url),
            alt: alt,
            caption: (p.caption && String(p.caption).trim()) || alt
          };
        });
        var changed = nextSlides.length !== slides.length || nextSlides.some(function (s, i) {
          return !slides[i] || slides[i].src !== s.src || slides[i].caption !== s.caption;
        });
        if (changed) {
          slides = nextSlides;
          if (thumbsWrap) {
            thumbsWrap.style.display = slides.length > 1 ? '' : 'none';
            thumbsWrap.innerHTML = slides.map(function (s, idx) {
              return '<button type="button" class="bds-thumb' + (idx === 0 ? ' is-active' : '') + '"' +
                ' data-bds-thumb="' + idx + '" data-src="' + escHtml(s.src) + '" data-alt="' + escHtml(s.alt) + '" data-caption="' + escHtml(s.caption) + '"' +
                ' aria-label="View photo ' + (idx + 1) + '" aria-current="' + (idx === 0 ? 'true' : 'false') + '">' +
                '<img src="' + escHtml(s.src) + '" alt="' + escHtml(s.alt) + '" width="320" height="180" loading="lazy" decoding="async" />' +
                '</button>';
            }).join('');
            bindThumbs();
          }
          Array.prototype.forEach.call(prevBtns, function (b) { b.style.display = slides.length > 1 ? '' : 'none'; });
          Array.prototype.forEach.call(nextBtns, function (b) { b.style.display = slides.length > 1 ? '' : 'none'; });
          setSlide(0);
        }
      }
    }

    var ks = boat.keySpecs || {};
    var keySpecsWrap = root.querySelector('[data-bds-key-specs-wrap]');
    if (keySpecsWrap) {
      var cards = [
        { icon: ICONS_MAP.length, label: 'Length', val: ks.lengthFt ? ks.lengthFt + ' ft' : '' },
        { icon: ICONS_MAP.beam, label: 'Beam', val: ks.beamFt ? ks.beamFt + ' ft' : '' },
        { icon: ICONS_MAP.engine, label: 'Power', val: ks.engineSummary || '' },
        { icon: ICONS_MAP.clock, label: 'Engine Hours', val: ks.engineHours || '' },
        { icon: ICONS_MAP.fuel, label: 'Fuel', val: ks.fuelType || '' },
        { icon: ICONS_MAP.cabins, label: 'Cabins / Heads', val: ks.cabins ? ks.cabins + (ks.heads ? ' / ' + ks.heads : '') : '' },
        { icon: ICONS_MAP.hull, label: 'Hull', val: ks.hullMaterial || '' },
        { icon: ICONS_MAP.speed, label: 'Cruise / Max', val: ks.cruisingSpeedKnots ? ks.cruisingSpeedKnots + (ks.maxSpeedKnots ? ' / ' + ks.maxSpeedKnots : '') : '' }
      ].filter(function (c) { return Boolean(c.val); });
      keySpecsWrap.innerHTML = cards.length
        ? '<div class="bds-key-specs">' + cards.map(function (c) {
            return '<div class="bds-key-spec"><div class="bds-key-spec-head">' + c.icon + '<span>' + escHtml(c.label) + '</span></div><div class="bds-key-spec-val">' + escHtml(c.val) + '</div></div>';
          }).join('') + '</div>'
        : '';
    }

    var summaryEl = root.querySelector('[data-bds-summary]');
    if (summaryEl) {
      summaryEl.textContent = boat.summary || '';
      summaryEl.style.display = boat.summary ? '' : 'none';
    }
    var descEl = root.querySelector('[data-bds-description]');
    if (descEl) {
      descEl.innerHTML = renderParagraphs(boat.description) || '<p>Full vessel details available upon request.</p>';
    }
    var hlWrap = root.querySelector('[data-bds-highlights-wrap]');
    if (hlWrap) {
      var hls = Array.isArray(boat.highlights) ? boat.highlights.filter(Boolean) : [];
      hlWrap.innerHTML = hls.length
        ? '<div class="bds-highlights"><h3 class="bds-subheading">Notable Equipment &amp; Highlights</h3><ul class="bds-highlight-list">' +
          hls.map(function (h) { return '<li>' + escHtml(h) + '</li>'; }).join('') +
          '</ul></div>'
        : '';
    }

    var specsWrap = root.querySelector('[data-bds-spec-groups-wrap]');
    if (specsWrap) {
      var groups = Array.isArray(boat.specGroups)
        ? boat.specGroups.filter(function (g) {
            return g && g.category && Array.isArray(g.items) && g.items.some(function (i) { return i && i.label && i.value; });
          })
        : [];
      specsWrap.innerHTML = groups.length
        ? '<section class="bds-section" id="bds-specs" aria-labelledby="bds-specs-heading"><div class="bds-section-head"><h2 id="bds-specs-heading" class="bds-section-title">Technical Specifications</h2><button type="button" class="bds-text-btn" data-bds-toggle-all-specs>Expand all</button></div><div class="bds-accordion">' +
          groups.map(function (g, idx) {
            return '<details class="bds-spec-group"' + (idx === 0 ? ' open' : '') + '><summary class="bds-spec-summary"><span>' + escHtml(g.category) + '</span><span class="bds-spec-chevron">' + ICONS_MAP.chevronDown + '</span></summary><dl class="bds-spec-dl">' +
              g.items.filter(function (it) { return it && it.label && it.value; }).map(function (it) {
                return '<div class="bds-spec-row"><dt>' + escHtml(it.label) + '</dt><dd>' + escHtml(it.value) + '</dd></div>';
              }).join('') +
              '</dl></details>';
          }).join('') +
          '</div></section>'
        : '';
      bindToggleAllSpecs();
    }

    var historyWrap = root.querySelector('[data-bds-history-wrap]');
    if (historyWrap) {
      var histHtml = renderParagraphs(boat.ownershipHistory);
      historyWrap.innerHTML = histHtml
        ? '<section class="bds-section" id="bds-history" aria-labelledby="bds-history-heading"><h2 id="bds-history-heading" class="bds-section-title">Ownership &amp; Service History</h2><div class="bds-prose">' + histHtml + '</div></section>'
        : '';
    }

    var tourWrap = root.querySelector('[data-bds-tour-wrap]');
    if (tourWrap) {
      var tourUrl = safeUrl(boat.virtualTourUrl);
      var existingTourIframe = tourWrap.querySelector('iframe');
      if (!tourUrl) {
        tourWrap.innerHTML = '';
      } else if (!existingTourIframe || existingTourIframe.getAttribute('src') !== tourUrl) {
        var tourLabel = boat.virtualTourLabel || 'Interactive 360\\u00b0 CloudPano Tour';
        tourWrap.innerHTML = '<section class="bds-section" id="bds-virtual-tour" aria-labelledby="bds-tour-heading"><div class="bds-section-head"><h2 id="bds-tour-heading" class="bds-section-title">' + escHtml(tourLabel) + '</h2><a href="' + escHtml(tourUrl) + '" target="_blank" rel="noopener noreferrer" class="bds-text-link">Open 360\\u00b0 tour</a></div><div class="bds-tour-frame"><iframe src="' + escHtml(tourUrl) + '" title="' + escHtml(boat.title + ' ' + tourLabel) + '" loading="lazy" allow="fullscreen; vr; xr-spatial-tracking; gyroscope; accelerometer" allowfullscreen referrerpolicy="no-referrer-when-downgrade"></iframe></div></section>';
      }
    }

    var videoWrap = root.querySelector('[data-bds-video-wrap]');
    if (videoWrap) {
      var ytId = extractYtId(boat.youtubeVideoUrl);
      var ytEmbed = ytId ? 'https://www.youtube-nocookie.com/embed/' + ytId + '?rel=0' : '';
      var existingYtIframe = videoWrap.querySelector('iframe');
      if (!ytEmbed) {
        videoWrap.innerHTML = '';
      } else if (!existingYtIframe || existingYtIframe.getAttribute('src') !== ytEmbed) {
        var ytLabel = boat.youtubeVideoLabel || 'Video Walkthrough';
        var ytLink = safeUrl(boat.youtubeVideoUrl) || ('https://www.youtube.com/watch?v=' + ytId);
        videoWrap.innerHTML = '<section class="bds-section" id="bds-video" aria-labelledby="bds-video-heading"><div class="bds-section-head"><h2 id="bds-video-heading" class="bds-section-title">' + escHtml(ytLabel) + '</h2><a href="' + escHtml(ytLink) + '" target="_blank" rel="noopener noreferrer" class="bds-text-link">Watch on YouTube</a></div><div class="bds-tour-frame"><iframe src="' + escHtml(ytEmbed) + '" title="' + escHtml(boat.title + ' ' + ytLabel) + '" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div></section>';
      }
    }

    var fin = boat.financing || {};
    var finWrap = root.querySelector('[data-bds-finance-wrap]');
    if (finWrap) {
      var showFin = Boolean(fin.enabled) && Number(boat.price) > 0;
      finWrap.style.display = showFin ? '' : 'none';
      var finBox = finWrap.querySelector('[data-bds-finance]');
      if (finBox && showFin) {
        finBox.setAttribute('data-price', String(Number(boat.price) || 0));
        finBox.setAttribute('data-currency', boat.currency === 'USD' ? 'USD' : 'CAD');
        var dpIn = finBox.querySelector('[data-bds-down]');
        var rtIn = finBox.querySelector('[data-bds-rate]');
        var tmIn = finBox.querySelector('[data-bds-term]');
        if (dpIn && fin.downPaymentPercent != null) dpIn.value = String(fin.downPaymentPercent);
        if (rtIn && fin.interestRate != null) rtIn.value = String(fin.interestRate);
        if (tmIn && fin.termYears != null) tmIn.value = String(fin.termYears);
        var discEl = finWrap.querySelector('[data-bds-disclaimer]');
        if (discEl) {
          discEl.textContent = fin.disclaimer || '';
          discEl.style.display = fin.disclaimer ? '' : 'none';
        }
        recalcFinance();
      }
    }

    var panelStatus = root.querySelector('[data-bds-panel-status]');
    if (panelStatus) {
      panelStatus.textContent = statusText(boat.status) + (boat.stockNumber ? ' \\u00b7 Stock #' + boat.stockNumber : '');
    }
    var panelPrice = root.querySelector('[data-bds-panel-price]');
    if (panelPrice) panelPrice.textContent = formattedPrice;
    var panelNote = root.querySelector('[data-bds-panel-note]');
    if (panelNote) {
      panelNote.textContent = boat.priceDisplayNote || '';
      panelNote.style.display = boat.priceDisplayNote ? '' : 'none';
    }
    var panelFacts = root.querySelector('[data-bds-panel-facts]');
    if (panelFacts) {
      var facts = [
        boat.location ? ['Location', boat.location] : null,
        boat.year ? ['Model Year', String(boat.year)] : null,
        ks.lengthFt ? ['Length', ks.lengthFt + ' ft'] : null,
        ks.engineHours ? ['Engine Hours', ks.engineHours] : null,
        boat.hullId ? ['HIN', boat.hullId] : null
      ].filter(Boolean);
      panelFacts.innerHTML = facts.map(function (f) {
        return '<div class="bds-panel-fact"><dt>' + escHtml(f[0]) + '</dt><dd>' + escHtml(f[1]) + '</dd></div>';
      }).join('');
    }

    var inqMeta = boat.publicInquiryMeta || {};
    var inqHeading = root.querySelector('[data-bds-inquiry-heading]');
    if (inqHeading && inqMeta.ctaHeading) inqHeading.textContent = inqMeta.ctaHeading;
    if (form) {
      form.setAttribute('data-vessel', boat.title);
      var vesselInput = form.querySelector('input[name="vessel"]');
      if (vesselInput) vesselInput.value = boat.title;
      var stockInput = form.querySelector('input[name="stock_number"]');
      if (stockInput) stockInput.value = boat.stockNumber || '';
    }

    var jsonLdNode = document.querySelector('script[data-bds-jsonld]');
    if (jsonLdNode) {
      try {
        var existingLd = JSON.parse(jsonLdNode.textContent || '{}');
        existingLd.name = boat.title;
        if (boat.summary) existingLd.description = boat.summary;
        if (boat.stockNumber) existingLd.sku = boat.stockNumber;
        if (boat.make) existingLd.brand = { '@type': 'Brand', name: boat.make };
        if (boat.model) existingLd.model = boat.model;
        if (boat.year) existingLd.productionDate = String(boat.year);
        if (existingLd.offers) {
          existingLd.offers.priceCurrency = boat.currency === 'USD' ? 'USD' : 'CAD';
          if (Number(boat.price) > 0) existingLd.offers.price = String(boat.price);
          existingLd.offers.availability = boat.status === 'available'
            ? 'https://schema.org/InStock'
            : boat.status === 'pending'
              ? 'https://schema.org/LimitedAvailability'
              : boat.status === 'sold' || boat.status === 'archived'
                ? 'https://schema.org/SoldOut'
                : 'https://schema.org/PreOrder';
        }
        jsonLdNode.textContent = JSON.stringify(existingLd);
      } catch (e) {}
    }

    var relIds = Array.isArray(boat.relatedListingIds) ? boat.relatedListingIds.filter(Boolean).slice(0, 3) : [];
    var relWrap = root.querySelector('[data-bds-related-wrap]');
    if (relWrap && relIds.length > 0 && window.fetch) {
      fetch(FS_BASE + ':runQuery' + FS_KEY, {
        method: 'POST',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          structuredQuery: {
            from: [{ collectionId: 'publicCatalog' }],
            where: {
              fieldFilter: {
                field: { fieldPath: 'showInGrid' },
                op: 'EQUAL',
                value: { booleanValue: true }
              }
            },
            limit: 100
          }
        })
      }).then(function (r) { return r.ok ? r.json() : []; }).then(function (rows) {
        var byId = {};
        (Array.isArray(rows) ? rows : []).forEach(function (row) {
          var item = row && row.document ? fromFsDoc(row.document) : null;
          if (item && item.id) byId[item.id] = item;
        });
        var matched = relIds.map(function (id) { return byId[id]; }).filter(function (b) { return b && b.id !== boat.id; });
        if (!matched.length) return;
        relWrap.innerHTML = '<section class="bds-related" aria-labelledby="bds-related-heading"><h2 id="bds-related-heading" class="bds-section-title">Similar Vessels from ' + escHtml(BROKERAGE_NAME) + '</h2><div class="bds-related-grid">' +
          matched.map(function (b) {
            var bHref = safeUrl(b.listingUrl) || (DEFAULT_BASE_URL + '/' + encodeURIComponent(b.id));
            var bImg = safeUrl(b.primaryPhotoUrl);
            var bMeta = [b.boatClass, b.lengthFt ? b.lengthFt + ' ft' : '', b.location ? String(b.location).split('\\u2014')[0].trim() : ''].filter(Boolean).join(' \\u00b7 ');
            return '<a href="' + escHtml(bHref) + '" class="bds-related-card"><div class="bds-related-media">' +
              (bImg ? '<img src="' + escHtml(bImg) + '" alt="' + escHtml(b.primaryPhotoAlt || b.title) + '" width="800" height="600" loading="lazy" decoding="async" />' : '<div class="bds-related-fallback">' + escHtml(b.make || BROKERAGE_NAME) + '</div>') +
              '</div><div class="bds-related-body"><p class="bds-related-meta">' + escHtml(bMeta) + '</p><h3 class="bds-related-title">' + escHtml(b.title) + '</h3><p class="bds-related-price">' + escHtml(fmtCurrency(b.price, b.currency)) + '</p></div></a>';
          }).join('') +
          '</div></section>';
      }).catch(function () {});
    }
  }

  function queryPublicPageBySlug(slug) {
    if (!slug) return Promise.resolve(null);
    return fetch(FS_BASE + ':runQuery' + FS_KEY, {
      method: 'POST',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'publicPages' }],
          where: {
            compositeFilter: {
              op: 'AND',
              filters: [
                {
                  fieldFilter: {
                    field: { fieldPath: 'isPublished' },
                    op: 'EQUAL',
                    value: { booleanValue: true }
                  }
                },
                {
                  fieldFilter: {
                    field: { fieldPath: 'urlSlug' },
                    op: 'EQUAL',
                    value: { stringValue: slug }
                  }
                }
              ]
            }
          },
          limit: 1
        }
      })
    }).then(function (res) { return res.ok ? res.json() : []; }).then(function (rows) {
      var first = Array.isArray(rows) ? rows.find(function (r) { return r && r.document && r.document.fields; }) : null;
      return first ? fromFsDoc(first.document) : null;
    }).catch(function () { return null; });
  }

  function syncLiveListing() {
    if (!window.fetch || !FS_BASE) return;
    fetch(FS_BASE + '/publicPages/' + encodeURIComponent(LISTING_ID) + FS_KEY, {
      cache: 'no-store'
    }).then(function (res) {
      return res.ok ? res.json().then(fromFsDoc) : null;
    }).catch(function () {
      return null;
    }).then(function (docData) {
      if (docData) return docData;
      return queryPublicPageBySlug(LISTING_SLUG).then(function (bySlug) {
        if (bySlug) return bySlug;
        var pathSlug = (window.location.pathname || '').replace(/^\\/+|\\/+$/g, '').split('/').pop() || '';
        return pathSlug && pathSlug !== LISTING_SLUG ? queryPublicPageBySlug(pathSlug) : null;
      });
    }).then(function (liveBoat) {
      if (liveBoat) applyLiveBoatData(liveBoat);
    }).catch(function () {});
  }

  syncLiveListing();
})();
`.trim();

  const squarespaceCodeBlock = `<!-- Bentley Dockside Boat Sales — Live Auto-Sync SEO Listing Block (${escapeHtml(
    listing.stockNumber || listing.id
  )}) -->
<script type="application/ld+json" data-bds-jsonld>
${jsonLdString}
</script>
<style>
${scopedCss}
</style>
<article id="${rootDomId}" class="bds-root" data-bds-id="${escapeHtml(listing.id)}" data-bds-slug="${escapeHtml(listing.urlSlug || listing.id)}" itemscope itemtype="https://schema.org/Product">
  <header class="bds-header">
    <div>
      <p class="bds-kicker" data-bds-kicker>${escapeHtml(
        [listing.condition, listing.boatClass, listing.location, listing.stockNumber ? `Stock #${listing.stockNumber}` : '']
          .filter(Boolean)
          .join(' · ')
      )}</p>
      <h1 class="bds-title" itemprop="name" data-bds-title>${escapeHtml(listing.title)}</h1>
    </div>
    <div class="bds-header-price">
      <strong data-bds-header-price>${escapeHtml(formattedPrice)}</strong>
      <span data-bds-header-note${!listing.priceDisplayNote ? ' style="display:none"' : ''}>${escapeHtml(listing.priceDisplayNote)}</span>
    </div>
  </header>

  <div class="bds-layout">
    <div class="bds-main">
      ${heroGalleryHtml}

      <section aria-label="Key Vessel Specifications" data-bds-key-specs-wrap>
        ${
          keySpecCards.length > 0
            ? `<div class="bds-key-specs">
          ${keySpecCards
            .map(
              (spec) => `
          <div class="bds-key-spec">
            <div class="bds-key-spec-head">${spec.icon}<span>${escapeHtml(spec.label)}</span></div>
            <div class="bds-key-spec-val">${escapeHtml(spec.value)}</div>
          </div>`
            )
            .join('')}
        </div>`
            : ''
        }
      </section>

      <section class="bds-section bds-section-first" id="bds-overview" aria-labelledby="bds-overview-heading">
        <h2 id="bds-overview-heading" class="bds-section-title">Vessel Overview</h2>
        <p class="bds-lead" data-bds-summary${!listing.summary ? ' style="display:none"' : ''}>${escapeHtml(listing.summary)}</p>
        <div class="bds-prose" itemprop="description" data-bds-description>
          ${descriptionParagraphs || '<p>Full vessel details available upon request.</p>'}
        </div>
        <div data-bds-highlights-wrap>${highlightsHtml}</div>
      </section>

      <div data-bds-spec-groups-wrap>${specGroupsHtml}</div>

      <div data-bds-history-wrap>
      ${
        ownershipParagraphs
          ? `<section class="bds-section" id="bds-history" aria-labelledby="bds-history-heading">
        <h2 id="bds-history-heading" class="bds-section-title">Ownership &amp; Service History</h2>
        <div class="bds-prose">
          ${ownershipParagraphs}
        </div>
      </section>`
          : ''
      }
      </div>

      <div data-bds-tour-wrap>${virtualTourHtml}</div>
      <div data-bds-video-wrap>${youtubeVideoHtml}</div>
      <div data-bds-finance-wrap${!(listing.financing.enabled && listing.price > 0) ? ' style="display:none"' : ''}>
        ${
          financingHtml ||
          `<section class="bds-section" id="bds-financing" aria-labelledby="bds-financing-heading">
        <h2 id="bds-financing-heading" class="bds-section-title">Marine Financing Estimator</h2>
        <div class="bds-finance-box" data-bds-finance data-price="${listing.price}" data-currency="${escapeHtml(listing.currency)}">
          <div class="bds-finance-inputs">
            <label class="bds-field">
              <span class="bds-field-label">Down Payment (<strong data-bds-down-label>${listing.financing.downPaymentPercent}%</strong>)</span>
              <input type="range" min="10" max="50" step="5" value="${listing.financing.downPaymentPercent}" data-bds-down />
            </label>
            <label class="bds-field">
              <span class="bds-field-label">Interest Rate (APR %)</span>
              <input type="number" min="1" max="20" step="0.25" value="${listing.financing.interestRate}" data-bds-rate />
            </label>
            <label class="bds-field">
              <span class="bds-field-label">Amortization Term</span>
              <select data-bds-term>
                ${[5, 10, 15, 20]
                  .map(
                    (yr) =>
                      `<option value="${yr}"${yr === listing.financing.termYears ? ' selected' : ''}>${yr} Years</option>`
                  )
                  .join('')}
              </select>
            </label>
          </div>
          <div class="bds-finance-output">
            <span class="bds-finance-kicker">Estimated Monthly Payment</span>
            <p class="bds-finance-amount" data-bds-monthly>${escapeHtml(
              formatCurrency(monthlyEstimate, listing.currency)
            )}<span>/mo</span></p>
            <p class="bds-finance-meta" data-bds-principal></p>
          </div>
        </div>
        <p class="bds-disclaimer" data-bds-disclaimer${!listing.financing.disclaimer ? ' style="display:none"' : ''}>${escapeHtml(listing.financing.disclaimer)}</p>
      </section>`
        }
      </div>
      ${inquiryFormHtml}
    </div>

    <aside class="bds-sidebar" aria-label="Pricing and Broker Contact">
      <div class="bds-panel" itemprop="offers" itemscope itemtype="https://schema.org/Offer">
        <meta itemprop="url" content="${escapeHtml(canonicalUrl)}" />
        <meta itemprop="priceCurrency" content="${escapeHtml(listing.currency)}" />
        ${listing.price > 0 ? `<meta itemprop="price" content="${listing.price}" />` : ''}
        <link itemprop="availability" href="${getSchemaAvailability(listing.status)}" />
        <p class="bds-panel-status" data-bds-panel-status>${escapeHtml(getStatusLabel(listing.status))}${
          listing.stockNumber ? ` · Stock #${escapeHtml(listing.stockNumber)}` : ''
        }</p>
        <p class="bds-panel-price" data-bds-panel-price>${escapeHtml(formattedPrice)}</p>
        <p class="bds-panel-note" data-bds-panel-note${!listing.priceDisplayNote ? ' style="display:none"' : ''}>${escapeHtml(listing.priceDisplayNote)}</p>
        <p class="bds-panel-est" data-bds-sidebar-est${!(listing.financing.enabled && monthlyEstimate > 0) ? ' style="display:none"' : ''}>${
          listing.financing.enabled && monthlyEstimate > 0
            ? `Est. ${escapeHtml(formatCurrency(monthlyEstimate, listing.currency))}/mo (${listing.financing.downPaymentPercent}% down)`
            : ''
        }</p>

        <div class="bds-panel-actions">
          <a href="#bds-inquiry-form" class="bds-btn bds-btn-primary">Inquire About This Boat</a>
          <div class="bds-panel-row">
            <a href="${escapeHtml(sanitizeTelHref(listing.inquiryConfig.phone))}" class="bds-btn bds-btn-secondary">${ICONS.phone}<span>Call</span></a>
            <a href="${escapeHtml(sanitizeSmsHref(listing.inquiryConfig.smsPhone || listing.inquiryConfig.phone, listing.title))}" class="bds-btn bds-btn-secondary">${ICONS.message}<span>Text</span></a>
          </div>
        </div>

        <dl class="bds-panel-facts" data-bds-panel-facts>
          ${listing.location ? `<div class="bds-panel-fact"><dt>Location</dt><dd>${escapeHtml(listing.location)}</dd></div>` : ''}
          ${listing.year ? `<div class="bds-panel-fact"><dt>Model Year</dt><dd>${listing.year}</dd></div>` : ''}
          ${listing.keySpecs.lengthFt ? `<div class="bds-panel-fact"><dt>Length</dt><dd>${escapeHtml(listing.keySpecs.lengthFt)} ft</dd></div>` : ''}
          ${listing.keySpecs.engineHours ? `<div class="bds-panel-fact"><dt>Engine Hours</dt><dd>${escapeHtml(listing.keySpecs.engineHours)}</dd></div>` : ''}
          ${listing.hullId ? `<div class="bds-panel-fact"><dt>HIN</dt><dd>${escapeHtml(listing.hullId)}</dd></div>` : ''}
        </dl>

        <div class="bds-broker">
          <strong>${escapeHtml(listing.inquiryConfig.brokerName || brokerageName)}</strong>
          <span>${escapeHtml(
            [listing.inquiryConfig.brokerTitle, brokerageName].filter(Boolean).join(' · ')
          )}</span>
        </div>
      </div>
    </aside>
  </div>

  <div data-bds-related-wrap>${relatedBoatsHtml}</div>

  <div class="bds-mobile-bar" role="region" aria-label="Quick Contact Actions">
    <a href="${escapeHtml(sanitizeTelHref(listing.inquiryConfig.phone))}" class="bds-btn bds-btn-secondary">${ICONS.phone}<span>Call</span></a>
    <a href="${escapeHtml(sanitizeSmsHref(listing.inquiryConfig.smsPhone || listing.inquiryConfig.phone, listing.title))}" class="bds-btn bds-btn-secondary">${ICONS.message}<span>Text</span></a>
    <a href="#bds-inquiry-form" class="bds-btn bds-btn-primary">Inquire</a>
  </div>

  <div class="bds-lightbox" data-bds-lightbox aria-hidden="true" role="dialog" aria-label="Full-screen photo viewer">
    <div class="bds-lb-top">
      <span class="bds-counter" data-bds-lb-counter>1 / ${Math.max(1, normalizedPhotos.length)}</span>
      <button type="button" class="bds-lb-close" data-bds-close-lightbox aria-label="Close full-screen viewer">${ICONS.close}</button>
    </div>
    <div class="bds-lb-stage">
      <button type="button" class="bds-nav-btn bds-nav-prev" data-bds-prev aria-label="Previous photo"${normalizedPhotos.length <= 1 ? ' style="display:none"' : ''}>${ICONS.chevronLeft}</button>
      <img src="${escapeHtml(primaryPhoto?.resolvedUrl || '')}" alt="${escapeHtml(primaryPhoto?.alt || listing.title)}" data-bds-lb-img />
      <button type="button" class="bds-nav-btn bds-nav-next" data-bds-next aria-label="Next photo"${normalizedPhotos.length <= 1 ? ' style="display:none"' : ''}>${ICONS.chevronRight}</button>
    </div>
    <p class="bds-lb-caption" data-bds-lb-caption>${escapeHtml(primaryPhoto?.caption || primaryPhoto?.alt || '')}</p>
  </div>
</article>
<script>
${scopedJs}
</script>`.trim();

  const missingAltCount = listing.photos.filter((p) => !p.alt.trim()).length;
  const hasBase64Photos = listing.photos.some((p) => p.url.startsWith('data:'));

  const seoChecks: SeoAuditItem[] = [
    {
      id: 'title',
      label: 'Unique SEO Title (30–65 characters)',
      status: seoTitle.length >= 30 && seoTitle.length <= 68 ? 'pass' : 'warning',
      detail: `${seoTitle.length} characters configured for Squarespace Page Settings.`,
    },
    {
      id: 'meta',
      label: 'Meta Description (110–165 characters)',
      status: seoDescription.length >= 110 && seoDescription.length <= 165 ? 'pass' : 'warning',
      detail: `${seoDescription.length} characters — ${
        seoDescription.length <= 165 ? 'fits Google snippet cleanly' : 'may truncate in search results'
      }.`,
    },
    {
      id: 'canonical',
      label: 'Canonical Listing URL Preserved',
      status: /^https?:\/\//i.test(canonicalUrl) ? 'pass' : 'warning',
      detail: canonicalUrl,
    },
    {
      id: 'nojs',
      label: 'Zero-JS Static HTML Indexing',
      status: 'pass',
      detail: 'Title (H1), price, description, specs (<details>), and links render directly in HTML without JS or iframes.',
    },
    {
      id: 'jsonld',
      label: 'Product & Offer JSON-LD Schema',
      status: listing.price > 0 && listing.make && listing.model ? 'pass' : 'warning',
      detail:
        listing.price > 0
          ? `Includes Product, Brand (${listing.make}), Offer (${formattedPrice}), and ${additionalProperties.length} technical properties.`
          : 'Add a numeric price to complete Offer structured data.',
    },
    {
      id: 'alt',
      label: 'Descriptive Image Alt Text & CLS Width/Height',
      status: listing.photos.length > 0 && missingAltCount === 0 ? 'pass' : 'warning',
      detail:
        listing.photos.length === 0
          ? 'No photos added yet.'
          : missingAltCount === 0
            ? `All ${listing.photos.length} photos have explicit alt text and fixed 16:9 layout dimensions.`
            : `${missingAltCount} photo(s) using auto-generated alt text — customize for stronger SEO.`,
    },
    {
      id: 'hosting',
      label: 'Image Asset Delivery for Squarespace',
      status: hasBase64Photos ? 'warning' : 'pass',
      detail: hasBase64Photos
        ? 'Uploaded local photo detected as embedded data URI; swap to a Squarespace CDN URL before final publish for fastest page speed.'
        : 'All images reference lightweight external URLs with lazy loading on thumbnails.',
    },
    {
      id: 'related',
      label: 'Crawlable Internal Links for Similar Boats',
      status: relatedBoats.length > 0 ? 'pass' : 'warning',
      detail:
        relatedBoats.length > 0
          ? `${relatedBoats.length} semantic <a href="..."> links pointing to live inventory URLs.`
          : 'Select 2–3 similar boats in the editor to strengthen internal linking.',
    },
  ];

  return {
    seoTitle,
    seoDescription,
    canonicalUrl,
    jsonLdObject,
    jsonLdString,
    squarespaceCodeBlock,
    htmlByteSize: new Blob([squarespaceCodeBlock]).size,
    seoChecks,
  };
}
