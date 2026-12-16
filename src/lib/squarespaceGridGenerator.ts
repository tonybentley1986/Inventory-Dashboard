import firebaseConfig from '../../firebase-applet-config.json';
import {
  BoatListing,
  BrokerageSettings,
  GridConfig,
  TrailerFilterValue,
  extractYouTubeVideoId,
  formatCurrency,
  isRedImageTag,
  sanitizeGridConfig,
  sortListingsByGridOrder,
} from '../types/listing';

export interface GeneratedGridBundle {
  squarespaceGridCode: string;
  iframeEmbedCode: string;
  jsonLdString: string;
  visibleCount: number;
  categories: string[];
  byteSize: number;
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

function parseLengthNumeric(lengthFt: string): number {
  const m = String(lengthFt || '').match(/[\d.]+/);
  return m ? parseFloat(m[0]) || 0 : 0;
}

function resolveBoatHref(boat: BoatListing, baseUrl: string): string {
  const trimmed = (boat.listingUrl || '').trim();
  if (trimmed) return trimmed;
  const cleanBase = (baseUrl || 'https://www.bentleydockside.com').replace(/\/+$/, '');
  return `${cleanBase}/${boat.urlSlug || boat.id}`;
}

function resolveImageUrl(url: string, baseUrl: string): string {
  const trimmed = (url || '').trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed) || /^data:image\//i.test(trimmed)) return trimmed;
  const cleanBase = (baseUrl || 'https://www.bentleydockside.com').replace(/\/+$/, '');
  return `${cleanBase}${trimmed.startsWith('/') ? trimmed : `/${trimmed}`}`;
}

function getCardStatusLabel(boat: BoatListing): string {
  return (boat.gridBadge || '').trim();
}

export function getGridVisibleListings(
  listings: BoatListing[],
  gridConfig: GridConfig
): BoatListing[] {
  const ordered = sortListingsByGridOrder(listings);
  return ordered.filter((boat) => {
    if (!boat.showInGrid) return false;
    if (boat.status === 'archived') return false;
    if (boat.status === 'sold' && !gridConfig.showSoldBoats) return false;
    if (boat.status === 'draft' && !gridConfig.showComingSoon) return false;
    return true;
  });
}

