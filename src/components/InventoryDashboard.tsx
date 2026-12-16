import React, { useMemo, useState } from 'react';
import {
  Anchor,
  ArrowDown,
  ArrowUp,
  Check,
  Code2,
  Copy,
  Eye,
  EyeOff,
  FilePlus2,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
} from 'lucide-react';
import {
  BOAT_IMAGE_TAG_OPTIONS,
  BoatListing,
  BrokerageSettings,
  ListingStatus,
  TrailerFilterValue,
  formatCurrency,
  isRedImageTag,
  sanitizeGridConfig,
  sortListingsByGridOrder,
} from '../types/listing';
import { generateSquarespaceBundle } from '../lib/squarespaceGenerator';
import {
  generateSquarespaceGridBundle,
  getGridCategories,
  getGridVisibleListings,
} from '../lib/squarespaceGridGenerator';
import { PublicGridEmbedView } from './PublicGridEmbedView';

interface InventoryDashboardProps {
  listings: BoatListing[];
  allListings: BoatListing[];
  settings: BrokerageSettings;
  isLoading: boolean;
  isCloudSynced: boolean;
  onSelectEdit: (listingId: string) => void;
  onSelectPreview: (listingId: string) => void;
  onSelectSeo: (listingId: string) => void;
  onOpenGridStudio: () => void;
  onCreateNew: () => void;
  onDuplicate: (listing: BoatListing) => void;
  onDelete: (listingId: string) => void;
  onQuickUpdateListing: (listingId: string, patch: Partial<BoatListing>) => void;
  onReorderListing: (listingId: string, direction: 'up' | 'down') => void;
  onImportSamples?: () => void;
}

type StatusFilter = 'all' | ListingStatus;
type DashboardMode = 'manage' | 'grid-preview';

const STATUS_LABELS: Record<ListingStatus, string> = {
  available: 'Available',
  pending: 'Sale Pending',
  sold: 'Sold',
  draft: 'Coming Soon',
  archived: 'Archived',
};

const STATUS_TEXT_CLASS: Record<ListingStatus, string> = {
  available: 'text-[#15803D]',
  pending: 'text-[#B45309]',
  sold: 'text-[#55575E]',
  draft: 'text-[#767880]',
  archived: 'text-[#767880]',
};

