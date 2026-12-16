import React, { useEffect, useMemo, useState } from 'react';
import {
  Anchor,
  BedDouble,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cog,
  ExternalLink,
  Fuel,
  Gauge,
  Maximize2,
  MessageSquare,
  Phone,
  Ruler,
  Shield,
  X,
} from 'lucide-react';
import {
  BoatListing,
  BrokerageSettings,
  computeMonthlyPayment,
  formatCurrency,
  getYouTubeEmbedUrl,
  isRedImageTag,
} from '../types/listing';

interface ListingLivePreviewProps {
  listing: BoatListing;
  allListings: BoatListing[];
  settings: BrokerageSettings;
  mode: 'desktop' | 'mobile';
  onSelectRelatedBoat: (boatId: string) => void;
}

const STATUS_LABELS: Record<BoatListing['status'], string> = {
  available: 'Available',
  pending: 'Sale Pending',
  sold: 'Sold',
  draft: 'Draft Preview',
  archived: 'Archived',
};

export function ListingLivePreview({
  listing,
  allListings,
  settings,
  mode,
  onSelectRelatedBoat,
}: ListingLivePreviewProps) {
  const [photoIdx, setPhotoIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const [downPct, setDownPct] = useState(listing.financing.downPaymentPercent);
  const [apr, setApr] = useState(listing.financing.interestRate);
  const [termYears, setTermYears] = useState(listing.financing.termYears);
  const [inquirySubmitted, setInquirySubmitted] = useState(false);
  const [inquiryName, setInquiryName] = useState('');
  const [inquiryEmail, setInquiryEmail] = useState('');
  const [inquiryPhone, setInquiryPhone] = useState('');
  const [inquiryDate, setInquiryDate] = useState('');
  const [inquiryMessage, setInquiryMessage] = useState(
    listing.inquiryConfig.defaultMessage ||
      `I would like more information about the ${listing.title}.`
  );
  const [hasTradeIn, setHasTradeIn] = useState(false);

  // Sync local interactive controls when switching boats
  useEffect(() => {
    setPhotoIdx(0);
    setLightboxOpen(false);
    setDownPct(listing.financing.downPaymentPercent);
    setApr(listing.financing.interestRate);
    setTermYears(listing.financing.termYears);
    setInquirySubmitted(false);
    setInquiryMessage(
      listing.inquiryConfig.defaultMessage ||
        `I would like more information about the ${listing.title}.`
    );
    const initialGroups: Record<string, boolean> = {};
    listing.specGroups.forEach((g, idx) => {
      initialGroups[g.id] = idx === 0;
    });
    setOpenGroups(initialGroups);
  }, [listing.id, listing.title, listing.financing.downPaymentPercent, listing.financing.interestRate, listing.financing.termYears, listing.inquiryConfig.defaultMessage, listing.specGroups]);

  // Keyboard shortcuts for full-screen lightbox
  useEffect(() => {
    if (!lightboxOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false);
      if (e.key === 'ArrowLeft' && listing.photos.length > 1) {
        setPhotoIdx((prev) => (prev - 1 + listing.photos.length) % listing.photos.length);
      }
      if (e.key === 'ArrowRight' && listing.photos.length > 1) {
        setPhotoIdx((prev) => (prev + 1) % listing.photos.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxOpen, listing.photos.length]);

  const safeIdx = listing.photos.length > 0 ? Math.min(photoIdx, listing.photos.length - 1) : 0;
  const activePhoto = listing.photos[safeIdx];

  const monthlyPayment = useMemo(
    () => computeMonthlyPayment(listing.price, downPct, apr, termYears),
    [listing.price, downPct, apr, termYears]
  );

  const financedAmount = Math.max(0, Math.round(listing.price * (1 - downPct / 100)));

  const relatedBoats = useMemo(
    () =>
      listing.relatedListingIds
        .map((id) => allListings.find((b) => b.id === id))
        .filter((b): b is BoatListing => Boolean(b && b.id !== listing.id))
        .slice(0, 3),
    [listing.relatedListingIds, listing.id, allListings]
  );

  const keySpecsList = [
    { icon: Ruler, label: 'Length', value: listing.keySpecs.lengthFt ? `${listing.keySpecs.lengthFt} ft` : '' },
    { icon: Ruler, label: 'Beam', value: listing.keySpecs.beamFt ? `${listing.keySpecs.beamFt} ft` : '' },
    { icon: Cog, label: 'Power', value: listing.keySpecs.engineSummary },
    { icon: Clock, label: 'Engine Hours', value: listing.keySpecs.engineHours },
    { icon: Fuel, label: 'Fuel', value: listing.keySpecs.fuelType },
    {
      icon: BedDouble,
      label: 'Cabins / Heads',
      value: listing.keySpecs.cabins
        ? `${listing.keySpecs.cabins}${listing.keySpecs.heads ? ` / ${listing.keySpecs.heads}` : ''}`
        : '',
    },
    { icon: Shield, label: 'Hull', value: listing.keySpecs.hullMaterial },
    {
      icon: Gauge,
      label: 'Cruise / Max',
      value: listing.keySpecs.cruisingSpeedKnots
        ? `${listing.keySpecs.cruisingSpeedKnots}${
            listing.keySpecs.maxSpeedKnots ? ` / ${listing.keySpecs.maxSpeedKnots}` : ''
          }`
        : '',
    },
  ].filter((s) => Boolean(s.value));

  const validSpecGroups = listing.specGroups.filter(
    (g) => g.category && g.items.some((i) => i.label && i.value)
  );
  const allExpanded =
    validSpecGroups.length > 0 && validSpecGroups.every((g) => Boolean(openGroups[g.id]));

  const toggleAllSpecs = () => {
    const nextState: Record<string, boolean> = {};
    validSpecGroups.forEach((g) => {
      nextState[g.id] = !allExpanded;
    });
    setOpenGroups(nextState);
  };

  const hasValidTourUrl = /^https?:\/\//i.test(listing.virtualTourUrl.trim());
  const youtubeEmbedUrl = getYouTubeEmbedUrl(listing.youtubeVideoUrl || '');
  const isMobile = mode === 'mobile';
  const cleanTel = listing.inquiryConfig.phone.replace(/[^+\d]/g, '');
  const cleanSms = (listing.inquiryConfig.smsPhone || listing.inquiryConfig.phone).replace(/[^+\d]/g, '');

  const scrollToInquiry = () => {
    const el = document.getElementById(`preview-inquiry-${mode}`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const pageContent = (
    <article className={`bg-white text-[#141416] ${isMobile ? 'pb-20' : 'pb-16'}`}>
      <div className={isMobile ? 'px-4 pt-5' : 'max-w-[1260px] mx-auto px-6 sm:px-8 pt-8'}>
        {/* Header Bar */}
        <header className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-[#E4E4E2] mb-6">
          <div className="min-w-0">
            <p className="text-xs text-[#55575E] mb-1.5">
              {[
                listing.condition,
                listing.boatClass,
                listing.location,
                listing.stockNumber ? `Stock #${listing.stockNumber}` : '',
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
            <h1
              className={`font-display font-bold tracking-tight text-[#141416] leading-tight ${
                isMobile ? 'text-2xl' : 'text-3xl sm:text-4xl'
              }`}
              style={{ textWrap: 'balance' }}
            >
              {listing.title}
            </h1>
          </div>

          {!isMobile && (
            <div className="text-right tabular-nums shrink-0">
              <p className="font-display text-2xl font-bold text-[#141416]">
                {formatCurrency(listing.price, listing.currency)}
              </p>
              {listing.priceDisplayNote && (
                <p className="text-xs text-[#55575E] mt-0.5">{listing.priceDisplayNote}</p>
              )}
            </div>
          )}
        </header>

        {/* Main 2-Column Split (Desktop) / Single Column (Mobile) */}
        <div
          className={
            isMobile
              ? 'space-y-6'
              : 'grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_356px] gap-10 items-start'
          }
        >
          {/* Left Primary Content */}
          <div className="min-w-0">
            {/* Interactive Photo Gallery */}
            <div className="mb-7">
              {activePhoto ? (
                <>
                  <div className="relative w-full aspect-video bg-[#ECECEB] rounded-lg overflow-hidden border border-[#E4E4E2]">
                    <img
                      src={activePhoto.url}
                      alt={activePhoto.alt || listing.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    {listing.gridBadge.trim() && (
                      <span
                        className={`absolute top-3.5 left-3.5 z-10 px-3 py-1 rounded text-xs font-semibold tracking-[0.01em] text-white ${
                          isRedImageTag(listing.gridBadge) ? 'bg-[#DC2626]' : 'bg-[#141416]'
                        }`}
                      >
                        {listing.gridBadge.trim()}
                      </span>
                    )}
                    {listing.photos.length > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setPhotoIdx(
                              (prev) => (prev - 1 + listing.photos.length) % listing.photos.length
                            )
                          }
                          aria-label="Previous photo"
                          className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-[#141416]/75 hover:bg-[#141416] text-white border border-white/20 flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <ChevronLeft className="w-5 h-5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setPhotoIdx((prev) => (prev + 1) % listing.photos.length)
                          }
                          aria-label="Next photo"
                          className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-[#141416]/75 hover:bg-[#141416] text-white border border-white/20 flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <ChevronRight className="w-5 h-5" />
                        </button>
                      </>
                    )}
                    <div className="absolute inset-x-0 bottom-0 px-4 pt-8 pb-3 bg-gradient-to-t from-[#141416]/85 via-[#141416]/40 to-transparent text-white flex items-center justify-between gap-3">
                      <span className="text-xs truncate">
                        {activePhoto.caption || activePhoto.alt}
                      </span>
                      <div className="flex items-center gap-2.5 shrink-0">
                        <span className="text-xs tabular-nums font-mono opacity-90">
                          {safeIdx + 1} / {listing.photos.length}
                        </span>
                        <button
                          type="button"
                          onClick={() => setLightboxOpen(true)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium bg-[#141416]/70 hover:bg-[#141416] border border-white/30 rounded cursor-pointer whitespace-nowrap"
                        >
                          <Maximize2 className="w-3.5 h-3.5" />
                          {!isMobile && <span>Full Screen</span>}
                        </button>
                      </div>
                    </div>
                  </div>

                  {listing.photos.length > 1 && (
                    <div
                      className={`grid gap-2.5 mt-3 ${
                        isMobile ? 'grid-cols-4' : 'grid-cols-4 sm:grid-cols-5 md:grid-cols-6'
                      }`}
                    >
                      {listing.photos.map((photo, idx) => (
                        <button
                          key={photo.id}
                          type="button"
                          onClick={() => setPhotoIdx(idx)}
                          className={`aspect-video rounded overflow-hidden border-2 transition-opacity cursor-pointer ${
                            idx === safeIdx
                              ? 'border-[#141416] opacity-100'
                              : 'border-transparent opacity-65 hover:opacity-100'
                          }`}
                          aria-label={`View photo ${idx + 1}`}
                        >
                          <img
                            src={photo.url}
                            alt={photo.alt || listing.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </button>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <div className="aspect-video rounded-lg border border-[#E4E4E2] bg-[#F6F6F5] flex flex-col items-center justify-center gap-2 text-[#55575E] p-6 text-center">
                  <Anchor className="w-6 h-6 text-[#767880]" />
                  <p className="text-sm">Add photographs in the Editor to populate the gallery.</p>
                </div>
              )}
            </div>

            {/* Mobile Inline Pricing Summary */}
            {isMobile && (
              <div className="mb-6 p-4 bg-[#F6F6F5] border border-[#E4E4E2] rounded-lg">
                <p className="text-xs text-[#55575E]">
                  {STATUS_LABELS[listing.status]}
                  {listing.stockNumber ? ` · Stock #${listing.stockNumber}` : ''}
                </p>
                <p className="font-display text-2xl font-bold text-[#141416] tabular-nums mt-1">
                  {formatCurrency(listing.price, listing.currency)}
                </p>
                {listing.priceDisplayNote && (
                  <p className="text-xs text-[#55575E] mt-1">{listing.priceDisplayNote}</p>
                )}
                {listing.financing.enabled && monthlyPayment > 0 && (
                  <p className="text-xs text-[#141416] font-medium tabular-nums mt-2 pt-2 border-t border-[#E4E4E2]">
                    Est. {formatCurrency(monthlyPayment, listing.currency)}/mo ({downPct}% down)
                  </p>
                )}
              </div>
            )}

            {/* Key Specifications Icon Grid */}
            {keySpecsList.length > 0 && (
              <section aria-label="Key Vessel Specifications" className="mb-9">
                <div
                  className={`grid gap-px bg-[#E4E4E2] border border-[#E4E4E2] rounded-lg overflow-hidden ${
                    isMobile ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'
                  }`}
                >
                  {keySpecsList.map((spec) => {
                    const Icon = spec.icon;
                    return (
                      <div key={spec.label} className="bg-white p-4 flex flex-col gap-1.5">
                        <div className="flex items-center gap-1.5 text-xs text-[#767880]">
                          <Icon className="w-4 h-4 shrink-0" />
                          <span>{spec.label}</span>
                        </div>
                        <p className="text-sm font-semibold text-[#141416] tabular-nums">
                          {spec.value}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Overview & Highlights */}
            <section className="space-y-4">
              <h2 className="font-display text-xl font-bold text-[#141416]">Vessel Overview</h2>
              {listing.summary && (
                <p className="text-base font-medium text-[#141416] leading-relaxed max-w-[68ch]">
                  {listing.summary}
                </p>
              )}
              <div className="space-y-3.5 text-[15px] text-[#27282D] leading-relaxed max-w-[68ch]">
                {listing.description
                  .split(/\n{2,}/)
                  .map((p) => p.trim())
                  .filter(Boolean)
                  .map((para, i) => (
                    <p key={i}>{para}</p>
                  ))}
              </div>

              {listing.highlights.length > 0 && (
                <div className="pt-4">
                  <h3 className="font-display text-sm font-semibold text-[#141416] mb-3">
                    Notable Equipment &amp; Highlights
                  </h3>
                  <ul
                    className={`grid gap-x-6 gap-y-2 ${
                      isMobile ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'
                    }`}
                  >
                    {listing.highlights.map((item, idx) => (
                      <li
                        key={idx}
                        className="relative pl-4 text-sm text-[#27282D] before:content-[''] before:absolute before:left-0 before:top-2.5 before:w-1.5 before:h-[1.5px] before:bg-[#141416]"
                      >
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>

            {/* Expandable Technical Specifications */}
            {validSpecGroups.length > 0 && (
              <section className="mt-9 pt-8 border-t border-[#E4E4E2]">
                <div className="flex items-center justify-between gap-4 mb-4">
                  <h2 className="font-display text-xl font-bold text-[#141416]">
                    Technical Specifications
                  </h2>
                  <button
                    type="button"
                    onClick={toggleAllSpecs}
                    className="text-xs font-medium text-[#141416] underline underline-offset-4 cursor-pointer"
                  >
                    {allExpanded ? 'Collapse all' : 'Expand all'}
                  </button>
                </div>

                <div className="border-t border-[#E4E4E2] divide-y divide-[#E4E4E2]">
                  {validSpecGroups.map((group) => {
                    const isOpen = Boolean(openGroups[group.id]);
                    return (
                      <div key={group.id}>
                        <button
                          type="button"
                          onClick={() =>
                            setOpenGroups((prev) => ({ ...prev, [group.id]: !prev[group.id] }))
                          }
                          aria-expanded={isOpen}
                          className="w-full py-4 flex items-center justify-between text-left font-display text-[15px] font-semibold text-[#141416] cursor-pointer"
                        >
                          <span>{group.category}</span>
                          <ChevronDown
                            className={`w-4 h-4 text-[#55575E] transition-transform ${
                              isOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                        {isOpen && (
                          <dl
                            className={`pb-5 grid gap-x-8 gap-y-2 ${
                              isMobile ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'
                            }`}
                          >
                            {group.items
                              .filter((item) => item.label && item.value)
                              .map((item, idx) => (
                                <div
                                  key={idx}
                                  className="flex justify-between gap-4 py-2 border-b border-[#F0F0EE] text-sm"
                                >
                                  <dt className="text-[#55575E]">{item.label}</dt>
                                  <dd className="font-medium text-[#141416] text-right tabular-nums">
                                    {item.value}
                                  </dd>
                                </div>
                              ))}
                          </dl>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Ownership & Service History */}
            {listing.ownershipHistory.trim() && (
              <section className="mt-9 pt-8 border-t border-[#E4E4E2] space-y-3">
                <h2 className="font-display text-xl font-bold text-[#141416]">
                  Ownership &amp; Service History
                </h2>
                <div className="space-y-3 text-[15px] text-[#27282D] leading-relaxed max-w-[68ch]">
                  {listing.ownershipHistory
                    .split(/\n{2,}/)
                    .map((p) => p.trim())
                    .filter(Boolean)
                    .map((para, idx) => (
                      <p key={idx}>{para}</p>
                    ))}
                </div>
              </section>
            )}

            {/* Embedded CloudPano 360° Virtual Tour */}
            {hasValidTourUrl && (
              <section className="mt-9 pt-8 border-t border-[#E4E4E2] space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <h2 className="font-display text-xl font-bold text-[#141416]">
                    {listing.virtualTourLabel || 'Interactive 360° CloudPano Tour'}
                  </h2>
                  <a
                    href={listing.virtualTourUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#141416] underline underline-offset-4"
                  >
                    <span>Open 360° tour</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
                <div className="relative w-full aspect-video rounded-lg overflow-hidden border border-[#E4E4E2] bg-[#F6F6F5]">
                  <iframe
                    src={listing.virtualTourUrl}
                    title={`${listing.title} 360° Virtual Tour`}
                    loading="lazy"
                    allow="fullscreen; vr; xr-spatial-tracking; gyroscope; accelerometer"
                    allowFullScreen
                    className="absolute inset-0 w-full h-full border-0"
                  />
                </div>
              </section>
            )}

            {/* Embedded YouTube Walkthrough Video */}
            {youtubeEmbedUrl && (
              <section className="mt-9 pt-8 border-t border-[#E4E4E2] space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <h2 className="font-display text-xl font-bold text-[#141416]">
                    {listing.youtubeVideoLabel || 'Video Walkthrough'}
                  </h2>
                  <a
                    href={listing.youtubeVideoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#141416] underline underline-offset-4"
                  >
                    <span>Watch on YouTube</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
                <div className="relative w-full aspect-video rounded-lg overflow-hidden border border-[#E4E4E2] bg-[#141416]">
                  <iframe
                    src={youtubeEmbedUrl}
                    title={`${listing.title} Video Walkthrough`}
                    loading="lazy"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                    referrerPolicy="strict-origin-when-cross-origin"
                    className="absolute inset-0 w-full h-full border-0"
                  />
                </div>
              </section>
            )}

            {/* Financing Calculator */}
            {listing.financing.enabled && listing.price > 0 && (
              <section className="mt-9 pt-8 border-t border-[#E4E4E2] space-y-4">
                <h2 className="font-display text-xl font-bold text-[#141416]">
                  Marine Financing Estimator
                </h2>
                <div
                  className={`bg-[#F6F6F5] border border-[#E4E4E2] rounded-lg p-5 grid gap-5 items-center ${
                    isMobile ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-[1.3fr_0.9fr]'
                  }`}
                >
                  <div className="grid grid-cols-2 gap-4">
                    <label className="col-span-2 block space-y-1.5">
                      <span className="text-xs font-medium text-[#141416] flex justify-between">
                        <span>Down Payment</span>
                        <span className="font-mono font-semibold tabular-nums">{downPct}%</span>
                      </span>
                      <input
                        type="range"
                        min={10}
                        max={50}
                        step={5}
                        value={downPct}
                        onChange={(e) => setDownPct(Number(e.target.value))}
                        className="w-full accent-[#141416]"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-medium text-[#141416]">APR (%)</span>
                      <input
                        type="number"
                        min={1}
                        max={20}
                        step={0.25}
                        value={apr}
                        onChange={(e) => setApr(Math.max(0, Number(e.target.value) || 0))}
                        className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#D5D5D2] rounded-md"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-medium text-[#141416]">Term</span>
                      <select
                        value={termYears}
                        onChange={(e) => setTermYears(Number(e.target.value))}
                        className="w-full px-3 py-2 text-sm bg-white border border-[#D5D5D2] rounded-md"
                      >
                        <option value={5}>5 Years</option>
                        <option value={10}>10 Years</option>
                        <option value={15}>15 Years</option>
                        <option value={20}>20 Years</option>
                      </select>
                    </label>
                  </div>

                  <div className="bg-white border border-[#E4E4E2] rounded-md p-4">
                    <span className="text-xs text-[#55575E] block">Estimated Monthly Payment</span>
                    <p className="font-display text-2xl font-bold text-[#141416] tabular-nums mt-1">
                      {formatCurrency(monthlyPayment, listing.currency)}
                      <span className="text-sm font-normal text-[#55575E]">/mo</span>
                    </p>
                    <p className="text-xs text-[#55575E] tabular-nums mt-1">
                      Based on {formatCurrency(financedAmount, listing.currency)} financed
                    </p>
                  </div>
                </div>
                {listing.financing.disclaimer && (
                  <p className="text-xs text-[#767880] max-w-[70ch]">
                    {listing.financing.disclaimer}
                  </p>
                )}
              </section>
            )}

            {/* Buyer Inquiry Form */}
            <section
              id={`preview-inquiry-${mode}`}
              className="mt-9 pt-8 border-t border-[#E4E4E2] space-y-4"
            >
              <div>
                <h2 className="font-display text-xl font-bold text-[#141416]">
                  {listing.inquiryConfig.ctaHeading || 'Inquire About This Vessel'}
                </h2>
                <p className="text-sm text-[#55575E] mt-1">
                  Connect directly with {listing.inquiryConfig.brokerName || settings.brokerageName} for
                  survey records, private showings, or trade-in evaluations.
                </p>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setInquirySubmitted(true);
                }}
                className="space-y-4"
              >
                <div
                  className={`grid gap-4 ${
                    isMobile ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'
                  }`}
                >
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[#141416]">Full Name *</span>
                    <input
                      type="text"
                      required
                      value={inquiryName}
                      onChange={(e) => setInquiryName(e.target.value)}
                      placeholder="Jordan Taylor"
                      className="w-full px-3 py-2.5 text-sm border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[#141416]">Email Address *</span>
                    <input
                      type="email"
                      required
                      value={inquiryEmail}
                      onChange={(e) => setInquiryEmail(e.target.value)}
                      placeholder="jordan@example.com"
                      className="w-full px-3 py-2.5 text-sm border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[#141416]">Phone Number</span>
                    <input
                      type="tel"
                      value={inquiryPhone}
                      onChange={(e) => setInquiryPhone(e.target.value)}
                      placeholder="+1 (250) 555-0100"
                      className="w-full px-3 py-2.5 text-sm border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
                    />
                  </label>
                  {listing.inquiryConfig.showScheduleViewing && (
                    <label className="block space-y-1">
                      <span className="text-xs font-medium text-[#141416]">
                        Preferred Viewing Date
                      </span>
                      <input
                        type="date"
                        value={inquiryDate}
                        onChange={(e) => setInquiryDate(e.target.value)}
                        className="w-full px-3 py-2.5 text-sm border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
                      />
                    </label>
                  )}
                </div>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#141416]">Message</span>
                  <textarea
                    rows={3}
                    value={inquiryMessage}
                    onChange={(e) => setInquiryMessage(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
                  />
                </label>

                {listing.inquiryConfig.showTradeInOption && (
                  <label className="inline-flex items-center gap-2 text-sm text-[#55575E] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hasTradeIn}
                      onChange={(e) => setHasTradeIn(e.target.checked)}
                      className="w-4 h-4 accent-[#141416]"
                    />
                    <span>I have a current vessel to discuss for trade-in or brokerage</span>
                  </label>
                )}

                <div className="flex flex-wrap items-center gap-4">
                  <button
                    type="submit"
                    className="px-5 py-2.5 text-sm font-semibold text-white bg-[#141416] rounded-md hover:bg-[#2B2C31] transition-colors cursor-pointer"
                  >
                    Send Vessel Inquiry
                  </button>
                  {inquirySubmitted && (
                    <span className="text-xs text-[#15803D] font-medium">
                      Preview confirmed — exported Squarespace form routes to{' '}
                      {listing.inquiryConfig.formEndpoint || listing.inquiryConfig.email}.
                    </span>
                  )}
                </div>
              </form>
            </section>
          </div>

          {/* Right Sticky Pricing & Inquiry Panel (Desktop Only) */}
          {!isMobile && (
            <aside className="lg:sticky lg:top-20">
              <div className="bg-white border border-[#E4E4E2] rounded-lg p-6 space-y-5">
                <div>
                  <p className="text-xs text-[#55575E]">
                    {STATUS_LABELS[listing.status]}
                    {listing.stockNumber ? ` · Stock #${listing.stockNumber}` : ''}
                  </p>
                  <p className="font-display text-3xl font-bold text-[#141416] tabular-nums mt-1.5">
                    {formatCurrency(listing.price, listing.currency)}
                  </p>
                  {listing.priceDisplayNote && (
                    <p className="text-xs text-[#55575E] mt-1">{listing.priceDisplayNote}</p>
                  )}
                  {listing.financing.enabled && monthlyPayment > 0 && (
                    <p className="text-xs font-medium text-[#141416] tabular-nums mt-3 pt-3 border-t border-[#E4E4E2]">
                      Est. {formatCurrency(monthlyPayment, listing.currency)}/mo ({downPct}% down)
                    </p>
                  )}
                </div>

                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={scrollToInquiry}
                    className="w-full min-h-[44px] px-4 py-2.5 text-sm font-semibold text-white bg-[#141416] rounded-md hover:bg-[#2B2C31] transition-colors cursor-pointer"
                  >
                    Inquire About This Boat
                  </button>
                  <div className="grid grid-cols-2 gap-2.5">
                    <a
                      href={cleanTel ? `tel:${cleanTel}` : '#'}
                      className="min-h-[44px] inline-flex items-center justify-center gap-2 px-3 py-2 text-sm font-medium text-[#141416] bg-white border border-[#D5D5D2] rounded-md hover:border-[#141416] transition-colors"
                    >
                      <Phone className="w-4 h-4" />
                      <span>Call</span>
                    </a>
                    <a
                      href={cleanSms ? `sms:${cleanSms}` : '#'}
                      className="min-h-[44px] inline-flex items-center justify-center gap-2 px-3 py-2 text-sm font-medium text-[#141416] bg-white border border-[#D5D5D2] rounded-md hover:border-[#141416] transition-colors"
                    >
                      <MessageSquare className="w-4 h-4" />
                      <span>Text</span>
                    </a>
                  </div>
                </div>

                <dl className="pt-4 border-t border-[#E4E4E2] space-y-2 text-xs">
                  {listing.location && (
                    <div className="flex justify-between gap-3">
                      <dt className="text-[#55575E]">Location</dt>
                      <dd className="font-medium text-[#141416] text-right">{listing.location}</dd>
                    </div>
                  )}
                  <div className="flex justify-between gap-3">
                    <dt className="text-[#55575E]">Model Year</dt>
                    <dd className="font-medium text-[#141416] tabular-nums">{listing.year}</dd>
                  </div>
                  {listing.keySpecs.lengthFt && (
                    <div className="flex justify-between gap-3">
                      <dt className="text-[#55575E]">Length</dt>
                      <dd className="font-medium text-[#141416] tabular-nums">
                        {listing.keySpecs.lengthFt} ft
                      </dd>
                    </div>
                  )}
                  {listing.keySpecs.engineHours && (
                    <div className="flex justify-between gap-3">
                      <dt className="text-[#55575E]">Engine Hours</dt>
                      <dd className="font-medium text-[#141416] tabular-nums">
                        {listing.keySpecs.engineHours}
                      </dd>
                    </div>
                  )}
                  {listing.hullId && (
                    <div className="flex justify-between gap-3">
                      <dt className="text-[#55575E]">HIN</dt>
                      <dd className="font-mono font-medium text-[#141416]">{listing.hullId}</dd>
                    </div>
                  )}
                </dl>

                <div className="pt-4 border-t border-[#E4E4E2]">
                  <p className="text-sm font-semibold text-[#141416]">
                    {listing.inquiryConfig.brokerName || settings.defaultBrokerName}
                  </p>
                  <p className="text-xs text-[#55575E] mt-0.5">
                    {[listing.inquiryConfig.brokerTitle, settings.brokerageName]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
              </div>
            </aside>
          )}
        </div>

        {/* Similar Boat Recommendations */}
        {relatedBoats.length > 0 && (
          <section className="mt-14 pt-9 border-t border-[#E4E4E2]">
            <h2 className="font-display text-xl font-bold text-[#141416] mb-5">
              Similar Vessels from {settings.brokerageName}
            </h2>
            <div
              className={`grid gap-5 ${
                isMobile ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
              }`}
            >
              {relatedBoats.map((boat) => (
                <a
                  key={boat.id}
                  href={boat.listingUrl || `#${boat.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onSelectRelatedBoat(boat.id);
                  }}
                  className="group border border-[#E4E4E2] rounded-lg overflow-hidden bg-white hover:border-[#141416] transition-colors flex flex-col"
                >
                  <div className="aspect-[4/3] bg-[#ECECEB] overflow-hidden">
                    {boat.photos[0]?.url ? (
                      <img
                        src={boat.photos[0].url}
                        alt={boat.photos[0].alt || boat.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[#767880] text-sm">
                        {boat.make}
                      </div>
                    )}
                  </div>
                  <div className="p-4 space-y-1.5">
                    <p className="text-xs text-[#55575E]">
                      {[
                        boat.boatClass,
                        boat.keySpecs.lengthFt ? `${boat.keySpecs.lengthFt} ft` : '',
                        boat.location.split('—')[0].trim(),
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                    <h3 className="font-display text-base font-semibold text-[#141416]">
                      {boat.title}
                    </h3>
                    <p className="text-sm font-semibold text-[#141416] tabular-nums font-mono">
                      {formatCurrency(boat.price, boat.currency)}
                    </p>
                  </div>
                </a>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Mobile Sticky Bottom Action Bar (Call / Text / Inquire — strictly compact <= 58px) */}
      {isMobile && (
        <div className="sticky bottom-0 inset-x-0 z-20 bg-white/95 backdrop-blur-sm border-t border-[#E4E4E2] px-3 py-2 grid grid-cols-3 gap-2">
          <a
            href={cleanTel ? `tel:${cleanTel}` : '#'}
            className="min-h-[42px] inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-[#141416] bg-white border border-[#D5D5D2] rounded-md"
          >
            <Phone className="w-3.5 h-3.5" />
            Call
          </a>
          <a
            href={cleanSms ? `sms:${cleanSms}` : '#'}
            className="min-h-[42px] inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-[#141416] bg-white border border-[#D5D5D2] rounded-md"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            Text
          </a>
          <button
            type="button"
            onClick={scrollToInquiry}
            className="min-h-[42px] inline-flex items-center justify-center text-xs font-semibold text-white bg-[#141416] rounded-md cursor-pointer"
          >
            Inquire
          </button>
        </div>
      )}

      {/* Full-Screen Photo Lightbox */}
      {lightboxOpen && activePhoto && (
        <div
          className="fixed inset-0 z-50 bg-[#141416]/95 text-white flex flex-col justify-between p-5"
          role="dialog"
          aria-modal="true"
          aria-label="Full-screen photo viewer"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLightboxOpen(false);
          }}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono tabular-nums opacity-85">
              {safeIdx + 1} / {listing.photos.length} · {listing.title}
            </span>
            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              aria-label="Close full-screen photo viewer"
              className="w-10 h-10 rounded-md bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="relative flex-1 min-h-0 flex items-center justify-center px-12 py-4">
            {listing.photos.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  setPhotoIdx((prev) => (prev - 1 + listing.photos.length) % listing.photos.length)
                }
                aria-label="Previous photo"
                className="absolute left-2 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
            )}
            <img
              src={activePhoto.url}
              alt={activePhoto.alt || listing.title}
              referrerPolicy="no-referrer"
              className="max-w-full max-h-[78vh] object-contain rounded"
            />
            {listing.photos.length > 1 && (
              <button
                type="button"
                onClick={() => setPhotoIdx((prev) => (prev + 1) % listing.photos.length)}
                aria-label="Next photo"
                className="absolute right-2 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            )}
          </div>

          <p className="text-center text-sm text-white/85">
            {activePhoto.caption || activePhoto.alt}
          </p>
        </div>
      )}
    </article>
  );

  if (isMobile) {
    return (
      <div className="py-8 px-4 flex flex-col items-center">
        <div className="mb-4 text-center">
          <p className="text-xs font-medium text-[#55575E]">
            Mobile Responsive Preview · 390px Viewport · Sticky Call, Text &amp; Inquiry Bar
          </p>
        </div>
        <div className="w-[390px] max-w-full h-[760px] bg-white border-[6px] border-[#141416] rounded-[32px] overflow-hidden shadow-lg flex flex-col">
          <div className="h-7 bg-[#141416] flex items-center justify-center shrink-0">
            <div className="w-20 h-3.5 rounded-full bg-[#27282D]" />
          </div>
          <div className="flex-1 overflow-y-auto">{pageContent}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-6">
      <div className="bg-white border border-[#E4E4E2] rounded-lg overflow-hidden">
        <div className="px-5 py-2.5 bg-[#FAFAF9] border-b border-[#E4E4E2] flex items-center justify-between gap-4 text-xs text-[#55575E]">
          <span className="font-mono truncate">
            {listing.listingUrl || `${settings.siteBaseUrl}/listings/${listing.urlSlug}`}
          </span>
          <span className="shrink-0">Desktop Squarespace Code Block Preview</span>
        </div>
        {pageContent}
      </div>
    </div>
  );
}
