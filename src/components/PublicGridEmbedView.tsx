import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Anchor, ArrowUpRight, Search, SlidersHorizontal } from 'lucide-react';
import {
  BoatListing,
  BrokerageSettings,
  GridSortOption,
  TrailerFilterValue,
  extractYouTubeVideoId,
  formatCurrency,
  isRedImageTag,
  sanitizeGridConfig,
} from '../types/listing';
import {
  filterGridListings,
  getGridCategories,
  getGridVisibleListings,
} from '../lib/squarespaceGridGenerator';

interface PublicGridEmbedViewProps {
  listings: BoatListing[];
  settings: BrokerageSettings;
  isStandaloneEmbed?: boolean;
  previewMode?: 'desktop' | 'mobile';
  initialCategory?: string;
  initialTrailer?: TrailerFilterValue;
  initialLinkTarget?: '_self' | '_blank' | '_top';
  onInspectBoat?: (listingId: string) => void;
  onEditBoat?: (listingId: string) => void;
}

export function PublicGridEmbedView({
  listings,
  settings,
  isStandaloneEmbed = false,
  previewMode = 'desktop',
  initialCategory,
  initialTrailer,
  initialLinkTarget,
  onInspectBoat,
  onEditBoat,
}: PublicGridEmbedViewProps) {
  const config = useMemo(() => sanitizeGridConfig(settings.gridConfig), [settings.gridConfig]);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState(initialCategory || config.defaultCategory || 'all');
  const [trailer, setTrailer] = useState<TrailerFilterValue>(
    initialTrailer || config.defaultTrailerFilter || 'all'
  );
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [sort, setSort] = useState<GridSortOption>(config.defaultSort || 'featured');

  useEffect(() => {
    if (!initialCategory) setCategory(config.defaultCategory || 'all');
  }, [config.defaultCategory, initialCategory]);

  useEffect(() => {
    if (!initialTrailer) setTrailer(config.defaultTrailerFilter || 'all');
  }, [config.defaultTrailerFilter, initialTrailer]);

  useEffect(() => {
    setSort(config.defaultSort || 'featured');
  }, [config.defaultSort]);

  const baseVisible = useMemo(() => getGridVisibleListings(listings, config), [listings, config]);
  const categories = useMemo(() => getGridCategories(baseVisible), [baseVisible]);

  const displayedBoats = useMemo(
    () =>
      filterGridListings(listings, config, {
        search,
        category,
        trailer,
        status: statusFilter,
        sort,
      }),
    [listings, config, search, category, trailer, statusFilter, sort]
  );

  // Post dynamic height updates when embedded via ?embed=true inside Squarespace
  useEffect(() => {
    if (!isStandaloneEmbed || typeof window === 'undefined' || window.parent === window) return;
    const node = containerRef.current;
    if (!node) return;

    const sendHeight = () => {
      const h = Math.ceil(node.getBoundingClientRect().height);
      if (h > 0) {
        window.parent.postMessage({ type: 'bentleydockside:resize', height: h }, '*');
      }
    };

    sendHeight();
    const observer = new ResizeObserver(() => sendHeight());
    observer.observe(node);
    window.addEventListener('load', sendHeight);
    return () => {
      observer.disconnect();
      window.removeEventListener('load', sendHeight);
    };
  }, [isStandaloneEmbed, displayedBoats.length]);

  const effectiveTarget = initialLinkTarget || config.linkTarget;
  const isMobilePreview = !isStandaloneEmbed && previewMode === 'mobile';
  const gridColsClass = isMobilePreview
    ? 'grid-cols-1'
    : config.columnsDesktop === 2
      ? 'grid-cols-1 sm:grid-cols-2'
      : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';

  return (
    <div
      ref={containerRef}
      className={`${isStandaloneEmbed ? 'bg-white min-h-screen' : 'bg-white'} text-[#141416]`}
    >
      <div className={`${isMobilePreview ? 'px-4 py-5' : 'max-w-[1320px] mx-auto px-5 sm:px-6 py-6 sm:py-8'} space-y-6`}>
        {(config.gridTitle || config.gridSubtitle) && (
          <header className="space-y-1.5">
            {config.gridTitle && (
              <h2 className={`${isMobilePreview ? 'text-xl' : 'text-2xl sm:text-3xl'} font-display font-bold tracking-tight text-[#141416]`}>
                {config.gridTitle}
              </h2>
            )}
            {config.gridSubtitle && (
              <p className="text-sm text-[#55575E] max-w-2xl">{config.gridSubtitle}</p>
            )}
          </header>
        )}

        {config.showSearchAndFilters && (
          <div className="bg-[#F6F6F5] border border-[#E4E4E2] rounded-lg p-4 space-y-3.5">
            <div className={`grid gap-2.5 ${isMobilePreview ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-12'}`}>
              <div className={`relative ${isMobilePreview ? '' : 'md:col-span-5'}`}>
                <Search className="w-4 h-4 text-[#767880] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search make, model, lake, or engine..."
                  className="w-full h-10 pl-9 pr-3 text-sm bg-white border border-[#D5D5D2] rounded-md text-[#141416] placeholder:text-[#767880] focus:outline-none focus:border-[#141416]"
                />
              </div>

              <select
                aria-label="Filter by boat category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className={`h-10 px-3 text-sm bg-white border border-[#D5D5D2] rounded-md text-[#141416] focus:outline-none focus:border-[#141416] ${isMobilePreview ? '' : 'md:col-span-3'}`}
              >
                <option value="all">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by trailer inclusion"
                value={trailer}
                onChange={(e) => setTrailer(e.target.value as TrailerFilterValue)}
                className={`h-10 px-3 text-sm bg-white border border-[#D5D5D2] rounded-md text-[#141416] focus:outline-none focus:border-[#141416] ${isMobilePreview ? '' : 'md:col-span-2'}`}
              >
                <option value="all">Trailer: Any</option>
                <option value="included">Trailer Included</option>
                <option value="excluded">Boat Only</option>
              </select>

              <select
                aria-label="Sort vessels"
                value={sort}
                onChange={(e) => setSort(e.target.value as GridSortOption)}
                className={`h-10 px-3 text-sm bg-white border border-[#D5D5D2] rounded-md text-[#141416] focus:outline-none focus:border-[#141416] ${isMobilePreview ? '' : 'md:col-span-2'}`}
              >
                <option value="featured">Sort: Featured</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="year-desc">Year: Newest</option>
                <option value="length-desc">Length: Longest</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div
                className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#EAEAE8] rounded-md"
                role="tablist"
                aria-label="Filter by status"
              >
                {[
                  ['all', 'All'],
                  ['available', 'Available'],
                  ['pending', 'Sale Pending'],
                  ...(config.showComingSoon ? [['draft', 'Coming Soon']] : []),
                  ...(config.showSoldBoats ? [['sold', 'Sold']] : []),
                ].map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    role="tab"
                    aria-selected={statusFilter === val}
                    onClick={() => setStatusFilter(val)}
                    className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                      statusFilter === val
                        ? 'bg-white text-[#141416] shadow-xs'
                        : 'text-[#55575E] hover:text-[#141416]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <span className="text-xs text-[#55575E] tabular-nums">
                Showing {displayedBoats.length} of {baseVisible.length} vessels
              </span>
            </div>
          </div>
        )}

        {displayedBoats.length === 0 ? (
          <div className="py-14 px-6 text-center bg-[#F6F6F5] border border-[#E4E4E2] rounded-lg space-y-2">
            <SlidersHorizontal className="w-5 h-5 text-[#767880] mx-auto" />
            <p className="text-sm font-medium text-[#141416]">No boats match your current filters</p>
            <p className="text-xs text-[#55575E]">
              Clear your search or choose another category to browse all available listings.
            </p>
            {(search || category !== 'all' || trailer !== 'all' || statusFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setCategory('all');
                  setTrailer('all');
                  setStatusFilter('all');
                }}
                className="mt-2 inline-flex items-center px-3 py-1.5 text-xs font-medium text-[#141416] bg-white border border-[#D5D5D2] rounded-md hover:border-[#141416] cursor-pointer"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <div className={`grid ${gridColsClass} gap-6`}>
            {displayedBoats.map((boat) => {
              const photo = boat.photos[0];
              const hasTour = Boolean(boat.virtualTourUrl.trim());
              const hasVideo = Boolean(extractYouTubeVideoId(boat.youtubeVideoUrl));
              const statusTag = boat.gridBadge.trim();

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

              const href =
                boat.listingUrl.trim() ||
                `${(settings.siteBaseUrl || 'https://www.bentleydockside.com').replace(/\/+$/, '')}/${boat.urlSlug || boat.id}`;

              const cardContent = (
                <>
                  <div className="relative aspect-[4/3] bg-[#F6F6F5] overflow-hidden">
                    {photo?.url ? (
                      <img
                        src={photo.url}
                        alt={photo.alt || boat.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[#767880]">
                        <Anchor className="w-6 h-6" />
                      </div>
                    )}
                    {statusTag && (
                      <span
                        className={`absolute top-3 left-3 px-2.5 py-1 rounded text-[11px] font-semibold tracking-[0.01em] text-white ${
                          isRedImageTag(statusTag) ? 'bg-[#DC2626]' : 'bg-[#141416]'
                        }`}
                      >
                        {statusTag}
                      </span>
                    )}
                  </div>

                  <div className="p-4 flex flex-col flex-1">
                    <p className="text-xs text-[#767880]">
                      {[boat.boatClass || boat.condition, boat.condition === 'New' ? 'New' : '']
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                    <h3 className="mt-1 font-display text-base font-bold text-[#141416] leading-snug">
                      {boat.title}
                    </h3>
                    <p className="mt-1 text-xs text-[#55575E] tabular-nums">
                      {metaParts.join(' · ') || boat.make}
                    </p>
                    {featureParts.length > 0 && (
                      <p className="mt-2 text-xs font-medium text-[#141416]">
                        {featureParts.join(' · ')}
                      </p>
                    )}

                    <div className="mt-auto pt-3.5 border-t border-[#E4E4E2] flex items-center justify-between gap-2">
                      <span className="font-display text-base font-bold text-[#141416] tabular-nums">
                        {formatCurrency(boat.price, boat.currency)}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#141416] whitespace-nowrap">
                        {isStandaloneEmbed
                          ? boat.status === 'sold'
                            ? 'View Details'
                            : 'Learn More'
                          : 'Preview Page'}
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>
                </>
              );

              return (
                <article
                  key={boat.id}
                  className="group flex flex-col bg-white border border-[#E4E4E2] rounded-lg overflow-hidden hover:border-[#141416] transition-colors"
                >
                  {isStandaloneEmbed ? (
                    <a
                      href={href}
                      target={effectiveTarget}
                      rel={effectiveTarget === '_blank' ? 'noopener noreferrer' : undefined}
                      className="flex flex-col flex-1 text-left"
                    >
                      {cardContent}
                    </a>
                  ) : (
                    <div className="flex flex-col flex-1">
                      <button
                        type="button"
                        onClick={() => onInspectBoat?.(boat.id)}
                        className="flex flex-col flex-1 text-left cursor-pointer"
                      >
                        {cardContent}
                      </button>
                      {onEditBoat && (
                        <div className="px-4 py-2 bg-[#FAFAF9] border-t border-[#E4E4E2] flex items-center justify-between text-[11px] text-[#55575E]">
                          <span className="tabular-nums">Position #{boat.gridOrder}</span>
                          <button
                            type="button"
                            onClick={() => onEditBoat(boat.id)}
                            className="font-semibold text-[#141416] hover:underline cursor-pointer"
                          >
                            Edit Listing
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