export function InventoryDashboard({
  listings,
  allListings,
  settings,
  isLoading,
  isCloudSynced,
  onSelectEdit,
  onSelectPreview,
  onSelectSeo,
  onOpenGridStudio,
  onCreateNew,
  onDuplicate,
  onDelete,
  onQuickUpdateListing,
  onReorderListing,
  onImportSamples,
}: InventoryDashboardProps) {
  const [dashboardMode, setDashboardMode] = useState<DashboardMode>('manage');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [trailerFilter, setTrailerFilter] = useState<TrailerFilterValue>('all');
  const [gridFilter, setGridFilter] = useState<'all' | 'visible' | 'hidden'>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedGridCode, setCopiedGridCode] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const gridConfig = useMemo(() => sanitizeGridConfig(settings.gridConfig), [settings.gridConfig]);
  const orderedListings = useMemo(() => sortListingsByGridOrder(listings), [listings]);
  const categories = useMemo(() => getGridCategories(orderedListings), [orderedListings]);

  const metrics = useMemo(() => {
    const activeListings = orderedListings.filter((l) => l.status !== 'archived');
    const visibleOnGrid = getGridVisibleListings(orderedListings, gridConfig).length;
    const availableCount = activeListings.filter((l) => l.status === 'available').length;
    const pendingCount = activeListings.filter((l) => l.status === 'pending').length;
    const activeValue = activeListings
      .filter((l) => l.status === 'available' || l.status === 'pending')
      .reduce((sum, l) => sum + (Number(l.price) || 0), 0);
    return {
      total: activeListings.length,
      visibleOnGrid,
      availableCount,
      pendingCount,
      activeValue,
    };
  }, [orderedListings, gridConfig]);

  const isFiltered =
    Boolean(searchQuery.trim()) ||
    statusFilter !== 'all' ||
    categoryFilter !== 'all' ||
    trailerFilter !== 'all' ||
    gridFilter !== 'all';

  const filteredListings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orderedListings.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && item.boatClass !== categoryFilter) return false;
      if (trailerFilter === 'included' && !item.trailerIncluded) return false;
      if (trailerFilter === 'excluded' && item.trailerIncluded) return false;
      if (gridFilter === 'visible' && !item.showInGrid) return false;
      if (gridFilter === 'hidden' && item.showInGrid) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.make.toLowerCase().includes(q) ||
        item.model.toLowerCase().includes(q) ||
        item.stockNumber.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q) ||
        item.boatClass.toLowerCase().includes(q)
      );
    });
  }, [orderedListings, searchQuery, statusFilter, categoryFilter, trailerFilter, gridFilter]);

  const handleQuickCopyPageCode = async (listing: BoatListing) => {
    const bundle = generateSquarespaceBundle(listing, allListings, settings);
    try {
      await navigator.clipboard.writeText(bundle.squarespaceCodeBlock);
      setCopiedId(listing.id);
      setTimeout(() => setCopiedId((prev) => (prev === listing.id ? null : prev)), 2000);
    } catch {
      onSelectSeo(listing.id);
    }
  };

  const handleQuickCopyGridCode = async () => {
    const bundle = generateSquarespaceGridBundle(allListings, settings);
    try {
      await navigator.clipboard.writeText(bundle.squarespaceGridCode);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = bundle.squarespaceGridCode;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedGridCode(true);
    setTimeout(() => setCopiedGridCode(false), 2200);
  };

  return (
    <div className="max-w-[1360px] mx-auto px-6 py-8 space-y-6">
      {/* Page Title & Unified Inventory + Grid Actions */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#55575E] mb-1.5">
            {settings.brokerageName} · {isCloudSynced ? 'Cloud Synced' : 'Local Workspace'} · Unified Grid &amp; Listing Pages
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#141416]">
            Inventory &amp; Listings Grid
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {isCloudSynced && onImportSamples && (
            <button
              type="button"
              onClick={onImportSamples}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-medium text-[#141416] bg-white border border-[#D5D5D2] rounded-md hover:border-[#141416] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              Sync 19 Live Boats to Cloud
            </button>
          )}
          <button
            type="button"
            onClick={onOpenGridStudio}
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-medium text-[#141416] bg-white border border-[#D5D5D2] rounded-md hover:border-[#141416] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            Grid Settings &amp; Embed
          </button>
          <button
            type="button"
            onClick={() => void handleQuickCopyGridCode()}
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#141416] bg-white border border-[#141416] rounded-md hover:bg-[#F6F6F5] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copiedGridCode ? (
              <>
                <Check className="w-3.5 h-3.5" />
                Copied Grid Code
              </>
            ) : (
              <>
                <Code2 className="w-3.5 h-3.5" />
                Copy Listings Grid Code
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onCreateNew}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#141416] rounded-md hover:bg-[#2B2C31] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Boat Listing
          </button>
        </div>
      </div>

      {/* Flat Hairline KPI Summary Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#E4E4E2] rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-[#E4E4E2]">
        <div className="px-5 py-4">
          <p className="text-xs text-[#55575E]">Total Active Inventory</p>
          <p className="mt-1 text-2xl font-semibold text-[#141416] tabular-nums font-display">
            {metrics.total}
          </p>
        </div>
        <div className="px-5 py-4">
          <p className="text-xs text-[#55575E]">Published on /listings Grid</p>
          <p className="mt-1 text-2xl font-semibold text-[#141416] tabular-nums font-display">
            {metrics.visibleOnGrid}
          </p>
        </div>
        <div className="px-5 py-4">
          <p className="text-xs text-[#55575E]">Available / Pending</p>
          <p className="mt-1 text-2xl font-semibold text-[#141416] tabular-nums font-display">
            {metrics.availableCount}
            <span className="text-sm font-normal text-[#767880]"> / {metrics.pendingCount}</span>
          </p>
        </div>
        <div className="px-5 py-4">
          <p className="text-xs text-[#55575E]">Listed Portfolio Value</p>
          <p className="mt-1 text-2xl font-semibold text-[#141416] tabular-nums font-display">
            {metrics.activeValue > 0
              ? new Intl.NumberFormat('en-CA', {
                  style: 'currency',
                  currency: 'CAD',
                  maximumFractionDigits: 0,
                }).format(metrics.activeValue)
              : '$0'}
          </p>
        </div>
      </div>

      {/* Dashboard View Switcher & Filters */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          {/* Mode Switch: Grid Manager Table vs. Live Customer Grid */}
          <div
            className="inline-flex items-center gap-1 p-1 bg-[#ECECEB] rounded-md self-start"
            role="tablist"
            aria-label="Dashboard view mode"
          >
            <button
              type="button"
              role="tab"
              aria-selected={dashboardMode === 'manage'}
              onClick={() => setDashboardMode('manage')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                dashboardMode === 'manage'
                  ? 'bg-white text-[#141416] shadow-xs'
                  : 'text-[#55575E] hover:text-[#141416]'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              Manage Order &amp; Visibility
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={dashboardMode === 'grid-preview'}
              onClick={() => setDashboardMode('grid-preview')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                dashboardMode === 'grid-preview'
                  ? 'bg-white text-[#141416] shadow-xs'
                  : 'text-[#55575E] hover:text-[#141416]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Live Customer Grid
            </button>
          </div>

          {dashboardMode === 'manage' && (
            <div className="flex flex-wrap items-center gap-2.5 flex-1 xl:justify-end">
              <div className="relative flex-1 min-w-[220px] max-w-xs">
                <Search className="w-4 h-4 text-[#767880] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search model, stock #, lake..."
                  className="w-full h-9 pl-9 pr-3 text-xs bg-white border border-[#D5D5D2] rounded-md text-[#141416] placeholder:text-[#767880] focus:outline-none focus:border-[#141416]"
                />
              </div>

              <select
                aria-label="Filter by category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="h-9 px-2.5 text-xs bg-white border border-[#D5D5D2] rounded-md text-[#141416] focus:outline-none focus:border-[#141416]"
              >
                <option value="all">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by trailer"
                value={trailerFilter}
                onChange={(e) => setTrailerFilter(e.target.value as TrailerFilterValue)}
                className="h-9 px-2.5 text-xs bg-white border border-[#D5D5D2] rounded-md text-[#141416] focus:outline-none focus:border-[#141416]"
              >
                <option value="all">Trailer: All</option>
                <option value="included">Trailer Included</option>
                <option value="excluded">Boat Only</option>
              </select>

              <select
                aria-label="Filter by grid visibility"
                value={gridFilter}
                onChange={(e) => setGridFilter(e.target.value as 'all' | 'visible' | 'hidden')}
                className="h-9 px-2.5 text-xs bg-white border border-[#D5D5D2] rounded-md text-[#141416] focus:outline-none focus:border-[#141416]"
              >
                <option value="all">Grid: All</option>
                <option value="visible">Shown on Grid</option>
                <option value="hidden">Hidden from Grid</option>
              </select>

              <div
                className="inline-flex items-center gap-0.5 p-1 bg-[#ECECEB] rounded-md overflow-x-auto"
                role="tablist"
                aria-label="Filter listings by status"
              >
                {(
                  [
                    ['all', 'All'],
                    ['available', 'Available'],
                    ['pending', 'Pending'],
                    ['draft', 'Coming Soon'],
                    ['sold', 'Sold'],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    role="tab"
                    aria-selected={statusFilter === value}
                    onClick={() => setStatusFilter(value)}
                    className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      statusFilter === value
                        ? 'bg-white text-[#141416] shadow-xs'
                        : 'text-[#55575E] hover:text-[#141416]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Mode B: Live Interactive Customer Grid Preview directly inside Dashboard */}
      {dashboardMode === 'grid-preview' ? (
        <div className="bg-white border border-[#E4E4E2] rounded-lg overflow-hidden">
          <div className="px-5 py-3 bg-[#FAFAF9] border-b border-[#E4E4E2] flex flex-wrap items-center justify-between gap-3 text-xs text-[#55575E]">
            <span>
              Live preview of <strong className="text-[#141416]">bentleydockside.com/listings</strong> ({metrics.visibleOnGrid} published vessels). Click any card to preview its listing page or jump straight into the editor.
            </span>
            <button
              type="button"
              onClick={onOpenGridStudio}
              className="font-semibold text-[#141416] hover:underline cursor-pointer whitespace-nowrap"
            >
              Configure Grid Layout &amp; Export →
            </button>
          </div>
          <PublicGridEmbedView
            listings={orderedListings}
            settings={settings}
            onInspectBoat={(id) => onSelectPreview(id)}
            onEditBoat={(id) => onSelectEdit(id)}
          />
        </div>
      ) : (
        /* Mode A: Unified Inventory & Direct Grid Controls Table */
        <div className="bg-white border border-[#E4E4E2] rounded-lg overflow-hidden">
          {isLoading ? (
            <div className="divide-y divide-[#E4E4E2]">
              {[1, 2, 3].map((row) => (
                <div key={row} className="p-4 flex items-center gap-4 animate-pulse">
                  <div className="w-28 h-18 bg-[#ECECEB] rounded shrink-0" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-56 bg-[#ECECEB] rounded" />
                    <div className="h-3 w-80 bg-[#F3F3F2] rounded" />
                  </div>
                  <div className="h-4 w-28 bg-[#ECECEB] rounded" />
                </div>
              ))}
            </div>
          ) : filteredListings.length === 0 ? (
            <div className="py-16 px-6 text-center space-y-4">
              <div className="w-11 h-11 rounded-full bg-[#F6F6F5] border border-[#E4E4E2] mx-auto flex items-center justify-center text-[#55575E]">
                <Anchor className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h2 className="text-base font-semibold text-[#141416]">
                  {listings.length === 0 ? 'No boat listings yet' : 'No matching vessels found'}
                </h2>
                <p className="text-sm text-[#55575E] max-w-md mx-auto">
                  {listings.length === 0
                    ? 'Create a boat listing to power both the Listings Grid and individual Squarespace pages, or import all 19 live Bentley Dockside vessels.'
                    : 'Try adjusting your search query or clearing active filters.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                {listings.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setStatusFilter('all');
                      setCategoryFilter('all');
                      setTrailerFilter('all');
                      setGridFilter('all');
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#141416] bg-white border border-[#D5D5D2] rounded-md hover:border-[#141416] transition-colors cursor-pointer"
                  >
                    Clear All Filters
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={onCreateNew}
                      className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#141416] rounded-md hover:bg-[#2B2C31] transition-colors cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      Create First Listing
                    </button>
                    {onImportSamples && (
                      <button
                        type="button"
                        onClick={onImportSamples}
                        className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#141416] bg-white border border-[#D5D5D2] rounded-md hover:bg-[#F6F6F5] transition-colors cursor-pointer"
                      >
                        <FilePlus2 className="w-4 h-4" />
                        Import All 19 Live Boats
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E4E4E2] bg-[#FAFAF9] text-xs font-medium text-[#55575E]">
                    <th className="py-3 pl-4 pr-2 whitespace-nowrap">Order</th>
                    <th className="py-3 px-3">Vessel</th>
                    <th className="py-3 px-3 whitespace-nowrap">Listings Grid</th>
                    <th className="py-3 px-3 whitespace-nowrap">Status &amp; Trailer</th>
                    <th className="py-3 px-3 text-right whitespace-nowrap">Asking Price</th>
                    <th className="py-3 pl-3 pr-5 text-right whitespace-nowrap">Boat Page Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E4E2]">
                  {filteredListings.map((listing, idx) => {
                    const thumb = listing.photos[0];
                    const isCopied = copiedId === listing.id;
                    const isDeleting = confirmDeleteId === listing.id;
                    const isFirst = idx === 0;
                    const isLast = idx === filteredListings.length - 1;

                    return (
                      <tr
                        key={listing.id}
                        className={`hover:bg-[#FAFAF9] transition-colors ${
                          !listing.showInGrid ? 'opacity-65' : ''
                        }`}
                      >
                        {/* Direct Grid Order Controls */}
                        <td className="py-3.5 pl-4 pr-2 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-mono text-[#767880] w-6 text-right tabular-nums">
                              {listing.gridOrder}
                            </span>
                            <div className="flex flex-col">
                              <button
                                type="button"
                                disabled={isFiltered || isFirst}
                                onClick={() => onReorderListing(listing.id, 'up')}
                                title={
                                  isFiltered
                                    ? 'Clear filters to reorder grid position'
                                    : 'Move up in listings grid'
                                }
                                aria-label={`Move ${listing.title} up`}
                                className="p-0.5 text-[#55575E] hover:text-[#141416] disabled:opacity-25 cursor-pointer disabled:cursor-not-allowed"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={isFiltered || isLast}
                                onClick={() => onReorderListing(listing.id, 'down')}
                                title={
                                  isFiltered
                                    ? 'Clear filters to reorder grid position'
                                    : 'Move down in listings grid'
                                }
                                aria-label={`Move ${listing.title} down`}
                                className="p-0.5 text-[#55575E] hover:text-[#141416] disabled:opacity-25 cursor-pointer disabled:cursor-not-allowed"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </td>

                        {/* Vessel Identity & Specs */}
                        <td className="py-3.5 px-3">
                          <div className="flex items-center gap-3.5 min-w-[260px]">
                            <button
                              type="button"
                              onClick={() => onSelectEdit(listing.id)}
                              className="relative w-24 h-[60px] rounded bg-[#ECECEB] overflow-hidden shrink-0 border border-[#E4E4E2] cursor-pointer block"
                              aria-label={`Edit ${listing.title}`}
                            >
                              {thumb?.url ? (
                                <img
                                  src={thumb.url}
                                  alt={thumb.alt || listing.title}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-[#767880]">
                                  <Anchor className="w-4 h-4" />
                                </div>
                              )}
                              {listing.gridBadge.trim() && (
                                <span
                                  className={`absolute top-1 left-1 px-1.5 py-0.5 rounded-[3px] text-[9px] font-semibold leading-none text-white max-w-[88px] truncate ${
                                    isRedImageTag(listing.gridBadge)
                                      ? 'bg-[#DC2626]'
                                      : 'bg-[#141416]'
                                  }`}
                                >
                                  {listing.gridBadge.trim()}
                                </span>
                              )}
                            </button>
                            <div className="min-w-0">
                              <button
                                type="button"
                                onClick={() => onSelectEdit(listing.id)}
                                className="text-left font-display font-semibold text-sm text-[#141416] hover:underline underline-offset-2 truncate block max-w-[290px] cursor-pointer"
                              >
                                {listing.title}
                              </button>
                              <p className="text-xs text-[#55575E] mt-0.5 truncate max-w-[310px] tabular-nums">
                                {[
                                  listing.keySpecs.lengthFt ? `${listing.keySpecs.lengthFt} ft` : null,
                                  listing.location || null,
                                  listing.keySpecs.engineHours || null,
                                ]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </p>
                              <p className="text-[11px] text-[#767880] mt-0.5 truncate max-w-[310px]">
                                {[
                                  listing.boatClass || null,
                                  `${listing.photos.length} photos`,
                                  listing.virtualTourUrl ? 'CloudPano 360°' : null,
                                  listing.youtubeVideoUrl ? 'YouTube' : null,
                                ]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </p>
                            </div>
                          </div>
                        </td>

                        {/* Direct Listings Grid Visibility & Featured Controls */}
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                onQuickUpdateListing(listing.id, { showInGrid: !listing.showInGrid })
                              }
                              title={
                                listing.showInGrid
                                  ? 'Visible on /listings grid — click to hide'
                                  : 'Hidden from /listings grid — click to show'
                              }
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded border transition-colors cursor-pointer ${
                                listing.showInGrid
                                  ? 'bg-[#141416] text-white border-[#141416] hover:bg-[#2B2C31]'
                                  : 'bg-white text-[#55575E] border-[#D5D5D2] hover:border-[#141416] hover:text-[#141416]'
                              }`}
                            >
                              {listing.showInGrid ? (
                                <>
                                  <Eye className="w-3.5 h-3.5" />
                                  On Grid
                                </>
                              ) : (
                                <>
                                  <EyeOff className="w-3.5 h-3.5" />
                                  Hidden
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onQuickUpdateListing(listing.id, {
                                  featuredInGrid: !listing.featuredInGrid,
                                })
                              }
                              title={
                                listing.featuredInGrid
                                  ? 'Featured boat — click to unstar'
                                  : 'Mark as featured'
                              }
                              aria-label={`Toggle featured for ${listing.title}`}
                              className={`p-1.5 rounded border transition-colors cursor-pointer ${
                                listing.featuredInGrid
                                  ? 'border-[#141416] bg-[#F6F6F5] text-[#141416]'
                                  : 'border-transparent text-[#767880] hover:text-[#141416] hover:bg-[#ECECEB]'
                              }`}
                            >
                              <Star
                                className="w-3.5 h-3.5"
                                fill={listing.featuredInGrid ? 'currentColor' : 'none'}
                              />
                            </button>
                          </div>
                          <select
                            aria-label={`Main image tag for ${listing.title}`}
                            value={listing.gridBadge}
                            onChange={(e) =>
                              onQuickUpdateListing(listing.id, { gridBadge: e.target.value })
                            }
                            className={`mt-1.5 h-7 w-full max-w-[144px] px-2 text-[11px] font-medium bg-white border border-[#D5D5D2] rounded focus:outline-none focus:border-[#141416] cursor-pointer ${
                              listing.gridBadge
                                ? isRedImageTag(listing.gridBadge)
                                  ? 'text-[#DC2626]'
                                  : 'text-[#141416]'
                                : 'text-[#767880]'
                            }`}
                          >
                            <option value="">No Tag</option>
                            {BOAT_IMAGE_TAG_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value} className="text-[#141416]">
                                {opt.label}
                              </option>
                            ))}
                            {listing.gridBadge &&
                              !BOAT_IMAGE_TAG_OPTIONS.some((o) => o.value === listing.gridBadge) && (
                                <option value={listing.gridBadge}>{listing.gridBadge}</option>
                              )}
                          </select>
                        </td>

                        {/* Direct Status Dropdown & Trailer Toggle */}
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <div className="flex flex-col gap-1.5 items-start">
                            <select
                              aria-label={`Status for ${listing.title}`}
                              value={listing.status}
                              onChange={(e) => {
                                const nextStatus = e.target.value as ListingStatus;
                                onQuickUpdateListing(listing.id, {
                                  status: nextStatus,
                                  ...(nextStatus === 'archived' ? { showInGrid: false } : {}),
                                });
                              }}
                              className={`h-7 px-2 text-xs font-semibold bg-white border border-[#D5D5D2] rounded focus:outline-none focus:border-[#141416] cursor-pointer ${STATUS_TEXT_CLASS[listing.status]}`}
                            >
                              {(Object.keys(STATUS_LABELS) as ListingStatus[]).map((st) => (
                                <option key={st} value={st} className="text-[#141416]">
                                  {STATUS_LABELS[st]}
                                </option>
                              ))}
                            </select>

                            <button
                              type="button"
                              onClick={() =>
                                onQuickUpdateListing(listing.id, {
                                  trailerIncluded: !listing.trailerIncluded,
                                })
                              }
                              className="text-[11px] text-[#55575E] hover:text-[#141416] underline-offset-2 hover:underline cursor-pointer"
                              title="Toggle whether a trailer is included (for /listings trailer filter)"
                            >
                              {listing.trailerIncluded ? 'Trailer Included' : 'Boat Only (No Trailer)'}
                            </button>
                          </div>
                        </td>

                        {/* Asking Price */}
                        <td className="py-3.5 px-3 text-right whitespace-nowrap">
                          <p className="text-sm font-semibold text-[#141416] tabular-nums font-mono">
                            {formatCurrency(listing.price, listing.currency)}
                          </p>
                          {listing.listingUrl && (
                            <p className="text-[11px] font-mono text-[#767880] mt-0.5 truncate max-w-[165px] ml-auto">
                              /{listing.listingUrl.replace(/^https?:\/\/[^/]+\/?/, '')}
                            </p>
                          )}
                        </td>

                        {/* Boat Page Actions */}
                        <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                          {isDeleting ? (
                            <div className="inline-flex items-center gap-2">
                              <span className="text-xs text-[#55575E]">Delete?</span>
                              <button
                                type="button"
                                onClick={() => {
                                  onDelete(listing.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="px-2.5 py-1 text-xs font-medium text-white bg-[#B91C1C] rounded hover:bg-[#991B1B] cursor-pointer"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2.5 py-1 text-xs font-medium text-[#141416] border border-[#D5D5D2] rounded hover:bg-[#F6F6F5] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => onSelectEdit(listing.id)}
                                title="Edit boat listing & page"
                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#141416] bg-white border border-[#D5D5D2] rounded hover:border-[#141416] transition-colors cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => onSelectPreview(listing.id)}
                                title="Preview boat listing page"
                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#141416] bg-white border border-[#D5D5D2] rounded hover:border-[#141416] transition-colors cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                Preview
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleQuickCopyPageCode(listing)}
                                title="Copy individual boat page Squarespace HTML"
                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-white bg-[#141416] rounded hover:bg-[#2B2C31] transition-colors cursor-pointer"
                              >
                                {isCopied ? (
                                  <>
                                    <Check className="w-3.5 h-3.5" />
                                    Copied
                                  </>
                                ) : (
                                  <>
                                    <Code2 className="w-3.5 h-3.5" />
                                    Page Code
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => onDuplicate(listing)}
                                title="Duplicate listing"
                                aria-label={`Duplicate ${listing.title}`}
                                className="p-1.5 text-[#55575E] hover:text-[#141416] rounded hover:bg-[#ECECEB] transition-colors cursor-pointer"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(listing.id)}
                                title="Delete listing"
                                aria-label={`Delete ${listing.title}`}
                                className="p-1.5 text-[#55575E] hover:text-[#B91C1C] rounded hover:bg-[#ECECEB] transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
