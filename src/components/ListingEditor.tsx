import React, { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Calculator,
  Camera,
  Check,
  Compass,
  FileText,
  Globe,
  ImagePlus,
  Link2,
  Mail,
  Plus,
  Save,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { compressUploadedImage } from '../lib/imageUpload';
import { ListingAiAssistant } from './ListingAiAssistant';
import {
  BLUEPRINT_LIMITS,
  BOAT_IMAGE_TAG_OPTIONS,
  BoatListing,
  BoatPhoto,
  BrokerageSettings,
  CurrencyCode,
  ListingStatus,
  SpecGroup,
  VesselCondition,
  computeMonthlyPayment,
  formatCurrency,
  generateAutoSeoDescription,
  generateAutoSeoTitle,
  isRedImageTag,
  slugifyListing,
} from '../types/listing';

interface ListingEditorProps {
  listing: BoatListing;
  allListings: BoatListing[];
  settings: BrokerageSettings;
  isDirty: boolean;
  isSaving: boolean;
  saveFeedback: string | null;
  onChange: (next: BoatListing) => void;
  onSave: () => void;
}

type EditorSection =
  | 'details'
  | 'photos'
  | 'specs'
  | 'story'
  | 'tour-finance'
  | 'inquiry-related'
  | 'seo';

const EDITOR_SECTIONS: Array<{
  id: EditorSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'details', label: 'Core Info & Pricing', icon: FileText },
  { id: 'photos', label: 'Photos & Alt Text', icon: Camera },
  { id: 'specs', label: 'Technical Specs', icon: Sliders },
  { id: 'story', label: 'Description & History', icon: Compass },
  { id: 'tour-finance', label: '360° Tour, Video & Financing', icon: Calculator },
  { id: 'inquiry-related', label: 'Inquiry & Similar Boats', icon: Mail },
  { id: 'seo', label: 'URL & SEO Settings', icon: Globe },
];


