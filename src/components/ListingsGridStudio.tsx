import React, { useMemo, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  ExternalLink,
  Globe,
  Monitor,
  Smartphone,
} from 'lucide-react';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  BoatListing,
  BrokerageSettings,
  GridConfig,
  GridSortOption,
  TrailerFilterValue,
  sanitizeGridConfig,
} from '../types/listing';
import {
  generateSquarespaceGridBundle,
  getGridCategories,
} from '../lib/squarespaceGridGenerator';
import { PublicGridEmbedView } from './PublicGridEmbedView';

interface ListingsGridStudioProps {
  listings: BoatListing[];
  settings: BrokerageSettings;
  isCloudSynced: boolean;
  onUpdateGridConfig: (next: GridConfig) => void;
  onSelectEditBoat: (listingId: string) => void;
  onSelectPreviewBoat: (listingId: string) => void;
  onSyncPublicCatalog?: () => void;
  isSyncingPublic?: boolean;
}

export function ListingsGridStudio({
  listings,
  settings,
  isCloudSynced,
  onUpdateGridConfig,
  onSelectEditBoat,
  onSelectPreviewBoat,
  onSyncPublicCatalog,
  isSyncingPublic = false,
}: ListingsGridStudioProps) {
  const config = useMemo(() => sanitizeGridConfig(settings.gridConfig), [settings.gridConfig]);
  const categories = useMemo(() => getGridCategories(listings), [listings]);

  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [exportTab, setExportTab] = useState<'standalone' | 'iframe' | 'website-app'>('standalone');
  const [autoResizeIframe, setAutoResizeIframe] = useState(true);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const appOrigin =
    typeof window !== 'undefined' ? window.location.origin : settings.siteBaseUrl;

  const websiteAppSyncPrompt = useMemo(
    () =>
      `Connect this Bentley Dockside Website app live to the Bentley Dockside Dashboard Firestore database so every dashboard change updates here automatically in real time (including prices, photos, specs, 360° CloudPano tours, YouTube videos, sort order, visibility, grid layout settings, and Main Image Tags).

Use this exact Firebase client configuration (read-only public collections — do NOT provision a new database):
- projectId: "${firebaseConfig.projectId}"
- firestoreDatabaseId: "${firebaseConfig.firestoreDatabaseId}"
- apiKey: "${firebaseConfig.apiKey}"
- authDomain: "${firebaseConfig.authDomain}"
- appId: "${firebaseConfig.appId}"

Initialize Firestore explicitly with:
const db = getFirestore(app, "${firebaseConfig.firestoreDatabaseId}");

Subscribe in real time (onSnapshot) to these 3 public collections:
1. Listings Grid cards: query(collection(db, "publicCatalog"), where("showInGrid", "==", true), limit(50)) — sort by gridOrder ascending, then year descending.
2. Full Boat Pages: query(collection(db, "publicPages"), where("isPublished", "==", true), limit(50)) — match each boat by id or urlSlug.
3. Grid Display Config: doc(db, "publicSiteConfig", "default") — read gridTitle, gridSubtitle, columnsDesktop, showSoldBoats, showComingSoon, showSearchAndFilters, defaultCategory, defaultTrailerFilter, defaultSort, linkTarget.

Main Image Tag rules (field: gridBadge):
- Display the tag in the top-left corner of each boat's main image on both the Listings Grid cards and individual boat pages.
- If gridBadge is empty (""), show NO tag on the image.
- Red badge (#DC2626 background, white text) for: "Sale Pending" and "Sold" (case-insensitive).
- Black badge (#141416 background, white text) for all other tags (e.g., "New Arrival", "Unique Buy", "Great Value", "New Price!", "Coming Soon").`,
    []
  );

  const bundle = useMemo(
    () =>
      generateSquarespaceGridBundle(listings, settings, {
        appOrigin,
        autoResizeIframe,
      }),
    [listings, settings, appOrigin, autoResizeIframe]
  );

  const updateConfig = (patch: Partial<GridConfig>) => {
    onUpdateGridConfig({ ...config, ...patch });
  };

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2200);
  };

  const activeSnippet =
    exportTab === 'standalone'
      ? bundle.squarespaceGridCode
      : exportTab === 'iframe'
        ? bundle.iframeEmbedCode
        : websiteAppSyncPrompt;

  return (
    <div className="max-w-[1360px] mx-auto px-6 py-8 space-y-8">
      {/* Studio Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#55575E] mb-1.5">
            {settings.brokerageName} · {bundle.visibleCount} Vessels Published · bentleydockside.com/listings
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#141416]">
            Listings Grid Studio &amp; Export
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {isCloudSynced && onSyncPublicCatalog && (
            <button
              type="button"
              disabled={isSyncingPublic}
              onClick={onSyncPublicCatalog}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#141416] bg-white border border-[#D5D5D2] rounded-md hover:border-[#141416] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Globe className="w-3.5 h-3.5" />
              {isSyncingPublic ? 'Syncing to Website...' : 'Sync All to Website Now'}
            </button>
          )}
          <button
            type="button"
            onClick={() => void copyText('header-grid', bundle.squarespaceGridCode)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#141416] rounded-md hover:bg-[#2B2C31] transition-colors cursor-pointer whitespace-nowrap"
          >
            {copiedKey === 'header-grid' ? (
              <>
                <Check className="w-3.5 h-3.5" />
                Copied Grid Code
              </>
            ) : (
              <>
                <Code2 className="w-3.5 h-3.5" />
                Copy Squarespace Grid Code
              </>
            )}
          </button>
        </div>
      </div>

      {/* Controls + Export Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Grid Configuration Controls */}
        <section className="lg:col-span-5 bg-white border border-[#E4E4E2] rounded-lg p-6 space-y-5">
          <div className="border-b border-[#E4E4E2] pb-3">
            <h2 className="text-base font-semibold text-[#141416]">Grid Layout &amp; Filters</h2>
            <p className="text-xs text-[#55575E] mt-0.5">
              Changes immediately update both the live preview below and your Squarespace grid export.
            </p>
          </div>

          <div className="space-y-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#141416]">Grid Heading</span>
              <input
                type="text"
                maxLength={120}
                value={config.gridTitle}
                onChange={(e) => updateConfig({ gridTitle: e.target.value })}
                placeholder="Current Boat Inventory"
                className="w-full px-3 py-2 text-sm border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#141416]">Grid Subtitle</span>
              <textarea
                rows={2}
                maxLength={260}
                value={config.gridSubtitle}
                onChange={(e) => updateConfig({ gridSubtitle: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#141416]">Default Category</span>
                <select
                  value={config.defaultCategory}
                  onChange={(e) => updateConfig({ defaultCategory: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
                >
                  <option value="all">All Categories</option>
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#141416]">Default Trailer Filter</span>
                <select
                  value={config.defaultTrailerFilter}
                  onChange={(e) =>
                    updateConfig({ defaultTrailerFilter: e.target.value as TrailerFilterValue })
                  }
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
                >
                  <option value="all">All Boats</option>
                  <option value="included">Trailer Included</option>
                  <option value="excluded">Boat Only</option>
                </select>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#141416]">Default Sort Order</span>
                <select
                  value={config.defaultSort}
                  onChange={(e) => updateConfig({ defaultSort: e.target.value as GridSortOption })}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
                >
                  <option value="featured">Custom Dashboard Order</option>
                  <option value="price-asc">Price: Low to High</option>
                  <option value="price-desc">Price: High to Low</option>
                  <option value="year-desc">Model Year: Newest</option>
                  <option value="length-desc">Length: Longest</option>
                </select>
              </label>

              <div className="space-y-1.5">
                <span className="text-xs font-medium text-[#141416] block">Desktop Columns</span>
                <div className="grid grid-cols-2 gap-1 p-1 bg-[#ECECEB] rounded-md">
                  {([2, 3] as const).map((cols) => (
                    <button
                      key={cols}
                      type="button"
                      onClick={() => updateConfig({ columnsDesktop: cols })}
                      className={`py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                        config.columnsDesktop === cols
                          ? 'bg-white text-[#141416] shadow-xs'
                          : 'text-[#55575E] hover:text-[#141416]'
                      }`}
                    >
                      {cols} Columns
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-xs font-medium text-[#141416] block">
                Card Link Behavior (“Learn More”)
              </span>
              <div className="grid grid-cols-2 gap-1 p-1 bg-[#ECECEB] rounded-md">
                {(
                  [
                    ['_self', 'Same Window'],
                    ['_blank', 'New Tab'],
                  ] as const
                ).map(([target, label]) => (
                  <button
                    key={target}
                    type="button"
                    onClick={() => updateConfig({ linkTarget: target })}
                    className={`py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                      config.linkTarget === target
                        ? 'bg-white text-[#141416] shadow-xs'
                        : 'text-[#55575E] hover:text-[#141416]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-[#E4E4E2] space-y-2.5">
              <label className="flex items-center gap-2.5 text-sm text-[#141416] cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.showSearchAndFilters}
                  onChange={(e) => updateConfig({ showSearchAndFilters: e.target.checked })}
                  className="w-4 h-4 accent-[#141416]"
                />
                <span>Show interactive search, category &amp; trailer filter bar</span>
              </label>

              <label className="flex items-center gap-2.5 text-sm text-[#141416] cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.showComingSoon}
                  onChange={(e) => updateConfig({ showComingSoon: e.target.checked })}
                  className="w-4 h-4 accent-[#141416]"
                />
                <span>Include “Coming Soon” / Draft vessels in grid</span>
              </label>

              <label className="flex items-center gap-2.5 text-sm text-[#141416] cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.showSoldBoats}
                  onChange={(e) => updateConfig({ showSoldBoats: e.target.checked })}
                  className="w-4 h-4 accent-[#141416]"
                />
                <span>Include “Sold” vessels in grid</span>
              </label>
            </div>
          </div>
        </section>

        {/* Right: Squarespace Grid Export Code */}
        <section className="lg:col-span-7 bg-white border border-[#E4E4E2] rounded-lg p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E4E2] pb-3">
            <div>
              <h2 className="text-base font-semibold text-[#141416]">
                Deploy to bentleydockside.com/listings
              </h2>
              <p className="text-xs text-[#55575E] mt-0.5">
                Paste once into Squarespace — both options automatically update live whenever you change boats, prices, tags, order, or grid filters in this dashboard.
              </p>
            </div>
            <div className="inline-flex items-center gap-1 p-1 bg-[#ECECEB] rounded-md">
              <button
                type="button"
                onClick={() => setExportTab('standalone')}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                  exportTab === 'standalone'
                    ? 'bg-white text-[#141416] shadow-xs'
                    : 'text-[#55575E] hover:text-[#141416]'
                }`}
              >
                Standalone SEO Code
              </button>
              <button
                type="button"
                onClick={() => setExportTab('iframe')}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                  exportTab === 'iframe'
                    ? 'bg-white text-[#141416] shadow-xs'
                    : 'text-[#55575E] hover:text-[#141416]'
                }`}
              >
                Live Iframe Embed
              </button>
              <button
                type="button"
                onClick={() => setExportTab('website-app')}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                  exportTab === 'website-app'
                    ? 'bg-white text-[#141416] shadow-xs'
                    : 'text-[#55575E] hover:text-[#141416]'
                }`}
              >
                Website App Sync
              </button>
            </div>
          </div>

          {exportTab === 'standalone' ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#55575E]">
                <span>
                  {bundle.visibleCount} crawlable links · Live Auto-Sync · ItemList JSON-LD · {(bundle.byteSize / 1024).toFixed(1)} KB
                </span>
                <button
                  type="button"
                  onClick={() => void copyText('standalone', bundle.squarespaceGridCode)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#141416] rounded hover:bg-[#2B2C31] cursor-pointer"
                >
                  {copiedKey === 'standalone' ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy Squarespace Grid Code
                    </>
                  )}
                </button>
              </div>
              <pre className="p-4 bg-[#141416] text-[#F4F4F2] text-xs font-mono rounded-md overflow-x-auto max-h-[340px] leading-relaxed">
                <code>{activeSnippet}</code>
              </pre>
            </div>
          ) : exportTab === 'iframe' ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 text-xs text-[#141416] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoResizeIframe}
                    onChange={(e) => setAutoResizeIframe(e.target.checked)}
                    className="w-4 h-4 accent-[#141416]"
                  />
                  <span>Include auto-resize script (matches bentleydockside:resize)</span>
                </label>
                <div className="flex items-center gap-2">
                  <a
                    href={`${appOrigin}/?embed=true`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#141416] bg-white border border-[#D5D5D2] rounded hover:border-[#141416]"
                  >
                    Open Embed URL
                    <ExternalLink className="w-3 h-3" />
                  </a>
                  <button
                    type="button"
                    onClick={() => void copyText('iframe', bundle.iframeEmbedCode)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#141416] rounded hover:bg-[#2B2C31] cursor-pointer"
                  >
                    {copiedKey === 'iframe' ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy Iframe Snippet
                      </>
                    )}
                  </button>
                </div>
              </div>
              <pre className="p-4 bg-[#141416] text-[#F4F4F2] text-xs font-mono rounded-md overflow-x-auto max-h-[340px] leading-relaxed">
                <code>{activeSnippet}</code>
              </pre>
              <p className="text-xs text-[#55575E]">
                Changes made while signed in sync automatically in real time to both the Standalone SEO Code block and the Live Iframe Embed on bentleydockside.com.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#55575E]">
                <span>
                  Paste this prompt once into your separate <strong>Bentley Dockside Website</strong> app so it reads all live boats, grid settings, and Black/Red image tags directly from this dashboard.
                </span>
                <button
                  type="button"
                  onClick={() => void copyText('website-app', websiteAppSyncPrompt)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#141416] rounded hover:bg-[#2B2C31] cursor-pointer whitespace-nowrap"
                >
                  {copiedKey === 'website-app' ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      Copied Sync Prompt
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy Prompt for Website App
                    </>
                  )}
                </button>
              </div>
              <pre className="p-4 bg-[#141416] text-[#F4F4F2] text-xs font-mono rounded-md overflow-x-auto max-h-[340px] leading-relaxed whitespace-pre-wrap">
                <code>{websiteAppSyncPrompt}</code>
              </pre>
            </div>
          )}
        </section>
      </div>

      {/* Live Desktop / Mobile Grid Preview */}
      <section className="bg-white border border-[#E4E4E2] rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 bg-[#FAFAF9] border-b border-[#E4E4E2] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[#141416]">Live Interactive Grid Preview</h2>
            <p className="text-xs text-[#55575E]">
              Test search, category, trailer, status, and sort filters exactly as buyers experience them on Squarespace.
            </p>
          </div>
          <div className="inline-flex items-center gap-1 p-1 bg-[#ECECEB] rounded-md">
            <button
              type="button"
              onClick={() => setPreviewDevice('desktop')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                previewDevice === 'desktop'
                  ? 'bg-white text-[#141416] shadow-xs'
                  : 'text-[#55575E] hover:text-[#141416]'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
              Desktop
            </button>
            <button
              type="button"
              onClick={() => setPreviewDevice('mobile')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                previewDevice === 'mobile'
                  ? 'bg-white text-[#141416] shadow-xs'
                  : 'text-[#55575E] hover:text-[#141416]'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              Mobile (390px)
            </button>
          </div>
        </div>

        <div className={previewDevice === 'mobile' ? 'bg-[#ECECEB] py-8 px-4 flex justify-center' : ''}>
          <div
            className={
              previewDevice === 'mobile'
                ? 'w-[390px] max-w-full bg-white border border-[#D5D5D2] rounded-2xl overflow-hidden shadow-sm'
                : 'w-full'
            }
          >
            <PublicGridEmbedView
              listings={listings}
              settings={settings}
              previewMode={previewDevice}
              onInspectBoat={onSelectPreviewBoat}
              onEditBoat={onSelectEditBoat}
            />
          </div>
        </div>
      </section>
    </div>
  );
}