export function getGridCategories(listings: BoatListing[]): string[] {
  const set = new Set<string>();
  for (const boat of listings) {
    const cls = (boat.boatClass || '').trim();
    if (cls) set.add(cls);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}

export function generateLiveGridIframeSnippet(
  appOrigin: string,
  config: GridConfig,
  autoResize = true,
  fallbackHeightPx = 1100
): string {
  const cleanOrigin = (appOrigin || 'https://www.bentleydockside.com').replace(/\/+$/, '');
  const params = new URLSearchParams();
  params.set('embed', 'true');
  if (config.defaultCategory && config.defaultCategory !== 'all') {
    params.set('category', config.defaultCategory);
  }
  if (config.defaultTrailerFilter && config.defaultTrailerFilter !== 'all') {
    params.set('trailer', config.defaultTrailerFilter);
  }
  if (config.linkTarget === '_self') {
    params.set('linkTarget', 'top');
  }
  const embedSrc = `${cleanOrigin}/?${params.toString()}`;
  const height = Math.max(600, Math.round(Number(fallbackHeightPx) || 1100));

  const iframeTag = `<iframe
  id="bentley-dockside-inventory"
  src="${escapeHtml(embedSrc)}"
  title="Bentley Dockside Boat Inventory"
  width="100%"
  height="${height}"
  style="border: 0; width: 100%; min-height: ${height}px; display: block;"
  loading="lazy"
></iframe>`;

  if (!autoResize) return iframeTag;

  return `${iframeTag}
<script>
(function () {
  window.addEventListener('message', function (event) {
    if (!event.data || event.data.type !== 'bentleydockside:resize') return;
    var frame = document.getElementById('bentley-dockside-inventory');
    if (frame && typeof event.data.height === 'number' && event.data.height > 0) {
      var nextHeight = Math.max(600, Math.ceil(event.data.height) + 24);
      frame.style.height = nextHeight + 'px';
      frame.style.minHeight = nextHeight + 'px';
    }
  });
})();
</script>`;
}

export function generateSquarespaceGridBundle(
  allListings: BoatListing[],
  settings: BrokerageSettings,
  options?: { appOrigin?: string; autoResizeIframe?: boolean }
): GeneratedGridBundle {
  const config = sanitizeGridConfig(settings.gridConfig);
  const brokerageName = settings.brokerageName || 'Bentley Dockside Boat Sales';
  const baseUrl = (settings.siteBaseUrl || 'https://www.bentleydockside.com').replace(/\/+$/, '');

  const visibleBoats = getGridVisibleListings(allListings, config);
  const categories = getGridCategories(visibleBoats);
  const rootId = 'bds-inventory-grid';

  // Schema.org ItemList structured data for SEO crawlability of the /listings page
  const itemListJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: `${config.gridTitle} — ${brokerageName}`,
    numberOfItems: visibleBoats.length,
    itemListElement: visibleBoats.map((boat, index) => {
      const href = resolveBoatHref(boat, baseUrl);
      const photoUrl = boat.photos[0] ? resolveImageUrl(boat.photos[0].url, baseUrl) : '';
      return {
        '@type': 'ListItem',
        position: index + 1,
        url: href,
        item: {
          '@type': 'Product',
          name: boat.title,
          url: href,
          ...(photoUrl && /^https?:\/\//i.test(photoUrl) ? { image: photoUrl } : {}),
          category: boat.boatClass || 'Boat',
          brand: { '@type': 'Brand', name: boat.make },
          offers: {
            '@type': 'Offer',
            url: href,
            priceCurrency: boat.currency,
            ...(boat.price > 0 ? { price: String(boat.price) } : {}),
            availability:
              boat.status === 'available'
                ? 'https://schema.org/InStock'
                : boat.status === 'pending'
                  ? 'https://schema.org/LimitedAvailability'
                  : boat.status === 'sold'
                    ? 'https://schema.org/SoldOut'
                    : 'https://schema.org/PreOrder',
          },
        },
      };
    }),
  };

  const jsonLdString = escapeJsonForScript(itemListJsonLd);
  const targetAttr = config.linkTarget === '_blank' ? ' target="_blank" rel="noopener noreferrer"' : '';

  const cardsHtml = visibleBoats
    .map((boat, index) => {
      const href = resolveBoatHref(boat, baseUrl);
      const photo = boat.photos[0];
      const photoUrl = photo ? resolveImageUrl(photo.url, baseUrl) : '';
      const photoAlt =
        photo?.alt || `${boat.year} ${boat.make} ${boat.model} for sale in ${boat.location || 'Ontario'}`;
      const statusTag = getCardStatusLabel(boat);
      const hasTour = Boolean(boat.virtualTourUrl.trim());
      const hasVideo = Boolean(extractYouTubeVideoId(boat.youtubeVideoUrl));
      const lengthNum = parseLengthNumeric(boat.keySpecs.lengthFt);
      const formattedPrice = formatCurrency(boat.price, boat.currency);

      const metaParts = [
        boat.keySpecs.lengthFt ? `${boat.keySpecs.lengthFt} ft` : '',
        boat.location ? boat.location.split('—')[0].trim() : '',
        boat.keySpecs.engineHours || '',
      ].filter(Boolean);

      const featureParts = [
        boat.trailerIncluded ? 'Trailer Included' : '',
        hasTour ? '360° Tour' : '',
        hasVideo ? 'Video' : '',
      ].filter(Boolean);

      const searchText = [
        boat.title,
        boat.make,
        boat.model,
        boat.boatClass,
        boat.location,
        boat.stockNumber,
        boat.keySpecs.engineSummary,
        boat.priceDisplayNote,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return `
      <article
        class="bdsg-card${boat.status === 'sold' ? ' is-sold' : ''}"
        data-bdsg-card
        data-order="${index}"
        data-featured="${boat.featuredInGrid ? '1' : '0'}"
        data-status="${escapeHtml(boat.status)}"
        data-category="${escapeHtml(boat.boatClass)}"
        data-trailer="${boat.trailerIncluded ? 'included' : 'excluded'}"
        data-price="${boat.price || 0}"
        data-year="${boat.year || 0}"
        data-length="${lengthNum}"
        data-search="${escapeHtml(searchText)}"
      >
        <a href="${escapeHtml(href)}" class="bdsg-card-link"${targetAttr}>
          <div class="bdsg-media">
            ${
              photoUrl
                ? `<img src="${escapeHtml(photoUrl)}" alt="${escapeHtml(photoAlt)}" width="800" height="600" loading="${index < 6 ? 'eager' : 'lazy'}" decoding="async" />`
                : `<div class="bdsg-media-empty">${escapeHtml(boat.make || brokerageName)}</div>`
            }
            ${statusTag ? `<span class="bdsg-status-tag${isRedImageTag(statusTag) ? ' is-red' : ''}">${escapeHtml(statusTag)}</span>` : ''}
          </div>
          <div class="bdsg-body">
            <p class="bdsg-kicker">${escapeHtml(
              [boat.boatClass || boat.condition, boat.condition === 'New' ? 'New' : ''].filter(Boolean).join(' · ')
            )}</p>
            <h3 class="bdsg-card-title">${escapeHtml(boat.title)}</h3>
            <p class="bdsg-meta">${escapeHtml(metaParts.join(' · ') || boat.make)}</p>
            ${
              featureParts.length > 0
                ? `<p class="bdsg-features">${escapeHtml(featureParts.join(' · '))}</p>`
                : ''
            }
            <div class="bdsg-foot">
              <span class="bdsg-price">${escapeHtml(formattedPrice)}</span>
              <span class="bdsg-cta">${boat.status === 'sold' ? 'View Details' : 'Learn More'} →</span>
            </div>
          </div>
        </a>
      </article>`;
    })
    .join('');

  const filtersHtml = config.showSearchAndFilters
    ? `
    <div class="bdsg-controls" data-bdsg-controls>
      <div class="bdsg-control-row">
        <label class="bdsg-search-wrap">
          <span class="bdsg-sr">Search boats</span>
          <input type="search" class="bdsg-input" placeholder="Search make, model, lake, or engine..." data-bdsg-search />
        </label>
        <label class="bdsg-select-wrap">
          <span class="bdsg-sr">Category</span>
          <select class="bdsg-select" data-bdsg-category>
            <option value="all"${config.defaultCategory === 'all' ? ' selected' : ''}>All Categories</option>
            ${categories
              .map(
                (cat) =>
                  `<option value="${escapeHtml(cat)}"${config.defaultCategory === cat ? ' selected' : ''}>${escapeHtml(cat)}</option>`
              )
              .join('')}
          </select>
        </label>
        <label class="bdsg-select-wrap">
          <span class="bdsg-sr">Trailer</span>
          <select class="bdsg-select" data-bdsg-trailer>
            <option value="all"${config.defaultTrailerFilter === 'all' ? ' selected' : ''}>Trailer: Any</option>
            <option value="included"${config.defaultTrailerFilter === 'included' ? ' selected' : ''}>Trailer Included</option>
            <option value="excluded"${config.defaultTrailerFilter === 'excluded' ? ' selected' : ''}>Boat Only</option>
          </select>
        </label>
        <label class="bdsg-select-wrap">
          <span class="bdsg-sr">Sort by</span>
          <select class="bdsg-select" data-bdsg-sort>
            <option value="featured"${config.defaultSort === 'featured' ? ' selected' : ''}>Sort: Featured</option>
            <option value="price-asc"${config.defaultSort === 'price-asc' ? ' selected' : ''}>Price: Low to High</option>
            <option value="price-desc"${config.defaultSort === 'price-desc' ? ' selected' : ''}>Price: High to Low</option>
            <option value="year-desc"${config.defaultSort === 'year-desc' ? ' selected' : ''}>Model Year: Newest</option>
            <option value="length-desc"${config.defaultSort === 'length-desc' ? ' selected' : ''}>Length: Longest</option>
          </select>
        </label>
      </div>
      <div class="bdsg-bar-meta">
        <div class="bdsg-status-tabs" role="tablist" aria-label="Filter by availability" data-bdsg-status-tabs>
          <button type="button" class="bdsg-tab is-active" data-bdsg-status="all" aria-selected="true">All</button>
          <button type="button" class="bdsg-tab" data-bdsg-status="available" aria-selected="false">Available</button>
          <button type="button" class="bdsg-tab" data-bdsg-status="pending" aria-selected="false">Sale Pending</button>
          ${config.showComingSoon ? `<button type="button" class="bdsg-tab" data-bdsg-status="draft" aria-selected="false">Coming Soon</button>` : ''}
          ${config.showSoldBoats ? `<button type="button" class="bdsg-tab" data-bdsg-status="sold" aria-selected="false">Sold</button>` : ''}
        </div>
        <span class="bdsg-count" data-bdsg-count>Showing ${visibleBoats.length} of ${visibleBoats.length} vessels</span>
      </div>
    </div>`
    : '';

  const scopedCss = `
body:not(.sqs-edit-mode-active) .fluid-engine:has(> .fe-block:only-child #${rootId}) {
  grid-template-rows: auto !important;
  min-height: 0 !important;
}
body:not(.sqs-edit-mode-active) .fluid-engine > .fe-block:only-child:has(#${rootId}) {
  grid-row: 1 / -1 !important;
}
#${rootId}, #${rootId} *, #${rootId} *::before, #${rootId} *::after {
  box-sizing: border-box;
}
#${rootId} {
  --bdsg-bg: #ffffff;
  --bdsg-surface: #f6f6f5;
  --bdsg-border: #e4e4e2;
  --bdsg-ink: #141416;
  --bdsg-muted: #55575e;
  --bdsg-subtle: #767880;
  position: relative;
  display: block;
  width: 100%;
  max-width: 1320px;
  margin: 0 auto;
  padding: 20px 16px 56px;
  color: var(--bdsg-ink);
  font-family: "DM Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  line-height: 1.5;
  text-align: left;
  -webkit-font-smoothing: antialiased;
}
#${rootId} img {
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
#${rootId} .bdsg-sr {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
#${rootId} .bdsg-header {
  margin-bottom: 24px;
}
#${rootId} .bdsg-title {
  margin: 0;
  font-family: "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  font-size: clamp(1.6rem, 2.8vw, 2.25rem);
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--bdsg-ink);
  line-height: 1.2;
}
#${rootId} .bdsg-subtitle {
  margin: 6px 0 0;
  font-size: 15px;
  color: var(--bdsg-muted);
  max-width: 66ch;
}
#${rootId} .bdsg-controls {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 16px;
  margin-bottom: 24px;
  background: var(--bdsg-surface);
  border: 1px solid var(--bdsg-border);
  border-radius: 8px;
}
#${rootId} .bdsg-control-row {
  display: grid;
  grid-template-columns: minmax(220px, 1.6fr) repeat(3, minmax(0, 1fr));
  gap: 10px;
}
#${rootId} .bdsg-input,
#${rootId} .bdsg-select {
  width: 100%;
  height: 42px;
  padding: 0 12px;
  font: inherit;
  font-size: 14px;
  color: var(--bdsg-ink);
  background: var(--bdsg-bg);
  border: 1px solid #d5d5d2;
  border-radius: 6px;
  transition: border-color 150ms ease;
}
#${rootId} .bdsg-input:focus,
#${rootId} .bdsg-select:focus {
  outline: 2px solid #141416;
  outline-offset: 1px;
  border-color: #141416;
}
#${rootId} .bdsg-bar-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
#${rootId} .bdsg-status-tabs {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 4px;
  padding: 4px;
  background: #eaeae8;
  border-radius: 6px;
}
#${rootId} .bdsg-tab {
  appearance: none;
  border: 0;
  background: transparent;
  color: var(--bdsg-muted);
  font: inherit;
  font-size: 13px;
  font-weight: 500;
  padding: 6px 12px;
  border-radius: 4px;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 150ms ease, color 150ms ease;
}
#${rootId} .bdsg-tab:hover {
  color: var(--bdsg-ink);
}
#${rootId} .bdsg-tab.is-active {
  background: var(--bdsg-bg);
  color: var(--bdsg-ink);
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06);
}
#${rootId} .bdsg-count {
  font-size: 13px;
  color: var(--bdsg-muted);
  font-variant-numeric: tabular-nums;
}
#${rootId} .bdsg-grid {
  display: grid;
  grid-template-columns: repeat(${config.columnsDesktop}, minmax(0, 1fr));
  gap: 24px;
}
#${rootId} .bdsg-grid.is-cols-2 {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
#${rootId} .bdsg-grid.is-cols-3 {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}
#${rootId} .bdsg-card {
  display: flex;
  flex-direction: column;
  background: var(--bdsg-bg);
  border: 1px solid var(--bdsg-border);
  border-radius: 8px;
  overflow: hidden;
  transition: transform 180ms cubic-bezier(0.16, 1, 0.3, 1), border-color 180ms ease;
}
#${rootId} .bdsg-card:hover {
  transform: translateY(-2px);
  border-color: var(--bdsg-ink);
}
#${rootId} .bdsg-card.is-hidden {
  display: none !important;
}
#${rootId} .bdsg-card-link {
  display: flex;
  flex-direction: column;
  height: 100%;
  text-decoration: none;
  color: inherit;
}
#${rootId} .bdsg-media {
  position: relative;
  width: 100%;
  aspect-ratio: 4 / 3;
  background: var(--bdsg-surface);
  overflow: hidden;
}
#${rootId} .bdsg-media img {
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
  transition: transform 280ms ease !important;
}
#${rootId} .bdsg-card:hover .bdsg-media img {
  transform: scale(1.02) !important;
}
#${rootId} .bdsg-media-empty {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  font-weight: 600;
  color: var(--bdsg-muted);
}
#${rootId} .bdsg-status-tag {
  position: absolute;
  top: 12px;
  left: 12px;
  z-index: 2;
  padding: 4px 10px;
  border-radius: 4px;
  font-size: 11.5px;
  font-weight: 600;
  letter-spacing: 0.01em;
  background: #141416;
  color: #ffffff;
}
#${rootId} .bdsg-status-tag.is-red {
  background: #dc2626;
}
#${rootId} .bdsg-body {
  display: flex;
  flex-direction: column;
  flex: 1;
  padding: 18px;
}
#${rootId} .bdsg-kicker {
  margin: 0 0 4px;
  font-size: 12px;
  color: var(--bdsg-subtle);
}
#${rootId} .bdsg-card-title {
  margin: 0 0 6px;
  font-family: "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  font-size: 17px;
  font-weight: 700;
  line-height: 1.3;
  letter-spacing: -0.015em;
  color: var(--bdsg-ink);
}
#${rootId} .bdsg-meta {
  margin: 0;
  font-size: 13px;
  color: var(--bdsg-muted);
  font-variant-numeric: tabular-nums;
}
#${rootId} .bdsg-features {
  margin: 8px 0 0;
  font-size: 12px;
  font-weight: 500;
  color: var(--bdsg-ink);
}
#${rootId} .bdsg-foot {
  margin-top: auto;
  padding-top: 14px;
  margin-top: 14px;
  border-top: 1px solid var(--bdsg-border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
#${rootId} .bdsg-price {
  font-family: "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  font-size: 16px;
  font-weight: 700;
  color: var(--bdsg-ink);
  font-variant-numeric: tabular-nums;
}
#${rootId} .bdsg-cta {
  font-size: 13px;
  font-weight: 600;
  color: var(--bdsg-ink);
  white-space: nowrap;
}
#${rootId} .bdsg-empty {
  display: none;
  padding: 48px 20px;
  text-align: center;
  border: 1px solid var(--bdsg-border);
  border-radius: 8px;
  background: var(--bdsg-surface);
  color: var(--bdsg-muted);
  font-size: 14px;
}
#${rootId} .bdsg-empty.is-visible {
  display: block;
}
@media (max-width: 1024px) {
  #${rootId} .bdsg-grid,
  #${rootId} .bdsg-grid.is-cols-2,
  #${rootId} .bdsg-grid.is-cols-3 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  #${rootId} .bdsg-control-row {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 640px) {
  #${rootId} .bdsg-grid,
  #${rootId} .bdsg-grid.is-cols-2,
  #${rootId} .bdsg-grid.is-cols-3,
  #${rootId} .bdsg-control-row {
    grid-template-columns: minmax(0, 1fr);
  }
}
`.trim();

  const fsProjectId = firebaseConfig.projectId || '';
  const fsDatabaseId = firebaseConfig.firestoreDatabaseId || '(default)';
  const fsApiKey = firebaseConfig.apiKey || '';

  const scopedJs = `
(function () {
  var root = document.getElementById('${rootId}');
  if (!root || root.dataset.bdsgInit === '1') return;
  root.dataset.bdsgInit = '1';

  var FS_BASE = ${JSON.stringify(
    `https://firestore.googleapis.com/v1/projects/${fsProjectId}/databases/${fsDatabaseId}/documents`
  )};
  var FS_KEY = ${JSON.stringify(`?key=${encodeURIComponent(fsApiKey)}`)};
  var DEFAULT_BASE_URL = ${JSON.stringify(baseUrl)};
  var DEFAULT_BROKERAGE = ${JSON.stringify(brokerageName)};
  var liveConfig = ${escapeJsonForScript(config)};

  var headerEl = root.querySelector('[data-bdsg-header]');
  var titleEl = root.querySelector('[data-bdsg-title]');
  var subtitleEl = root.querySelector('[data-bdsg-subtitle]');
  var controlsEl = root.querySelector('[data-bdsg-controls]');
  var grid = root.querySelector('[data-bdsg-grid]');
  var cards = Array.prototype.slice.call(root.querySelectorAll('[data-bdsg-card]'));
  var searchEl = root.querySelector('[data-bdsg-search]');
  var categoryEl = root.querySelector('[data-bdsg-category]');
  var trailerEl = root.querySelector('[data-bdsg-trailer]');
  var sortEl = root.querySelector('[data-bdsg-sort]');
  var tabsWrap = root.querySelector('[data-bdsg-status-tabs]');
  var countEl = root.querySelector('[data-bdsg-count]');
  var emptyEl = root.querySelector('[data-bdsg-empty]');
  var activeStatus = 'all';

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

  function parseLen(v) {
    var m = String(v || '').match(/[\\d.]+/);
    return m ? parseFloat(m[0]) || 0 : 0;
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

  function bindStatusTabs() {
    var statusBtns = Array.prototype.slice.call(root.querySelectorAll('[data-bdsg-status]'));
    statusBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        activeStatus = btn.getAttribute('data-bdsg-status') || 'all';
        statusBtns.forEach(function (b) {
          var on = b === btn;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        applyFilters();
      });
    });
  }

  function applyFilters() {
    var q = searchEl ? (searchEl.value || '').trim().toLowerCase() : '';
    var cat = categoryEl ? categoryEl.value : 'all';
    var trailer = trailerEl ? trailerEl.value : 'all';
    var sort = sortEl ? sortEl.value : 'featured';

    var sorted = cards.slice().sort(function (a, b) {
      if (sort === 'price-asc') return (Number(a.dataset.price) || 9e9) - (Number(b.dataset.price) || 9e9);
      if (sort === 'price-desc') return (Number(b.dataset.price) || 0) - (Number(a.dataset.price) || 0);
      if (sort === 'year-desc') return (Number(b.dataset.year) || 0) - (Number(a.dataset.year) || 0);
      if (sort === 'length-desc') return (Number(b.dataset.length) || 0) - (Number(a.dataset.length) || 0);
      return (Number(a.dataset.order) || 0) - (Number(b.dataset.order) || 0);
    });

    var visible = 0;
    sorted.forEach(function (card) {
      var matchStatus = activeStatus === 'all' || card.dataset.status === activeStatus;
      var matchCat = cat === 'all' || card.dataset.category === cat;
      var matchTrailer = trailer === 'all' || card.dataset.trailer === trailer;
      var matchSearch = !q || (card.dataset.search || '').indexOf(q) !== -1;
      var show = matchStatus && matchCat && matchTrailer && matchSearch;
      card.classList.toggle('is-hidden', !show);
      if (show) visible += 1;
      if (grid) grid.appendChild(card);
    });

    if (countEl) countEl.textContent = 'Showing ' + visible + ' of ' + cards.length + ' vessels';
    if (emptyEl) emptyEl.classList.toggle('is-visible', visible === 0);
  }

  function renderLiveGrid(items, siteConfig) {
    if (!grid || !items || !items.length) return;
    var cfg = Object.assign({}, liveConfig, siteConfig && siteConfig.gridConfig ? siteConfig.gridConfig : {});
    var brokerage = (siteConfig && siteConfig.brokerageName) || DEFAULT_BROKERAGE;
    var siteBase = ((siteConfig && siteConfig.siteBaseUrl) || DEFAULT_BASE_URL).replace(/\\/+$/, '');

    if (titleEl) {
      titleEl.textContent = cfg.gridTitle || '';
      titleEl.style.display = cfg.gridTitle ? '' : 'none';
    }
    if (subtitleEl) {
      subtitleEl.textContent = cfg.gridSubtitle || '';
      subtitleEl.style.display = cfg.gridSubtitle ? '' : 'none';
    }
    if (headerEl) {
      headerEl.style.display = (cfg.gridTitle || cfg.gridSubtitle) ? '' : 'none';
    }
    if (controlsEl) {
      controlsEl.style.display = cfg.showSearchAndFilters === false ? 'none' : '';
    }
    grid.classList.toggle('is-cols-2', cfg.columnsDesktop === 2);
    grid.classList.toggle('is-cols-3', cfg.columnsDesktop !== 2);

    var filtered = items.filter(function (boat) {
      if (!boat || boat.showInGrid === false) return false;
      if (boat.status === 'archived') return false;
      if (boat.status === 'sold' && !cfg.showSoldBoats) return false;
      if (boat.status === 'draft' && !cfg.showComingSoon) return false;
      return true;
    }).sort(function (a, b) {
      var oa = typeof a.gridOrder === 'number' ? a.gridOrder : 9999;
      var ob = typeof b.gridOrder === 'number' ? b.gridOrder : 9999;
      if (oa !== ob) return oa - ob;
      return (Number(b.year) || 0) - (Number(a.year) || 0);
    });

    var targetAttr = cfg.linkTarget === '_blank' ? ' target="_blank" rel="noopener noreferrer"' : '';
    var catSet = {};
    var html = filtered.map(function (boat, index) {
      if (boat.boatClass) catSet[boat.boatClass] = true;
      var href = safeUrl(boat.listingUrl) || (siteBase + '/' + encodeURIComponent(boat.id || ''));
      var photoUrl = safeUrl(boat.primaryPhotoUrl);
      var photoAlt = boat.primaryPhotoAlt || boat.title || 'Boat for sale';
      var tag = String(boat.gridBadge || '').trim();
      var metaParts = [
        boat.lengthFt ? boat.lengthFt + ' ft' : '',
        boat.location ? String(boat.location).split('\\u2014')[0].trim() : '',
        boat.engineHours || ''
      ].filter(Boolean);
      var featureParts = [
        boat.trailerIncluded ? 'Trailer Included' : '',
        boat.hasVirtualTour ? '360\\u00b0 Tour' : '',
        boat.hasYoutubeVideo ? 'Video' : ''
      ].filter(Boolean);
      var searchText = [
        boat.title, boat.make, boat.model, boat.boatClass,
        boat.location, boat.engineSummary, boat.priceDisplayNote
      ].filter(Boolean).join(' ').toLowerCase();

      return '<article class="bdsg-card' + (boat.status === 'sold' ? ' is-sold' : '') + '"' +
        ' data-bdsg-card data-order="' + index + '"' +
        ' data-featured="' + (boat.featuredInGrid ? '1' : '0') + '"' +
        ' data-status="' + escHtml(boat.status || 'available') + '"' +
        ' data-category="' + escHtml(boat.boatClass || '') + '"' +
        ' data-trailer="' + (boat.trailerIncluded ? 'included' : 'excluded') + '"' +
        ' data-price="' + (Number(boat.price) || 0) + '"' +
        ' data-year="' + (Number(boat.year) || 0) + '"' +
        ' data-length="' + parseLen(boat.lengthFt) + '"' +
        ' data-search="' + escHtml(searchText) + '">' +
        '<a href="' + escHtml(href) + '" class="bdsg-card-link"' + targetAttr + '>' +
          '<div class="bdsg-media">' +
            (photoUrl
              ? '<img src="' + escHtml(photoUrl) + '" alt="' + escHtml(photoAlt) + '" width="800" height="600" loading="' + (index < 6 ? 'eager' : 'lazy') + '" decoding="async" />'
              : '<div class="bdsg-media-empty">' + escHtml(boat.make || brokerage) + '</div>') +
            (tag ? '<span class="bdsg-status-tag' + (isRedTag(tag) ? ' is-red' : '') + '">' + escHtml(tag) + '</span>' : '') +
          '</div>' +
          '<div class="bdsg-body">' +
            '<p class="bdsg-kicker">' + escHtml([boat.boatClass || boat.condition, boat.condition === 'New' ? 'New' : ''].filter(Boolean).join(' \\u00b7 ')) + '</p>' +
            '<h3 class="bdsg-card-title">' + escHtml(boat.title || '') + '</h3>' +
            '<p class="bdsg-meta">' + escHtml(metaParts.join(' \\u00b7 ') || boat.make || '') + '</p>' +
            (featureParts.length ? '<p class="bdsg-features">' + escHtml(featureParts.join(' \\u00b7 ')) + '</p>' : '') +
            '<div class="bdsg-foot">' +
              '<span class="bdsg-price">' + escHtml(fmtCurrency(boat.price, boat.currency)) + '</span>' +
              '<span class="bdsg-cta">' + (boat.status === 'sold' ? 'View Details' : 'Learn More') + ' \\u2192</span>' +
            '</div>' +
          '</div>' +
        '</a></article>';
    }).join('');

    grid.innerHTML = html;
    cards = Array.prototype.slice.call(root.querySelectorAll('[data-bdsg-card]'));

    if (categoryEl) {
      var prevCat = categoryEl.value;
      var cats = Object.keys(catSet).sort(function (a, b) { return a.localeCompare(b); });
      categoryEl.innerHTML = '<option value="all">All Categories</option>' + cats.map(function (c) {
        return '<option value="' + escHtml(c) + '">' + escHtml(c) + '</option>';
      }).join('');
      if (prevCat && (prevCat === 'all' || catSet[prevCat])) {
        categoryEl.value = prevCat;
      } else if (cfg.defaultCategory && (cfg.defaultCategory === 'all' || catSet[cfg.defaultCategory])) {
        categoryEl.value = cfg.defaultCategory;
      }
    }

    if (tabsWrap) {
      var tabs = [
        ['all', 'All'],
        ['available', 'Available'],
        ['pending', 'Sale Pending']
      ];
      if (cfg.showComingSoon) tabs.push(['draft', 'Coming Soon']);
      if (cfg.showSoldBoats) tabs.push(['sold', 'Sold']);
      if (!tabs.some(function (t) { return t[0] === activeStatus; })) activeStatus = 'all';
      tabsWrap.innerHTML = tabs.map(function (t) {
        var on = t[0] === activeStatus;
        return '<button type="button" class="bdsg-tab' + (on ? ' is-active' : '') + '" data-bdsg-status="' + t[0] + '" aria-selected="' + (on ? 'true' : 'false') + '">' + t[1] + '</button>';
      }).join('');
      bindStatusTabs();
    }

    var jsonLdNode = document.querySelector('script[data-bdsg-jsonld]');
    if (jsonLdNode) {
      try {
        jsonLdNode.textContent = JSON.stringify({
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          name: (cfg.gridTitle || 'Boat Inventory') + ' — ' + brokerage,
          numberOfItems: filtered.length,
          itemListElement: filtered.map(function (boat, idx) {
            var href = safeUrl(boat.listingUrl) || (siteBase + '/' + encodeURIComponent(boat.id || ''));
            var img = safeUrl(boat.primaryPhotoUrl);
            var offer = {
              '@type': 'Offer',
              url: href,
              priceCurrency: boat.currency === 'USD' ? 'USD' : 'CAD',
              availability: boat.status === 'available'
                ? 'https://schema.org/InStock'
                : boat.status === 'pending'
                  ? 'https://schema.org/LimitedAvailability'
                  : boat.status === 'sold'
                    ? 'https://schema.org/SoldOut'
                    : 'https://schema.org/PreOrder'
            };
            if (Number(boat.price) > 0) offer.price = String(boat.price);
            var prod = {
              '@type': 'Product',
              name: boat.title,
              url: href,
              category: boat.boatClass || 'Boat',
              brand: { '@type': 'Brand', name: boat.make || brokerage },
              offers: offer
            };
            if (img) prod.image = img;
            return { '@type': 'ListItem', position: idx + 1, url: href, item: prod };
          })
        });
      } catch (e) {}
    }

    applyFilters();
  }

  function syncLiveInventory() {
    if (!window.fetch || !FS_BASE) return;
    var catalogReq = fetch(FS_BASE + ':runQuery' + FS_KEY, {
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
    }).then(function (res) { return res.ok ? res.json() : []; }).catch(function () { return []; });

    var configReq = fetch(FS_BASE + '/publicSiteConfig/default' + FS_KEY, {
      cache: 'no-store'
    }).then(function (res) { return res.ok ? res.json() : null; }).catch(function () { return null; });

    Promise.all([catalogReq, configReq]).then(function (results) {
      var rows = Array.isArray(results[0]) ? results[0] : [];
      var liveItems = rows
        .map(function (r) { return r && r.document ? fromFsDoc(r.document) : null; })
        .filter(Boolean);
      var liveSiteCfg = results[1] ? fromFsDoc(results[1]) : null;
      if (liveItems.length > 0) {
        renderLiveGrid(liveItems, liveSiteCfg);
      }
    }).catch(function () {});
  }

  if (searchEl) searchEl.addEventListener('input', applyFilters);
  if (categoryEl) categoryEl.addEventListener('change', applyFilters);
  if (trailerEl) trailerEl.addEventListener('change', applyFilters);
  if (sortEl) sortEl.addEventListener('change', applyFilters);

  bindStatusTabs();
  applyFilters();
  syncLiveInventory();
})();
`.trim();

  const squarespaceGridCode = `<!-- Bentley Dockside Boat Sales — Live Auto-Sync SEO Listings Grid (${visibleBoats.length} Vessels) -->