export function ListingEditor({
  listing,
  allListings,
  settings,
  isDirty,
  isSaving,
  saveFeedback,
  onChange,
  onSave,
}: ListingEditorProps) {
  const [activeSection, setActiveSection] = useState<EditorSection>('details');
  const [showAiAssistant, setShowAiAssistant] = useState(true);
  const [newPhotoUrl, setNewPhotoUrl] = useState('');
  const [newPhotoCaption, setNewPhotoCaption] = useState('');
  const [newHighlight, setNewHighlight] = useState('');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const update = (patch: Partial<BoatListing>) => {
    onChange({ ...listing, ...patch });
  };

  const handleAddPhotoUrl = () => {
    const url = newPhotoUrl.trim();
    if (!url || listing.photos.length >= BLUEPRINT_LIMITS.PHOTOS_MAX) return;
    const nextIdx = listing.photos.length + 1;
    const defaultAlt = `${listing.year} ${listing.make} ${listing.model} – ${
      newPhotoCaption.trim() || `Gallery Photo ${nextIdx}`
    }`;
    const photo: BoatPhoto = {
      id: `photo-${Date.now()}`,
      url,
      alt: defaultAlt,
      caption: newPhotoCaption.trim(),
      width: 1600,
      height: 900,
    };
    update({ photos: [...listing.photos, photo] });
    setNewPhotoUrl('');
    setNewPhotoCaption('');
  };

  const handleUploadFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;
    setUploadError(null);

    const remaining = BLUEPRINT_LIMITS.PHOTOS_MAX - listing.photos.length;
    const batch = files.slice(0, remaining);
    const added: BoatPhoto[] = [];

    for (const file of batch) {
      try {
        const { dataUrl, width, height } = await compressUploadedImage(file);
        const cleanName = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim();
        added.push({
          id: `upload-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          url: dataUrl,
          alt: `${listing.year} ${listing.make} ${listing.model} – ${cleanName || 'Vessel photograph'}`,
          caption: cleanName,
          width,
          height,
        });
      } catch {
        setUploadError(`Could not process "${file.name}". Please try a JPG, PNG, or WebP image.`);
      }
    }

    if (added.length > 0) {
      update({ photos: [...listing.photos, ...added] });
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const movePhoto = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= listing.photos.length) return;
    const next = [...listing.photos];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    update({ photos: next });
  };

  const updatePhoto = (index: number, patch: Partial<BoatPhoto>) => {
    const next = listing.photos.map((p, idx) => (idx === index ? { ...p, ...patch } : p));
    update({ photos: next });
  };

  const removePhoto = (index: number) => {
    update({ photos: listing.photos.filter((_, idx) => idx !== index) });
  };

  const autoGenerateAltTexts = () => {
    const next = listing.photos.map((p, i) => ({
      ...p,
      alt: `${listing.year} ${listing.make} ${listing.model} – ${
        p.caption.trim() || (i === 0 ? 'Primary Exterior Profile' : `Detail View ${i + 1}`)
      }${listing.location ? ` in ${listing.location.split('—')[0].trim()}` : ''}`,
    }));
    update({ photos: next });
  };

  const addSpecGroup = () => {
    if (listing.specGroups.length >= BLUEPRINT_LIMITS.SPEC_GROUPS_MAX) return;
    const nextGroup: SpecGroup = {
      id: `sg-${Date.now()}`,
      category: 'Additional Equipment',
      items: [{ label: '', value: '' }],
    };
    update({ specGroups: [...listing.specGroups, nextGroup] });
  };

  const updateSpecGroup = (groupIndex: number, nextGroup: SpecGroup) => {
    update({
      specGroups: listing.specGroups.map((g, idx) => (idx === groupIndex ? nextGroup : g)),
    });
  };

  const removeSpecGroup = (groupIndex: number) => {
    update({ specGroups: listing.specGroups.filter((_, idx) => idx !== groupIndex) });
  };

  const addHighlight = () => {
    const text = newHighlight.trim();
    if (!text || listing.highlights.length >= BLUEPRINT_LIMITS.HIGHLIGHTS_MAX) return;
    update({ highlights: [...listing.highlights, text] });
    setNewHighlight('');
  };

  const toggleRelatedBoat = (boatId: string) => {
    const exists = listing.relatedListingIds.includes(boatId);
    if (exists) {
      update({ relatedListingIds: listing.relatedListingIds.filter((id) => id !== boatId) });
    } else if (listing.relatedListingIds.length < BLUEPRINT_LIMITS.RELATED_IDS_MAX) {
      update({ relatedListingIds: [...listing.relatedListingIds, boatId] });
    }
  };

  const autoSeoTitle = generateAutoSeoTitle(listing, settings.brokerageName);
  const autoSeoDescription = generateAutoSeoDescription(listing, settings.brokerageName);
  const effectiveSeoTitle = listing.seo.customTitleOverride
    ? listing.seo.metaTitle
    : autoSeoTitle;
  const effectiveSeoDesc = listing.seo.customDescriptionOverride
    ? listing.seo.metaDescription
    : autoSeoDescription;

  const monthlyPreview = computeMonthlyPayment(
    listing.price,
    listing.financing.downPaymentPercent,
    listing.financing.interestRate,
    listing.financing.termYears
  );

  const otherBoats = allListings.filter((b) => b.id !== listing.id && b.status !== 'archived');

  return (
    <div className="max-w-[1440px] mx-auto px-6 py-6">
      <div
        className={`grid grid-cols-1 gap-6 items-start ${
          showAiAssistant
            ? 'lg:grid-cols-[220px_minmax(0,1fr)] xl:grid-cols-[220px_minmax(0,1fr)_370px]'
            : 'lg:grid-cols-[240px_minmax(0,1fr)]'
        }`}
      >
        {/* Left Section Navigation */}
        <aside className="bg-white border border-[#E4E4E2] rounded-lg p-2 lg:sticky lg:top-20">
          <div className="px-3 py-2 border-b border-[#E4E4E2] mb-1.5">
            <p className="text-xs font-semibold text-[#141416] truncate">{listing.title}</p>
            <p className="text-[11px] text-[#55575E] tabular-nums mt-0.5">
              {listing.stockNumber || listing.id} · {formatCurrency(listing.price, listing.currency)}
            </p>
          </div>
          <nav className="space-y-0.5" aria-label="Listing editor sections">
            {EDITOR_SECTIONS.map((section) => {
              const Icon = section.icon;
              const isActive = activeSection === section.id;
              return (
                <button
                  key={section.id}
                  type="button"
                  onClick={() => setActiveSection(section.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 text-left text-sm rounded-md transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#141416] text-white font-medium'
                      : 'text-[#55575E] hover:bg-[#F6F6F5] hover:text-[#141416]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{section.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="mt-3 pt-3 border-t border-[#E4E4E2] px-1 space-y-2">
            <button
              type="button"
              onClick={() => setShowAiAssistant((prev) => !prev)}
              className={`w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold rounded-md border transition-colors cursor-pointer ${
                showAiAssistant
                  ? 'bg-[#FAFAF9] text-[#141416] border-[#141416]'
                  : 'bg-white text-[#141416] border-[#D5D5D2] hover:border-[#141416]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              {showAiAssistant ? 'Hide AI Assistant' : 'Open AI Assistant'}
            </button>

            <button
              type="button"
              onClick={onSave}
              disabled={isSaving}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-sm font-medium text-white bg-[#141416] rounded-md hover:bg-[#2B2C31] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {saveFeedback ? (
                <>
                  <Check className="w-4 h-4" />
                  {saveFeedback}
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  {isSaving ? 'Saving...' : isDirty ? 'Save Changes' : 'Saved'}
                </>
              )}
            </button>
            <p className="text-[11px] text-[#767880] text-center">
              HTML &amp; JSON-LD regenerate live as you edit.
            </p>
          </div>
        </aside>

        {/* Right Section Form Surface */}
        <div className="bg-white border border-[#E4E4E2] rounded-lg p-6 sm:p-8 space-y-6">
          {/* SECTION 1: CORE DETAILS & PRICING */}
          {activeSection === 'details' && (
            <div className="space-y-6">
              <div className="border-b border-[#E4E4E2] pb-4">
                <h2 className="text-lg font-semibold text-[#141416]">Core Vessel Information &amp; Pricing</h2>
                <p className="text-sm text-[#55575E] mt-1">
                  Structured directly into the page H1, sticky pricing panel, and Schema.org Product/Offer JSON-LD.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <label className="block space-y-1.5 sm:col-span-2 lg:col-span-3">
                  <span className="text-xs font-medium text-[#141416]">Listing Headline (H1)</span>
                  <input
                    type="text"
                    maxLength={BLUEPRINT_LIMITS.TITLE_MAX}
                    value={listing.title}
                    onChange={(e) => update({ title: e.target.value })}
                    placeholder="2022 Prestige 460 Flybridge"
                    className="w-full px-3 py-2 text-sm border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#141416]">Model Year</span>
                  <input
                    type="number"
                    min={1900}
                    max={2100}
                    value={listing.year}
                    onChange={(e) => update({ year: Number(e.target.value) || new Date().getFullYear() })}
                    className="w-full px-3 py-2 text-sm font-mono border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#141416]">Builder / Make</span>
                  <input
                    type="text"
                    maxLength={BLUEPRINT_LIMITS.MAKE_MAX}
                    value={listing.make}
                    onChange={(e) => update({ make: e.target.value })}
                    placeholder="Prestige"
                    className="w-full px-3 py-2 text-sm border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#141416]">Model</span>
                  <input
                    type="text"
                    maxLength={BLUEPRINT_LIMITS.MODEL_MAX}
                    value={listing.model}
                    onChange={(e) => update({ model: e.target.value })}
                    placeholder="460 Flybridge"
                    className="w-full px-3 py-2 text-sm border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#141416]">Boat Class</span>
                  <input
                    type="text"
                    maxLength={BLUEPRINT_LIMITS.BOAT_CLASS_MAX}
                    value={listing.boatClass}
                    onChange={(e) => update({ boatClass: e.target.value })}
                    placeholder="Flybridge Motor Yacht"
                    className="w-full px-3 py-2 text-sm border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#141416]">Condition</span>
                  <select
                    value={listing.condition}
                    onChange={(e) => update({ condition: e.target.value as VesselCondition })}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
                  >
                    <option value="Brokerage">Brokerage</option>
                    <option value="Used">Used</option>
                    <option value="New">New</option>
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#141416]">Listing Status</span>
                  <select
                    value={listing.status}
                    onChange={(e) => update({ status: e.target.value as ListingStatus })}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
                  >
                    <option value="available">Available</option>
                    <option value="pending">Sale Pending</option>
                    <option value="sold">Sold</option>
                    <option value="draft">Draft</option>
                  </select>
                </label>
              </div>

              <div className="pt-4 border-t border-[#E4E4E2] grid grid-cols-1 sm:grid-cols-3 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#141416]">Asking Price (Whole Number)</span>
                  <input
                    type="number"
                    min={0}
                    step={500}
                    value={listing.price}
                    onChange={(e) => update({ price: Math.max(0, Number(e.target.value) || 0) })}
                    className="w-full px-3 py-2 text-sm font-mono border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#141416]">Currency</span>
                  <select
                    value={listing.currency}
                    onChange={(e) => update({ currency: e.target.value as CurrencyCode })}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
                  >
                    <option value="CAD">CAD ($)</option>
                    <option value="USD">USD ($)</option>
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#141416]">Price Subtitle Note</span>
                  <input
                    type="text"
                    maxLength={BLUEPRINT_LIMITS.PRICE_NOTE_MAX}
                    value={listing.priceDisplayNote}
                    onChange={(e) => update({ priceDisplayNote: e.target.value })}
                    placeholder="Canadian Duty Paid · Boathouse Kept"
                    className="w-full px-3 py-2 text-sm border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
                  />
                </label>
              </div>

              <div className="pt-4 border-t border-[#E4E4E2] grid grid-cols-1 sm:grid-cols-3 gap-4">
                <label className="block space-y-1.5 sm:col-span-3">
                  <span className="text-xs font-medium text-[#141416]">Location / Marina</span>
                  <input
                    type="text"
                    maxLength={BLUEPRINT_LIMITS.LOCATION_MAX}
                    value={listing.location}
                    onChange={(e) => update({ location: e.target.value })}
                    placeholder="Sidney, BC — Port Sidney Marina"
                    className="w-full px-3 py-2 text-sm border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#141416]">Stock Number (SKU)</span>
                  <input
                    type="text"
                    maxLength={BLUEPRINT_LIMITS.STOCK_MAX}
                    value={listing.stockNumber}
                    onChange={(e) => update({ stockNumber: e.target.value })}
                    placeholder="BD-2022-P460"
                    className="w-full px-3 py-2 text-sm font-mono border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
                  />
                </label>

                <label className="block space-y-1.5 sm:col-span-2">
                  <span className="text-xs font-medium text-[#141416]">Hull Identification Number (HIN)</span>
                  <input
                    type="text"
                    maxLength={BLUEPRINT_LIMITS.HULL_ID_MAX}
                    value={listing.hullId}
                    onChange={(e) => update({ hullId: e.target.value })}
                    placeholder="Optional — included in structured data when present"
                    className="w-full px-3 py-2 text-sm font-mono border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
                  />
                </label>
              </div>

              <div className="pt-4 border-t border-[#E4E4E2] space-y-4">
                <div>
                  <h3 className="text-sm font-semibold text-[#141416]">Listings Grid Card Controls</h3>
                  <p className="text-xs text-[#55575E] mt-0.5">
                    Controls how this boat appears in the main inventory grid on bentleydockside.com/listings.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-[#141416]">Grid Position Order</span>
                    <input
                      type="number"
                      min={0}
                      max={BLUEPRINT_LIMITS.GRID_ORDER_MAX}
                      value={listing.gridOrder}
                      onChange={(e) =>
                        update({ gridOrder: Math.max(0, Number(e.target.value) || 0) })
                      }
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-[#141416] flex items-center justify-between gap-2">
                      <span>Main Image Tag</span>
                      {listing.gridBadge.trim() && (
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-semibold text-white ${
                            isRedImageTag(listing.gridBadge) ? 'bg-[#DC2626]' : 'bg-[#141416]'
                          }`}
                        >
                          {listing.gridBadge.trim()}
                        </span>
                      )}
                    </span>
                    <select
                      value={listing.gridBadge}
                      onChange={(e) => update({ gridBadge: e.target.value })}
                      className="w-full px-3 py-2 text-sm bg-white border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
                    >
                      <option value="">No Tag</option>
                      {BOAT_IMAGE_TAG_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label} ({opt.tone === 'red' ? 'Red' : 'Black'})
                        </option>
                      ))}
                      {listing.gridBadge &&
                        !BOAT_IMAGE_TAG_OPTIONS.some((o) => o.value === listing.gridBadge) && (
                          <option value={listing.gridBadge}>{listing.gridBadge} (Black)</option>
                        )}
                    </select>
                  </label>
                </div>

                <div className="flex flex-wrap gap-5 pt-1">
                  <label className="inline-flex items-center gap-2 text-sm text-[#141416] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={listing.showInGrid}
                      onChange={(e) => update({ showInGrid: e.target.checked })}
                      className="w-4 h-4 accent-[#141416]"
                    />
                    <span>Show on /listings Grid</span>
                  </label>

                  <label className="inline-flex items-center gap-2 text-sm text-[#141416] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={listing.trailerIncluded}
                      onChange={(e) => update({ trailerIncluded: e.target.checked })}
                      className="w-4 h-4 accent-[#141416]"
                    />
                    <span>Trailer Included</span>
                  </label>

                  <label className="inline-flex items-center gap-2 text-sm text-[#141416] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={listing.featuredInGrid}
                      onChange={(e) => update({ featuredInGrid: e.target.checked })}
                      className="w-4 h-4 accent-[#141416]"
                    />
                    <span>Featured Vessel</span>
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* SECTION 2: PHOTOGRAPHY */}
          {activeSection === 'photos' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E4E4E2] pb-4">
                <div>
                  <h2 className="text-lg font-semibold text-[#141416]">Gallery Photography &amp; Alt Text</h2>
                  <p className="text-sm text-[#55575E] mt-1">
                    Reference Squarespace CDN image URLs for optimal speed, or upload local photographs for immediate previewing.
                  </p>
                </div>
                {listing.photos.length > 0 && (
                  <button
                    type="button"
                    onClick={autoGenerateAltTexts}
                    className="px-3 py-1.5 text-xs font-medium text-[#141416] bg-white border border-[#D5D5D2] rounded-md hover:border-[#141416] transition-colors cursor-pointer"
                  >
                    Generate Descriptive Alt Text
                  </button>
                )}
              </div>

              {/* Add Photo Bar */}
              <div className="p-4 bg-[#F6F6F5] border border-[#E4E4E2] rounded-md space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-[1.5fr_1fr_auto] gap-3 items-end">
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[#141416]">Image URL (Squarespace Asset / HTTPS)</span>
                    <input
                      type="url"
                      value={newPhotoUrl}
                      onChange={(e) => setNewPhotoUrl(e.target.value)}
                      placeholder="https://images.squarespace-cdn.com/content/..."
                      className="w-full px-3 py-2 text-sm bg-white font-mono border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[#141416]">Caption (Optional)</span>
                    <input
                      type="text"
                      value={newPhotoCaption}
                      onChange={(e) => setNewPhotoCaption(e.target.value)}
                      placeholder="Main salon looking aft"
                      className="w-full px-3 py-2 text-sm bg-white border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={handleAddPhotoUrl}
                    disabled={!newPhotoUrl.trim() || listing.photos.length >= BLUEPRINT_LIMITS.PHOTOS_MAX}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#141416] rounded-md hover:bg-[#2B2C31] disabled:opacity-40 cursor-pointer whitespace-nowrap"
                  >
                    <ImagePlus className="w-4 h-4" />
                    Add URL
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E4E4E2]">
                  <div className="flex items-center gap-3">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      multiple
                      onChange={(e) => void handleUploadFiles(e)}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={listing.photos.length >= BLUEPRINT_LIMITS.PHOTOS_MAX}
                      className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-[#141416] bg-white border border-[#D5D5D2] rounded-md hover:border-[#141416] disabled:opacity-40 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      Upload Local Photos
                    </button>
                    <span className="text-xs text-[#55575E] tabular-nums">
                      {listing.photos.length} / {BLUEPRINT_LIMITS.PHOTOS_MAX} photos
                    </span>
                  </div>
                  <p className="text-[11px] text-[#767880]">
                    Tip: First photo becomes the Hero LCP image (`fetchpriority=&quot;high&quot;`).
                  </p>
                </div>
                {uploadError && <p className="text-xs text-[#B91C1C]">{uploadError}</p>}
              </div>

              {/* Photo Cards */}
              {listing.photos.length === 0 ? (
                <div className="py-10 text-center border border-dashed border-[#D5D5D2] rounded-md text-sm text-[#55575E]">
                  No photographs added yet. Paste a Squarespace CDN URL or upload images above.
                </div>
              ) : (
                <div className="divide-y divide-[#E4E4E2] border border-[#E4E4E2] rounded-md">
                  {listing.photos.map((photo, idx) => (
                    <div key={photo.id} className="p-4 flex flex-col sm:flex-row gap-4">
                      <div className="w-full sm:w-44 aspect-video bg-[#ECECEB] rounded overflow-hidden shrink-0 border border-[#E4E4E2] relative">
                        <img
                          src={photo.url}
                          alt={photo.alt || listing.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        {idx === 0 && (
                          <span className="absolute top-2 left-2 px-2 py-0.5 text-[11px] font-medium bg-[#141416]/85 text-white rounded">
                            Primary Hero
                          </span>
                        )}
                      </div>

                      <div className="flex-1 space-y-2.5 min-w-0">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <label className="block space-y-1">
                            <span className="text-[11px] font-medium text-[#55575E]">Image Source URL</span>
                            <input
                              type="text"
                              value={photo.url}
                              onChange={(e) => updatePhoto(idx, { url: e.target.value })}
                              className="w-full px-2.5 py-1.5 text-xs font-mono border border-[#D5D5D2] rounded focus:outline-none focus:border-[#141416]"
                            />
                          </label>
                          <label className="block space-y-1">
                            <span className="text-[11px] font-medium text-[#55575E]">Gallery Caption</span>
                            <input
                              type="text"
                              value={photo.caption}
                              onChange={(e) => updatePhoto(idx, { caption: e.target.value })}
                              className="w-full px-2.5 py-1.5 text-xs border border-[#D5D5D2] rounded focus:outline-none focus:border-[#141416]"
                            />
                          </label>
                        </div>
                        <label className="block space-y-1">
                          <span className="text-[11px] font-medium text-[#55575E]">
                            SEO Descriptive Alt Text (Crawlable &amp; Accessible)
                          </span>
                          <input
                            type="text"
                            value={photo.alt}
                            onChange={(e) => updatePhoto(idx, { alt: e.target.value })}
                            placeholder="Describe the angle, vessel model, and key feature shown"
                            className="w-full px-2.5 py-1.5 text-xs border border-[#D5D5D2] rounded focus:outline-none focus:border-[#141416]"
                          />
                        </label>
                      </div>

                      <div className="flex sm:flex-col items-center justify-end sm:justify-start gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => movePhoto(idx, -1)}
                          disabled={idx === 0}
                          aria-label="Move photo up"
                          className="p-1.5 text-[#55575E] hover:text-[#141416] disabled:opacity-30 rounded hover:bg-[#F6F6F5] cursor-pointer"
                        >
                          <ArrowUp className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => movePhoto(idx, 1)}
                          disabled={idx === listing.photos.length - 1}
                          aria-label="Move photo down"
                          className="p-1.5 text-[#55575E] hover:text-[#141416] disabled:opacity-30 rounded hover:bg-[#F6F6F5] cursor-pointer"
                        >
                          <ArrowDown className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removePhoto(idx)}
                          aria-label="Remove photo"
                          className="p-1.5 text-[#55575E] hover:text-[#B91C1C] rounded hover:bg-[#F6F6F5] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* SECTION 3: KEY & EXPANDABLE TECHNICAL SPECS */}
          {activeSection === 'specs' && (
            <div className="space-y-8">
              <div>
                <div className="border-b border-[#E4E4E2] pb-4 mb-5">
                  <h2 className="text-lg font-semibold text-[#141416]">Key Specifications Grid (Icon Strip)</h2>
                  <p className="text-sm text-[#55575E] mt-1">
                    Displayed prominently beneath the gallery with crisp marine icons and exported as Schema.org properties.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {(
                    [
                      ['lengthFt', 'Length Overall (ft)', '46.9'],
                      ['beamFt', 'Beam (ft)', '14.1'],
                      ['draftFt', 'Draft (ft)', '3.5'],
                      ['engineSummary', 'Engine Summary', 'Twin Volvo IPS 600 (880 HP)'],
                      ['engineHours', 'Engine Hours', '284 hrs'],
                      ['fuelType', 'Fuel Type', 'Diesel'],
                      ['cabins', 'Cabins', '2 + Crew'],
                      ['heads', 'Heads', '2'],
                      ['hullMaterial', 'Hull Material', 'Fiberglass (FRP)'],
                      ['cruisingSpeedKnots', 'Cruising Speed', '24 kn'],
                      ['maxSpeedKnots', 'Max Speed', '32 kn'],
                    ] as const
                  ).map(([field, label, placeholder]) => (
                    <label key={field} className="block space-y-1.5">
                      <span className="text-xs font-medium text-[#141416]">{label}</span>
                      <input
                        type="text"
                        value={listing.keySpecs[field]}
                        onChange={(e) =>
                          update({
                            keySpecs: { ...listing.keySpecs, [field]: e.target.value },
                          })
                        }
                        placeholder={placeholder}
                        className="w-full px-3 py-2 text-sm border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
                      />
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E4E4E2] pb-4 mb-5">
                  <div>
                    <h3 className="text-base font-semibold text-[#141416]">
                      Expandable Technical Specification Groups
                    </h3>
                    <p className="text-xs text-[#55575E] mt-0.5">
                      Rendered using native semantic &lt;details&gt; accordions so search engines index every specification without JS.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={addSpecGroup}
                    disabled={listing.specGroups.length >= BLUEPRINT_LIMITS.SPEC_GROUPS_MAX}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#141416] rounded-md hover:bg-[#2B2C31] disabled:opacity-40 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Spec Category
                  </button>
                </div>

                <div className="space-y-4">
                  {listing.specGroups.map((group, gIdx) => (
                    <div
                      key={group.id}
                      className="border border-[#E4E4E2] rounded-md p-4 bg-[#FAFAF9] space-y-3"
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="text"
                          value={group.category}
                          onChange={(e) =>
                            updateSpecGroup(gIdx, { ...group, category: e.target.value })
                          }
                          placeholder="Category Title (e.g., Propulsion & Mechanical)"
                          className="flex-1 px-3 py-1.5 text-sm font-semibold bg-white border border-[#D5D5D2] rounded focus:outline-none focus:border-[#141416]"
                        />
                        <button
                          type="button"
                          onClick={() => removeSpecGroup(gIdx)}
                          aria-label={`Remove ${group.category}`}
                          className="p-1.5 text-[#55575E] hover:text-[#B91C1C] rounded hover:bg-[#ECECEB] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="space-y-2">
                        {group.items.map((item, iIdx) => (
                          <div key={iIdx} className="grid grid-cols-[1fr_1.4fr_auto] gap-2">
                            <input
                              type="text"
                              value={item.label}
                              onChange={(e) => {
                                const nextItems = group.items.map((row, r) =>
                                  r === iIdx ? { ...row, label: e.target.value } : row
                                );
                                updateSpecGroup(gIdx, { ...group, items: nextItems });
                              }}
                              placeholder="Spec Label"
                              className="px-2.5 py-1.5 text-xs bg-white border border-[#D5D5D2] rounded focus:outline-none focus:border-[#141416]"
                            />
                            <input
                              type="text"
                              value={item.value}
                              onChange={(e) => {
                                const nextItems = group.items.map((row, r) =>
                                  r === iIdx ? { ...row, value: e.target.value } : row
                                );
                                updateSpecGroup(gIdx, { ...group, items: nextItems });
                              }}
                              placeholder="Value"
                              className="px-2.5 py-1.5 text-xs bg-white border border-[#D5D5D2] rounded focus:outline-none focus:border-[#141416]"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const nextItems = group.items.filter((_, r) => r !== iIdx);
                                updateSpecGroup(gIdx, { ...group, items: nextItems });
                              }}
                              aria-label="Remove spec row"
                              className="p-1.5 text-[#767880] hover:text-[#B91C1C] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          updateSpecGroup(gIdx, {
                            ...group,
                            items: [...group.items, { label: '', value: '' }],
                          })
                        }
                        className="text-xs font-medium text-[#141416] hover:underline underline-offset-2 cursor-pointer"
                      >
                        + Add specification row
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* SECTION 4: DESCRIPTION, HIGHLIGHTS & OWNERSHIP HISTORY */}
          {activeSection === 'story' && (
            <div className="space-y-6">
              <div className="border-b border-[#E4E4E2] pb-4">
                <h2 className="text-lg font-semibold text-[#141416]">
                  Boat Description, Highlights &amp; Ownership History
                </h2>
                <p className="text-sm text-[#55575E] mt-1">
                  Editorial brokerage narrative and provenance exported as clean semantic HTML paragraphs.
                </p>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#141416]">Lead Summary (1–2 sentences)</span>
                <textarea
                  rows={2}
                  maxLength={BLUEPRINT_LIMITS.SUMMARY_MAX}
                  value={listing.summary}
                  onChange={(e) => update({ summary: e.target.value })}
                  placeholder="Concise introduction highlighting vessel pedigree, power, and standout layout."
                  className="w-full px-3 py-2 text-sm border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#141416]">Full Vessel Description</span>
                <textarea
                  rows={8}
                  maxLength={BLUEPRINT_LIMITS.DESCRIPTION_MAX}
                  value={listing.description}
                  onChange={(e) => update({ description: e.target.value })}
                  placeholder="Separate paragraphs with a blank line."
                  className="w-full px-3 py-2 text-sm leading-relaxed border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
                />
              </label>

              <div className="space-y-3 pt-2 border-t border-[#E4E4E2]">
                <span className="text-xs font-medium text-[#141416] block">
                  Notable Equipment &amp; Highlights ({listing.highlights.length}/{BLUEPRINT_LIMITS.HIGHLIGHTS_MAX})
                </span>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newHighlight}
                    onChange={(e) => setNewHighlight(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addHighlight();
                      }
                    }}
                    placeholder="e.g., Dual-station Volvo Penta IPS Joystick Docking"
                    className="flex-1 px-3 py-2 text-sm border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
                  />
                  <button
                    type="button"
                    onClick={addHighlight}
                    disabled={!newHighlight.trim()}
                    className="px-4 py-2 text-sm font-medium text-white bg-[#141416] rounded-md hover:bg-[#2B2C31] disabled:opacity-40 cursor-pointer"
                  >
                    Add
                  </button>
                </div>
                {listing.highlights.length > 0 && (
                  <ul className="divide-y divide-[#E4E4E2] border border-[#E4E4E2] rounded-md">
                    {listing.highlights.map((item, idx) => (
                      <li key={idx} className="px-3 py-2 flex items-center justify-between gap-3 text-sm">
                        <span className="text-[#141416]">{item}</span>
                        <button
                          type="button"
                          onClick={() =>
                            update({ highlights: listing.highlights.filter((_, i) => i !== idx) })
                          }
                          aria-label="Remove highlight"
                          className="text-[#767880] hover:text-[#B91C1C] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <label className="block space-y-1.5 pt-2 border-t border-[#E4E4E2]">
                <span className="text-xs font-medium text-[#141416]">
                  Ownership Provenance &amp; Maintenance History
                </span>
                <textarea
                  rows={5}
                  maxLength={BLUEPRINT_LIMITS.OWNERSHIP_MAX}
                  value={listing.ownershipHistory}
                  onChange={(e) => update({ ownershipHistory: e.target.value })}
                  placeholder="Detail prior ownership, covered moorage, recent haul-out survey, engine services, and antifouling dates."
                  className="w-full px-3 py-2 text-sm leading-relaxed border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
                />
              </label>
            </div>
          )}

          {/* SECTION 5: 360° CLOUD PANO TOUR, YOUTUBE VIDEO & FINANCING CALCULATOR */}
          {activeSection === 'tour-finance' && (
            <div className="space-y-8">
              <div className="space-y-4">
                <div className="border-b border-[#E4E4E2] pb-4">
                  <h2 className="text-lg font-semibold text-[#141416]">
                    CloudPano 360° Virtual Tour &amp; YouTube Video
                  </h2>
                  <p className="text-sm text-[#55575E] mt-1">
                    Both embeds render inside fixed 16:9 lazy-loaded frames — zero layout shift and zero iframe height feedback loops.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block space-y-1.5 sm:col-span-2">
                    <span className="text-xs font-medium text-[#141416]">
                      CloudPano 360° Virtual Tour URL (or Matterport / Kuula)
                    </span>
                    <input
                      type="url"
                      maxLength={BLUEPRINT_LIMITS.TOUR_URL_MAX}
                      value={listing.virtualTourUrl}
                      onChange={(e) => update({ virtualTourUrl: e.target.value })}
                      placeholder="https://app.cloudpano.com/tours/..."
                      className="w-full px-3 py-2 text-sm font-mono border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-[#141416]">360° Tour Heading</span>
                    <input
                      type="text"
                      maxLength={BLUEPRINT_LIMITS.TOUR_LABEL_MAX}
                      value={listing.virtualTourLabel}
                      onChange={(e) => update({ virtualTourLabel: e.target.value })}
                      placeholder="Interactive 360° CloudPano Tour"
                      className="w-full px-3 py-2 text-sm border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
                    />
                  </label>

                  <div className="hidden sm:block" />

                  <label className="block space-y-1.5 sm:col-span-2 pt-2 border-t border-[#E4E4E2]">
                    <span className="text-xs font-medium text-[#141416]">
                      YouTube Walkthrough Video URL
                    </span>
                    <input
                      type="url"
                      maxLength={BLUEPRINT_LIMITS.YOUTUBE_URL_MAX}
                      value={listing.youtubeVideoUrl || ''}
                      onChange={(e) => update({ youtubeVideoUrl: e.target.value })}
                      placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/..."
                      className="w-full px-3 py-2 text-sm font-mono border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-[#141416]">Video Section Heading</span>
                    <input
                      type="text"
                      maxLength={BLUEPRINT_LIMITS.YOUTUBE_LABEL_MAX}
                      value={listing.youtubeVideoLabel || ''}
                      onChange={(e) => update({ youtubeVideoLabel: e.target.value })}
                      placeholder="Video Walkthrough"
                      className="w-full px-3 py-2 text-sm border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
                    />
                  </label>
                </div>
              </div>

              <div className="space-y-4 pt-6 border-t border-[#E4E4E2]">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h3 className="text-base font-semibold text-[#141416]">Marine Financing Calculator</h3>
                    <p className="text-xs text-[#55575E] mt-0.5">
                      Interactive estimator using vanilla JavaScript with static pre-calculated baseline in HTML.
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-2 text-sm font-medium text-[#141416] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={listing.financing.enabled}
                      onChange={(e) =>
                        update({
                          financing: { ...listing.financing, enabled: e.target.checked },
                        })
                      }
                      className="w-4 h-4 accent-[#141416]"
                    />
                    Enable Calculator
                  </label>
                </div>

                {listing.financing.enabled && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <label className="block space-y-1.5">
                        <span className="text-xs font-medium text-[#141416]">Default Down Payment (%)</span>
                        <input
                          type="number"
                          min={0}
                          max={80}
                          step={5}
                          value={listing.financing.downPaymentPercent}
                          onChange={(e) =>
                            update({
                              financing: {
                                ...listing.financing,
                                downPaymentPercent: Number(e.target.value) || 0,
                              },
                            })
                          }
                          className="w-full px-3 py-2 text-sm font-mono border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
                        />
                      </label>

                      <label className="block space-y-1.5">
                        <span className="text-xs font-medium text-[#141416]">Default APR (%)</span>
                        <input
                          type="number"
                          min={0}
                          max={25}
                          step={0.25}
                          value={listing.financing.interestRate}
                          onChange={(e) =>
                            update({
                              financing: {
                                ...listing.financing,
                                interestRate: Number(e.target.value) || 0,
                              },
                            })
                          }
                          className="w-full px-3 py-2 text-sm font-mono border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
                        />
                      </label>

                      <label className="block space-y-1.5">
                        <span className="text-xs font-medium text-[#141416]">Default Term (Years)</span>
                        <select
                          value={listing.financing.termYears}
                          onChange={(e) =>
                            update({
                              financing: {
                                ...listing.financing,
                                termYears: Number(e.target.value) || 15,
                              },
                            })
                          }
                          className="w-full px-3 py-2 text-sm bg-white border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
                        >
                          <option value={5}>5 Years</option>
                          <option value={10}>10 Years</option>
                          <option value={15}>15 Years</option>
                          <option value={20}>20 Years</option>
                        </select>
                      </label>
                    </div>

                    <div className="px-4 py-3 bg-[#F6F6F5] border border-[#E4E4E2] rounded-md flex items-center justify-between">
                      <span className="text-xs text-[#55575E]">Calculated Default Monthly Payment</span>
                      <span className="text-sm font-semibold font-mono text-[#141416] tabular-nums">
                        {formatCurrency(monthlyPreview, listing.currency)}/mo
                      </span>
                    </div>

                    <label className="block space-y-1.5">
                      <span className="text-xs font-medium text-[#141416]">Financing Disclaimer</span>
                      <textarea
                        rows={2}
                        value={listing.financing.disclaimer}
                        onChange={(e) =>
                          update({
                            financing: { ...listing.financing, disclaimer: e.target.value },
                          })
                        }
                        className="w-full px-3 py-2 text-xs border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
                      />
                    </label>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SECTION 6: INQUIRY FORM & SIMILAR BOATS */}
          {activeSection === 'inquiry-related' && (
            <div className="space-y-8">
              <div className="space-y-4">
                <div className="border-b border-[#E4E4E2] pb-4">
                  <h2 className="text-lg font-semibold text-[#141416]">
                    Buyer Inquiry Form &amp; Direct Contact Channels
                  </h2>
                  <p className="text-sm text-[#55575E] mt-1">
                    Powers the desktop sticky contact panel, mobile sticky Call/Text/Inquire bar, and embedded buyer form.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-[#141416]">Broker Name</span>
                    <input
                      type="text"
                      value={listing.inquiryConfig.brokerName}
                      onChange={(e) =>
                        update({
                          inquiryConfig: { ...listing.inquiryConfig, brokerName: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 text-sm border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-[#141416]">Broker Title</span>
                    <input
                      type="text"
                      value={listing.inquiryConfig.brokerTitle}
                      onChange={(e) =>
                        update({
                          inquiryConfig: { ...listing.inquiryConfig, brokerTitle: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 text-sm border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-[#141416]">Phone Number (Call CTA)</span>
                    <input
                      type="tel"
                      value={listing.inquiryConfig.phone}
                      onChange={(e) =>
                        update({
                          inquiryConfig: { ...listing.inquiryConfig, phone: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 text-sm font-mono border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-[#141416]">SMS Number (Text CTA)</span>
                    <input
                      type="tel"
                      value={listing.inquiryConfig.smsPhone}
                      onChange={(e) =>
                        update({
                          inquiryConfig: { ...listing.inquiryConfig, smsPhone: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 text-sm font-mono border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-[#141416]">Broker Inquiry Email</span>
                    <input
                      type="email"
                      value={listing.inquiryConfig.email}
                      onChange={(e) =>
                        update({
                          inquiryConfig: { ...listing.inquiryConfig, email: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 text-sm border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-[#141416]">Form Heading</span>
                    <input
                      type="text"
                      value={listing.inquiryConfig.ctaHeading}
                      onChange={(e) =>
                        update({
                          inquiryConfig: { ...listing.inquiryConfig, ctaHeading: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 text-sm border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
                    />
                  </label>

                  <label className="block space-y-1.5 sm:col-span-2">
                    <span className="text-xs font-medium text-[#141416]">
                      Form POST Endpoint (Optional — Formspree, Basin, or Zapier Webhook)
                    </span>
                    <input
                      type="url"
                      value={listing.inquiryConfig.formEndpoint}
                      onChange={(e) =>
                        update({
                          inquiryConfig: { ...listing.inquiryConfig, formEndpoint: e.target.value },
                        })
                      }
                      placeholder="Leave blank to use direct mailto fallback"
                      className="w-full px-3 py-2 text-sm font-mono border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
                    />
                  </label>

                  <label className="block space-y-1.5 sm:col-span-2">
                    <span className="text-xs font-medium text-[#141416]">Pre-filled Buyer Message</span>
                    <textarea
                      rows={2}
                      value={listing.inquiryConfig.defaultMessage}
                      onChange={(e) =>
                        update({
                          inquiryConfig: {
                            ...listing.inquiryConfig,
                            defaultMessage: e.target.value,
                          },
                        })
                      }
                      className="w-full px-3 py-2 text-sm border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap gap-6 pt-1">
                  <label className="inline-flex items-center gap-2 text-sm text-[#141416] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={listing.inquiryConfig.showScheduleViewing}
                      onChange={(e) =>
                        update({
                          inquiryConfig: {
                            ...listing.inquiryConfig,
                            showScheduleViewing: e.target.checked,
                          },
                        })
                      }
                      className="w-4 h-4 accent-[#141416]"
                    />
                    Include Preferred Viewing Date field
                  </label>
                  <label className="inline-flex items-center gap-2 text-sm text-[#141416] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={listing.inquiryConfig.showTradeInOption}
                      onChange={(e) =>
                        update({
                          inquiryConfig: {
                            ...listing.inquiryConfig,
                            showTradeInOption: e.target.checked,
                          },
                        })
                      }
                      className="w-4 h-4 accent-[#141416]"
                    />
                    Include Trade-In Vessel checkbox
                  </label>
                </div>
              </div>

              {/* Similar Boat Recommendations */}
              <div className="space-y-4 pt-6 border-t border-[#E4E4E2]">
                <div>
                  <h3 className="text-base font-semibold text-[#141416]">
                    Similar Boat Recommendations (Crawlable Links)
                  </h3>
                  <p className="text-xs text-[#55575E] mt-0.5">
                    Selected vessels render as semantic &lt;a href&gt; cards linking directly to their preserved Squarespace URLs.
                  </p>
                </div>

                {otherBoats.length === 0 ? (
                  <p className="text-sm text-[#55575E]">
                    Add more vessels to your inventory to link similar recommendations here.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {otherBoats.map((boat) => {
                      const selected = listing.relatedListingIds.includes(boat.id);
                      return (
                        <button
                          key={boat.id}
                          type="button"
                          onClick={() => toggleRelatedBoat(boat.id)}
                          className={`flex items-center gap-3 p-3 rounded-md border text-left transition-colors cursor-pointer ${
                            selected
                              ? 'border-[#141416] bg-[#F6F6F5]'
                              : 'border-[#E4E4E2] bg-white hover:border-[#A1A1AA]'
                          }`}
                        >
                          <div className="w-16 h-12 rounded bg-[#ECECEB] overflow-hidden shrink-0">
                            {boat.photos[0]?.url && (
                              <img
                                src={boat.photos[0].url}
                                alt={boat.title}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-[#141416] truncate">{boat.title}</p>
                            <p className="text-xs text-[#55575E] tabular-nums">
                              {formatCurrency(boat.price, boat.currency)}
                            </p>
                          </div>
                          <span className="text-xs font-medium text-[#141416] shrink-0">
                            {selected ? 'Selected' : 'Add'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SECTION 7: URL PRESERVATION & SEO SETTINGS */}
          {activeSection === 'seo' && (
            <div className="space-y-6">
              <div className="border-b border-[#E4E4E2] pb-4">
                <h2 className="text-lg font-semibold text-[#141416]">
                  URL Preservation &amp; Squarespace Page SEO Settings
                </h2>
                <p className="text-sm text-[#55575E] mt-1">
                  Preserve existing live Squarespace URLs to protect search rankings, and customize the title and meta description pasted into Squarespace Page Settings.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-3 items-end">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#141416] flex items-center gap-1.5">
                    <Link2 className="w-3.5 h-3.5" />
                    Existing / Canonical Listing URL
                  </span>
                  <input
                    type="url"
                    maxLength={BLUEPRINT_LIMITS.LISTING_URL_MAX}
                    value={listing.listingUrl}
                    onChange={(e) => update({ listingUrl: e.target.value })}
                    placeholder="https://www.bentleydockside.com/2017mcx23"
                    className="w-full px-3 py-2 text-sm font-mono border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => {
                    const slug = slugifyListing(listing.year, listing.make, listing.model);
                    const base = settings.siteBaseUrl.replace(/\/+$/, '') || 'https://www.bentleydockside.com';
                    update({ urlSlug: slug, listingUrl: `${base}/${slug}` });
                  }}
                  className="px-3 py-2 text-xs font-medium text-[#141416] bg-white border border-[#D5D5D2] rounded-md hover:border-[#141416] cursor-pointer whitespace-nowrap"
                >
                  Generate from Vessel
                </button>
              </div>

              <div className="space-y-2 pt-3 border-t border-[#E4E4E2]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#141416]">
                    Squarespace SEO Page Title ({effectiveSeoTitle.length} chars)
                  </span>
                  <label className="inline-flex items-center gap-2 text-xs text-[#55575E] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={listing.seo.customTitleOverride}
                      onChange={(e) =>
                        update({
                          seo: {
                            ...listing.seo,
                            customTitleOverride: e.target.checked,
                            metaTitle: listing.seo.metaTitle || autoSeoTitle,
                          },
                        })
                      }
                      className="accent-[#141416]"
                    />
                    Use custom title
                  </label>
                </div>
                <input
                  type="text"
                  maxLength={120}
                  disabled={!listing.seo.customTitleOverride}
                  value={effectiveSeoTitle}
                  onChange={(e) =>
                    update({ seo: { ...listing.seo, metaTitle: e.target.value } })
                  }
                  className="w-full px-3 py-2 text-sm border border-[#D5D5D2] rounded-md disabled:bg-[#F6F6F5] disabled:text-[#55575E] focus:outline-none focus:border-[#141416]"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#141416]">
                    Squarespace Meta Description ({effectiveSeoDesc.length} chars)
                  </span>
                  <label className="inline-flex items-center gap-2 text-xs text-[#55575E] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={listing.seo.customDescriptionOverride}
                      onChange={(e) =>
                        update({
                          seo: {
                            ...listing.seo,
                            customDescriptionOverride: e.target.checked,
                            metaDescription: listing.seo.metaDescription || autoSeoDescription,
                          },
                        })
                      }
                      className="accent-[#141416]"
                    />
                    Use custom description
                  </label>
                </div>
                <textarea
                  rows={3}
                  maxLength={260}
                  disabled={!listing.seo.customDescriptionOverride}
                  value={effectiveSeoDesc}
                  onChange={(e) =>
                    update({ seo: { ...listing.seo, metaDescription: e.target.value } })
                  }
                  className="w-full px-3 py-2 text-sm border border-[#D5D5D2] rounded-md disabled:bg-[#F6F6F5] disabled:text-[#55575E] focus:outline-none focus:border-[#141416]"
                />
              </div>
            </div>
          )}
        </div>

        {/* Right AI Listing Assistant Panel */}
        {showAiAssistant && (
          <div className="lg:col-start-2 xl:col-start-3 xl:sticky xl:top-20">
            <ListingAiAssistant
              listing={listing}
              settings={settings}
              onApplyListing={onChange}
              onClose={() => setShowAiAssistant(false)}
              onJumpToSection={(section) => setActiveSection(section)}
            />
          </div>
        )}
      </div>
    </div>
  );
}