<script type="application/ld+json" data-bdsg-jsonld>
${jsonLdString}
</script>
<style>
${scopedCss}
</style>
<section id="${rootId}" aria-label="${escapeHtml(config.gridTitle)}">
  <header class="bdsg-header" data-bdsg-header${!config.gridTitle && !config.gridSubtitle ? ' style="display:none"' : ''}>
    <h2 class="bdsg-title" data-bdsg-title${!config.gridTitle ? ' style="display:none"' : ''}>${escapeHtml(config.gridTitle)}</h2>
    <p class="bdsg-subtitle" data-bdsg-subtitle${!config.gridSubtitle ? ' style="display:none"' : ''}>${escapeHtml(config.gridSubtitle)}</p>
  </header>
  ${filtersHtml}
  <div class="bdsg-grid is-cols-${config.columnsDesktop}" data-bdsg-grid>
    ${cardsHtml}
  </div>
  <div class="bdsg-empty" data-bdsg-empty>
    No boats match your current filters. Clear search or switch category to view all vessels.
  </div>
</section>
<script>
${scopedJs}
</script>`.trim();

  const appOrigin =
    options?.appOrigin || (typeof window !== 'undefined' ? window.location.origin : baseUrl);
  const iframeEmbedCode = generateLiveGridIframeSnippet(
    appOrigin,
    config,
    options?.autoResizeIframe ?? true
  );

  return {
    squarespaceGridCode,
    iframeEmbedCode,
    jsonLdString,
    visibleCount: visibleBoats.length,
    categories,
    byteSize: new Blob([squarespaceGridCode]).size,
  };
}

export function filterGridListings(
  listings: BoatListing[],
  gridConfig: GridConfig,
  filters: {
    search: string;
    category: string;
    trailer: TrailerFilterValue;
    status: string;
    sort: string;
  }
): BoatListing[] {
  const baseVisible = getGridVisibleListings(listings, gridConfig);
  const q = filters.search.trim().toLowerCase();

  const matched = baseVisible.filter((boat) => {
    if (filters.status !== 'all' && boat.status !== filters.status) return false;
    if (filters.category !== 'all' && boat.boatClass !== filters.category) return false;
    if (filters.trailer === 'included' && !boat.trailerIncluded) return false;
    if (filters.trailer === 'excluded' && boat.trailerIncluded) return false;
    if (!q) return true;
    return (
      boat.title.toLowerCase().includes(q) ||
      boat.make.toLowerCase().includes(q) ||
      boat.model.toLowerCase().includes(q) ||
      boat.boatClass.toLowerCase().includes(q) ||
      boat.location.toLowerCase().includes(q) ||
      boat.keySpecs.engineSummary.toLowerCase().includes(q) ||
      boat.stockNumber.toLowerCase().includes(q)
    );
  });

  return [...matched].sort((a, b) => {
    if (filters.sort === 'price-asc') {
      return (a.price || 9e9) - (b.price || 9e9);
    }
    if (filters.sort === 'price-desc') {
      return (b.price || 0) - (a.price || 0);
    }
    if (filters.sort === 'year-desc') {
      return (b.year || 0) - (a.year || 0);
    }
    if (filters.sort === 'length-desc') {
      return parseLengthNumeric(b.keySpecs.lengthFt) - parseLengthNumeric(a.keySpecs.lengthFt);
    }
    return a.gridOrder - b.gridOrder;
  });
}
