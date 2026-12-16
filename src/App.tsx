import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  Check,
  ChevronRight,
  Cloud,
  Code2,
  Eye,
  LayoutGrid,
  LayoutList,
  LogIn,
  LogOut,
  Menu,
  Monitor,
  PenLine,
  RefreshCw,
  Settings,
  Smartphone,
  X,
} from 'lucide-react';
import {
  BoatListing,
  BrokerageSettings,
  DEFAULT_GRID_CONFIG,
  GridConfig,
  PublicCatalogItem,
  PublicPageItem,
  PublicSiteConfig,
  TrailerFilterValue,
  WorkspaceView,
  normalizeListing,
  sanitizeBrokerageSettingsPayload,
  sanitizeDocumentId,
  sanitizeGridConfig,
  sanitizeListingPayload,
  slugifyListing,
  sortListingsByGridOrder,
  toPublicCatalogItem,
  toPublicPageItem,
  toPublicSiteConfig,
} from './types/listing';
import {
  DEFAULT_BROKERAGE_SETTINGS,
  INITIAL_SAMPLE_LISTINGS,
  createNewListing,
} from './data/sampleListings';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from './lib/firebase';
import { generateSquarespaceBundle } from './lib/squarespaceGenerator';
import { generateSquarespaceGridBundle } from './lib/squarespaceGridGenerator';
import { InventoryDashboard } from './components/InventoryDashboard';
import { ListingsGridStudio } from './components/ListingsGridStudio';
import { PublicGridEmbedView } from './components/PublicGridEmbedView';
import { ListingEditor } from './components/ListingEditor';
import { ListingLivePreview } from './components/ListingLivePreview';
import { SeoAndExportView } from './components/SeoAndExportView';
import { BrokerageSettingsModal } from './components/BrokerageSettingsModal';
import { ErrorBoundary } from './components/ErrorBoundary';

const LOCAL_LISTINGS_KEY = 'bentley_dockside_listings_v2';
const LOCAL_SETTINGS_KEY = 'bentley_dockside_settings_v2';

function loadLocalListings(): BoatListing[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_LISTINGS_KEY);
    if (!raw) return INITIAL_SAMPLE_LISTINGS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return INITIAL_SAMPLE_LISTINGS;
    return sortListingsByGridOrder(
      parsed.map((item: Partial<BoatListing> & { id: string }, idx: number) =>
        normalizeListing(item, idx)
      )
    );
  } catch {
    return INITIAL_SAMPLE_LISTINGS;
  }
}

function loadLocalSettings(): BrokerageSettings {
  try {
    const raw = window.localStorage.getItem(LOCAL_SETTINGS_KEY);
    if (!raw) return DEFAULT_BROKERAGE_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<BrokerageSettings>;
    return {
      ...DEFAULT_BROKERAGE_SETTINGS,
      ...parsed,
      gridConfig: sanitizeGridConfig(parsed.gridConfig),
    };
  } catch {
    return DEFAULT_BROKERAGE_SETTINGS;
  }
}

function publicCatalogItemToListing(item: PublicCatalogItem): BoatListing {
  return normalizeListing(
    {
      id: item.id,
      ownerId: item.ownerId,
      status: item.status,
      title: item.title,
      year: item.year,
      make: item.make,
      model: item.model,
      boatClass: item.boatClass,
      condition: item.condition,
      price: item.price,
      currency: item.currency,
      priceDisplayNote: item.priceDisplayNote,
      location: item.location,
      stockNumber: '',
      hullId: '',
      listingUrl: item.listingUrl,
      urlSlug: item.id,
      summary: '',
      description: '',
      ownershipHistory: '',
      virtualTourUrl: item.hasVirtualTour ? 'https://app.cloudpano.com' : '',
      virtualTourLabel: '360° Tour',
      youtubeVideoUrl: item.hasYoutubeVideo ? 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' : '',
      youtubeVideoLabel: 'Video Walkthrough',
      showInGrid: item.showInGrid,
      gridOrder: item.gridOrder,
      featuredInGrid: item.featuredInGrid,
      trailerIncluded: item.trailerIncluded,
      gridBadge: item.gridBadge,
      photos: item.primaryPhotoUrl
        ? [
            {
              id: `${item.id}-cover`,
              url: item.primaryPhotoUrl,
              alt: item.primaryPhotoAlt || item.title,
              caption: item.title,
              width: 1600,
              height: 900,
            },
          ]
        : [],
      highlights: [],
      keySpecs: {
        lengthFt: item.lengthFt,
        beamFt: '',
        draftFt: '',
        engineSummary: item.engineSummary,
        engineHours: item.engineHours,
        fuelType: '',
        cabins: '',
        heads: '',
        hullMaterial: '',
        cruisingSpeedKnots: '',
        maxSpeedKnots: '',
      },
      specGroups: [],
      financing: {
        enabled: false,
        downPaymentPercent: 20,
        interestRate: 7.49,
        termYears: 15,
        disclaimer: '',
      },
      inquiryConfig: {
        brokerName: '',
        brokerTitle: '',
        phone: '',
        smsPhone: '',
        email: '',
        formEndpoint: '',
        ctaHeading: '',
        defaultMessage: '',
        showScheduleViewing: false,
        showTradeInOption: false,
      },
      seo: {
        metaTitle: item.title,
        metaDescription: '',
        customTitleOverride: false,
        customDescriptionOverride: false,
        ogImageUrl: item.primaryPhotoUrl,
      },
      relatedListingIds: [],
    },
    item.gridOrder
  );
}

function publicPageItemToListing(item: PublicPageItem): BoatListing {
  return normalizeListing(
    {
      id: item.id,
      ownerId: item.ownerId,
      status: item.status,
      title: item.title,
      year: item.year,
      make: item.make,
      model: item.model,
      boatClass: item.boatClass,
      condition: item.condition,
      price: item.price,
      currency: item.currency,
      priceDisplayNote: item.priceDisplayNote,
      location: item.location,
      stockNumber: item.stockNumber,
      hullId: item.hullId,
      listingUrl: item.listingUrl,
      urlSlug: item.urlSlug,
      summary: item.summary,
      description: item.description,
      ownershipHistory: item.ownershipHistory,
      virtualTourUrl: item.virtualTourUrl,
      virtualTourLabel: item.virtualTourLabel,
      youtubeVideoUrl: item.youtubeVideoUrl,
      youtubeVideoLabel: item.youtubeVideoLabel,
      showInGrid: item.showInGrid,
      gridOrder: item.gridOrder,
      featuredInGrid: item.featuredInGrid,
      trailerIncluded: item.trailerIncluded,
      gridBadge: item.gridBadge,
      photos: item.photos || [],
      highlights: item.highlights || [],
      keySpecs: item.keySpecs,
      specGroups: item.specGroups || [],
      financing: item.financing,
      inquiryConfig: {
        brokerName: DEFAULT_BROKERAGE_SETTINGS.defaultBrokerName,
        brokerTitle: DEFAULT_BROKERAGE_SETTINGS.defaultBrokerTitle,
        phone: DEFAULT_BROKERAGE_SETTINGS.defaultPhone,
        smsPhone: DEFAULT_BROKERAGE_SETTINGS.defaultSmsPhone,
        email: DEFAULT_BROKERAGE_SETTINGS.defaultEmail,
        formEndpoint: DEFAULT_BROKERAGE_SETTINGS.defaultFormEndpoint,
        ctaHeading: item.publicInquiryMeta?.ctaHeading || 'Inquire About This Vessel',
        defaultMessage:
          item.publicInquiryMeta?.defaultMessage ||
          `I would like more information about the ${item.title}.`,
        showScheduleViewing: Boolean(item.publicInquiryMeta?.showScheduleViewing ?? true),
        showTradeInOption: Boolean(item.publicInquiryMeta?.showTradeInOption ?? true),
      },
      seo: {
        metaTitle: item.title,
        metaDescription: item.summary,
        customTitleOverride: false,
        customDescriptionOverride: false,
        ogImageUrl: item.photos?.[0]?.url || '',
      },
      relatedListingIds: item.relatedListingIds || [],
    },
    item.gridOrder
  );
}

function StandaloneBoatEmbedShell({ boatKey }: { boatKey: string }) {
  const localAll = useMemo(() => loadLocalListings(), []);
  const fallbackBoat = useMemo(
    () =>
      localAll.find((b) => b.id === boatKey || b.urlSlug === boatKey) ||
      localAll[0] ||
      null,
    [localAll, boatKey]
  );
  const [liveBoat, setLiveBoat] = useState<BoatListing | null>(fallbackBoat);
  const [catalogBoats, setCatalogBoats] = useState<BoatListing[]>(localAll);

  useEffect(() => {
    const safeKey = sanitizeDocumentId(boatKey);
    const unsubDirect = onSnapshot(
      doc(db, 'publicPages', safeKey),
      (snap) => {
        if (snap.exists()) {
          setLiveBoat(publicPageItemToListing(snap.data() as PublicPageItem));
        }
      },
      () => {}
    );

    const slugQuery = query(
      collection(db, 'publicPages'),
      where('isPublished', '==', true),
      where('urlSlug', '==', boatKey),
      limit(1)
    );
    const unsubSlug = onSnapshot(
      slugQuery,
      (snap) => {
        if (!snap.empty) {
          setLiveBoat(publicPageItemToListing(snap.docs[0].data() as PublicPageItem));
        }
      },
      () => {}
    );

    const catalogQuery = query(
      collection(db, 'publicCatalog'),
      where('showInGrid', '==', true),
      limit(50)
    );
    const unsubCatalog = onSnapshot(
      catalogQuery,
      (snap) => {
        if (snap.empty) return;
        setCatalogBoats(
          sortListingsByGridOrder(
            snap.docs.map((d) => publicCatalogItemToListing(d.data() as PublicCatalogItem))
          )
        );
      },
      () => {}
    );

    return () => {
      unsubDirect();
      unsubSlug();
      unsubCatalog();
    };
  }, [boatKey]);

  if (!liveBoat) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center p-8 text-sm text-[#55575E]">
        Vessel listing not found.
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white">
      <ListingLivePreview
        listing={liveBoat}
        allListings={catalogBoats}
        settings={DEFAULT_BROKERAGE_SETTINGS}
        mode="desktop"
        onSelectRelatedBoat={(targetId) => {
          const matched = catalogBoats.find((b) => b.id === targetId);
          const nextKey = matched?.urlSlug || targetId;
          if (typeof window !== 'undefined') {
            window.location.href = `${window.location.origin}/?boat=${encodeURIComponent(nextKey)}`;
          }
        }}
      />
    </div>
  );
}

function StandaloneEmbedShell() {
  const [embedListings, setEmbedListings] = useState<BoatListing[]>(() => loadLocalListings());
  const [liveSiteConfig, setLiveSiteConfig] = useState<PublicSiteConfig | null>(null);
  const params = useMemo(
    () =>
      typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search)
        : new URLSearchParams(),
    []
  );

  const initialCategory = params.get('category') || undefined;
  const trailerParam = params.get('trailer');
  const initialTrailer: TrailerFilterValue | undefined =
    trailerParam === 'included' || trailerParam === 'excluded' ? trailerParam : undefined;
  const linkTargetParam = params.get('linkTarget');
  const initialLinkTarget: '_self' | '_blank' | '_top' | undefined =
    linkTargetParam === 'top'
      ? '_top'
      : linkTargetParam === 'self'
        ? '_self'
        : linkTargetParam === 'blank'
          ? '_blank'
          : undefined;

  useEffect(() => {
    const catalogQuery = query(
      collection(db, 'publicCatalog'),
      where('showInGrid', '==', true),
      limit(50)
    );
    const unsubCatalog = onSnapshot(
      catalogQuery,
      (snap) => {
        if (snap.empty) return;
        const items = snap.docs.map((d) =>
          publicCatalogItemToListing(d.data() as PublicCatalogItem)
        );
        setEmbedListings(sortListingsByGridOrder(items));
      },
      () => {
        // Fallback gracefully to bundled/local inventory if publicCatalog is not yet published
      }
    );

    const unsubConfig = onSnapshot(
      doc(db, 'publicSiteConfig', 'default'),
      (snap) => {
        if (!snap.exists()) return;
        setLiveSiteConfig(snap.data() as PublicSiteConfig);
      },
      () => {
        // Ignore if publicSiteConfig has not been published yet
      }
    );

    return () => {
      unsubCatalog();
      unsubConfig();
    };
  }, []);

  const embedSettings: BrokerageSettings = useMemo(() => {
    const liveGrid = liveSiteConfig
      ? sanitizeGridConfig(liveSiteConfig.gridConfig)
      : {
          ...DEFAULT_GRID_CONFIG,
          gridTitle: '',
          gridSubtitle: '',
        };
    return {
      ...DEFAULT_BROKERAGE_SETTINGS,
      brokerageName: liveSiteConfig?.brokerageName || DEFAULT_BROKERAGE_SETTINGS.brokerageName,
      siteBaseUrl: liveSiteConfig?.siteBaseUrl || DEFAULT_BROKERAGE_SETTINGS.siteBaseUrl,
      gridConfig: liveGrid,
    };
  }, [liveSiteConfig]);

  return (
    <PublicGridEmbedView
      listings={embedListings}
      settings={embedSettings}
      isStandaloneEmbed
      initialCategory={initialCategory}
      initialTrailer={initialTrailer}
      initialLinkTarget={initialLinkTarget}
    />
  );
}

function WorkspaceApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const [listings, setListings] = useState<BoatListing[]>(() => loadLocalListings());
  const [settings, setSettings] = useState<BrokerageSettings>(() => loadLocalSettings());
  const [isLoadingCloud, setIsLoadingCloud] = useState(false);
  const [isSyncingPublic, setIsSyncingPublic] = useState(false);

  const [view, setView] = useState<WorkspaceView>('inventory');
  const [pagePreviewDevice, setPagePreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [selectedId, setSelectedId] = useState<string>(() => loadLocalListings()[0]?.id || '');
  const [draftListing, setDraftListing] = useState<BoatListing | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [copiedTopCode, setCopiedTopCode] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [isLeftNavOpen, setIsLeftNavOpen] = useState(false);

  // Persist to localStorage when in local mode
  useEffect(() => {
    if (user) return;
    try {
      window.localStorage.setItem(LOCAL_LISTINGS_KEY, JSON.stringify(listings));
    } catch {
      // Ignore storage quota errors
    }
  }, [listings, user]);

  useEffect(() => {
    if (user) return;
    try {
      window.localStorage.setItem(LOCAL_SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors
    }
  }, [settings, user]);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const autoSaveTimerRef = useRef<number | null>(null);
  const lastSavedSignatureRef = useRef<string>('');

  // Sync a single vessel's PII-free projections to BOTH /publicCatalog/{id} (Grid) and /publicPages/{id} (Boat Page)
  const syncSinglePublicWebsiteDocs = useCallback(
    async (listing: BoatListing, uid: string, baseUrl: string) => {
      const publicCard = toPublicCatalogItem(listing, uid, baseUrl);
      const cardPath = `publicCatalog/${publicCard.id}`;
      try {
        await setDoc(doc(db, 'publicCatalog', publicCard.id), {
          ...publicCard,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, cardPath);
      }

      const publicPage = toPublicPageItem(listing, uid, baseUrl);
      const pagePath = `publicPages/${publicPage.id}`;
      try {
        await setDoc(doc(db, 'publicPages', publicPage.id), {
          ...publicPage,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, pagePath);
      }
    },
    []
  );

  // Sync PII-free public grid layout & filter config to /publicSiteConfig/default
  const syncPublicSiteConfig = useCallback(
    async (nextSettings: BrokerageSettings, uid: string) => {
      const publicConfig = toPublicSiteConfig(nextSettings, uid);
      const docPath = 'publicSiteConfig/default';
      try {
        await setDoc(doc(db, 'publicSiteConfig', 'default'), {
          ...publicConfig,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, docPath);
      }
    },
    []
  );

  // Load Firestore listings & brokerage settings once authenticated
  const loadCloudData = useCallback(async (uid: string) => {
    setIsLoadingCloud(true);
    const listingsPath = 'listings';
    try {
      const q = query(
        collection(db, listingsPath),
        where('ownerId', '==', uid),
        limit(50)
      );
      const snap = await getDocs(q);
      const loaded: BoatListing[] = sortListingsByGridOrder(
        snap.docs.map((docSnap, idx) => {
          const data = docSnap.data() as BoatListing & { updatedAt?: { toDate?: () => Date } };
          return normalizeListing(
            {
              ...data,
              id: docSnap.id,
              updatedAtIso: data.updatedAt?.toDate
                ? data.updatedAt.toDate().toISOString()
                : data.updatedAtIso,
            },
            idx
          );
        })
      );
      setListings(loaded);
      if (loaded.length > 0) {
        setSelectedId((prev) => (loaded.some((l) => l.id === prev) ? prev : loaded[0].id));
      } else {
        setSelectedId('');
        setDraftListing(null);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, listingsPath);
    } finally {
      setIsLoadingCloud(false);
    }

    const settingsPath = `brokerageSettings/${uid}`;
    try {
      const settingsSnap = await getDoc(doc(db, 'brokerageSettings', uid));
      if (settingsSnap.exists()) {
        const data = settingsSnap.data() as Partial<BrokerageSettings>;
        setSettings({
          ...DEFAULT_BROKERAGE_SETTINGS,
          ...data,
          ownerId: uid,
          gridConfig: sanitizeGridConfig(data.gridConfig),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, settingsPath);
    }
  }, []);

  useEffect(() => {
    if (!authReady) return;
    if (user) {
      void loadCloudData(user.uid);
    } else {
      const local = loadLocalListings();
      setListings(local);
      setSettings(loadLocalSettings());
      setSelectedId((prev) => (local.some((l) => l.id === prev) ? prev : local[0]?.id || ''));
    }
  }, [authReady, user, loadCloudData]);

  // Resolve the active listing (preferring unsaved draft when editing)
  const storedSelectedListing = useMemo(
    () => listings.find((l) => l.id === selectedId) || listings[0] || null,
    [listings, selectedId]
  );

  const activeListing = useMemo(() => {
    if (draftListing && storedSelectedListing && draftListing.id === storedSelectedListing.id) {
      return draftListing;
    }
    return storedSelectedListing;
  }, [draftListing, storedSelectedListing]);

  const persistListing = useCallback(
    async (listingToSave: BoatListing, isNew = false) => {
      if (autoSaveTimerRef.current) {
        window.clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = null;
      }
      setIsSaving(true);
      setSaveFeedback(null);

      if (user) {
        const safeId = sanitizeDocumentId(listingToSave.id);
        const docPath = `listings/${safeId}`;
        const sanitized = sanitizeListingPayload(listingToSave, user.uid);
        try {
          const existingDoc = listings.some((l) => l.id === safeId);
          if (isNew || !existingDoc) {
            await setDoc(doc(db, 'listings', safeId), {
              ...sanitized,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(
              doc(db, 'listings', safeId),
              {
                ...sanitized,
                updatedAt: serverTimestamp(),
              },
              { merge: true }
            );
          }

          await syncSinglePublicWebsiteDocs(sanitized, user.uid, settings.siteBaseUrl);

          const updatedLocal: BoatListing = {
            ...sanitized,
            updatedAtIso: new Date().toISOString(),
          };
          lastSavedSignatureRef.current = JSON.stringify(sanitized);
          setListings((prev) => {
            const exists = prev.some((item) => item.id === updatedLocal.id);
            const nextList = exists
              ? prev.map((item) => (item.id === updatedLocal.id ? updatedLocal : item))
              : [updatedLocal, ...prev];
            return sortListingsByGridOrder(nextList);
          });
          setDraftListing((prev) => (prev && prev.id === updatedLocal.id ? updatedLocal : prev));
          setIsDirty(false);
          setSaveFeedback('Live on Website');
          setTimeout(() => setSaveFeedback(null), 2600);
        } catch (error) {
          handleFirestoreError(
            error,
            isNew ? OperationType.CREATE : OperationType.UPDATE,
            docPath
          );
        } finally {
          setIsSaving(false);
        }
      } else {
        const updatedLocal: BoatListing = {
          ...listingToSave,
          updatedAtIso: new Date().toISOString(),
        };
        setListings((prev) => {
          const exists = prev.some((item) => item.id === updatedLocal.id);
          const nextList = exists
            ? prev.map((item) => (item.id === updatedLocal.id ? updatedLocal : item))
            : [updatedLocal, ...prev];
          return sortListingsByGridOrder(nextList);
        });
        setDraftListing((prev) => (prev && prev.id === updatedLocal.id ? updatedLocal : prev));
        setIsDirty(false);
        setSaveFeedback('Saved locally');
        setIsSaving(false);
        setTimeout(() => setSaveFeedback(null), 2000);
      }
    },
    [user, listings, settings.siteBaseUrl, syncSinglePublicWebsiteDocs]
  );

  // Automatic debounced save (>= 1.2s) so Page Editor changes publish automatically to bentleydockside.com
  useEffect(() => {
    if (!user || !isDirty || !draftListing) return;
    const signature = JSON.stringify(sanitizeListingPayload(draftListing, user.uid));
    if (signature === lastSavedSignatureRef.current) return;

    if (autoSaveTimerRef.current) {
      window.clearTimeout(autoSaveTimerRef.current);
    }
    autoSaveTimerRef.current = window.setTimeout(() => {
      autoSaveTimerRef.current = null;
      void persistListing(draftListing, false);
    }, 1200);

    return () => {
      if (autoSaveTimerRef.current) {
        window.clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = null;
      }
    };
  }, [user, isDirty, draftListing, persistListing]);

  // Keep draft synchronized when switching selected vessel (flush unsaved edits first)
  const selectVessel = useCallback(
    (boatId: string, nextView?: WorkspaceView) => {
      if (isDirty && draftListing) {
        void persistListing(draftListing, false);
      }
      setSelectedId(boatId);
      const found = listings.find((l) => l.id === boatId) || null;
      setDraftListing(found);
      lastSavedSignatureRef.current = found && user ? JSON.stringify(sanitizeListingPayload(found, user.uid)) : '';
      setIsDirty(false);
      setSaveFeedback(null);
      if (nextView) setView(nextView);
    },
    [listings, isDirty, draftListing, persistListing, user]
  );

  const navigateView = useCallback(
    (nextView: WorkspaceView) => {
      if (isDirty && draftListing) {
        void persistListing(draftListing, false);
      }
      setView(nextView);
    },
    [isDirty, draftListing, persistListing]
  );

  // Instant inline updates from the Dashboard (visibility, featured, status, trailer)
  const handleQuickUpdateListing = useCallback(
    (listingId: string, patch: Partial<BoatListing>) => {
      const target = listings.find((l) => l.id === listingId);
      if (!target) return;
      const updated: BoatListing = {
        ...target,
        ...patch,
        updatedAtIso: new Date().toISOString(),
      };
      setListings((prev) =>
        sortListingsByGridOrder(prev.map((l) => (l.id === listingId ? updated : l)))
      );
      if (draftListing?.id === listingId) {
        setDraftListing(updated);
      }
      if (user) {
        void persistListing(updated, false);
      }
    },
    [listings, draftListing, user, persistListing]
  );

  // Reorder boats directly in the Dashboard for the /listings grid
  const handleReorderListing = useCallback(
    (listingId: string, direction: 'up' | 'down') => {
      const ordered = sortListingsByGridOrder(listings);
      const index = ordered.findIndex((l) => l.id === listingId);
      if (index === -1) return;
      const swapIndex = direction === 'up' ? index - 1 : index + 1;
      if (swapIndex < 0 || swapIndex >= ordered.length) return;

      const reordered = [...ordered];
      const [moved] = reordered.splice(index, 1);
      reordered.splice(swapIndex, 0, moved);

      const normalizedOrder = reordered.map((item, idx) => ({
        ...item,
        gridOrder: idx + 1,
      }));
      setListings(normalizedOrder);

      if (draftListing) {
        const refreshedDraft = normalizedOrder.find((l) => l.id === draftListing.id);
        if (refreshedDraft) setDraftListing(refreshedDraft);
      }

      if (user) {
        const changedA = normalizedOrder[index];
        const changedB = normalizedOrder[swapIndex];
        void persistListing(changedA, false);
        void persistListing(changedB, false);
      }
    },
    [listings, draftListing, user, persistListing]
  );

  const handleDraftChange = useCallback((next: BoatListing) => {
    setDraftListing(next);
    setIsDirty(true);
    setSaveFeedback(null);
  }, []);

  const handleCreateNew = useCallback(() => {
    const ownerId = user?.uid || 'local-broker';
    const maxOrder = listings.reduce((m, l) => Math.max(m, l.gridOrder || 0), 0);
    const fresh: BoatListing = {
      ...createNewListing(settings, ownerId),
      gridOrder: maxOrder + 1,
    };
    setListings((prev) => sortListingsByGridOrder([fresh, ...prev]));
    setSelectedId(fresh.id);
    setDraftListing(fresh);
    setIsDirty(true);
    setView('editor');
    if (user) {
      void persistListing(fresh, true);
    }
  }, [user, settings, listings, persistListing]);

  const handleDuplicate = useCallback(
    (source: BoatListing) => {
      const ownerId = user?.uid || 'local-broker';
      const newId = sanitizeDocumentId(`${source.id}-copy-${Date.now().toString().slice(-4)}`);
      const newSlug = slugifyListing(source.year, source.make, `${source.model}-copy`);
      const base = settings.siteBaseUrl.replace(/\/+$/, '') || 'https://www.bentleydockside.com';
      const maxOrder = listings.reduce((m, l) => Math.max(m, l.gridOrder || 0), 0);
      const copy: BoatListing = {
        ...source,
        id: newId,
        ownerId,
        status: 'draft',
        title: `${source.title} (Copy)`,
        stockNumber: `${source.stockNumber}-COPY`,
        urlSlug: newSlug,
        listingUrl: `${base}/${newSlug}`,
        gridOrder: maxOrder + 1,
        showInGrid: false,
        featuredInGrid: false,
        updatedAtIso: new Date().toISOString(),
      };
      if (user) {
        void persistListing(copy, true);
      } else {
        setListings((prev) => sortListingsByGridOrder([copy, ...prev]));
      }
      setSelectedId(copy.id);
      setDraftListing(copy);
      setView('editor');
    },
    [user, settings, listings, persistListing]
  );

  const handleDelete = useCallback(
    async (listingId: string) => {
      if (user) {
        const docPath = `listings/${listingId}`;
        try {
          await deleteDoc(doc(db, 'listings', listingId));
          await deleteDoc(doc(db, 'publicCatalog', listingId)).catch(() => {});
          await deleteDoc(doc(db, 'publicPages', listingId)).catch(() => {});
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, docPath);
        }
      }
      setListings((prev) => {
        const remaining = prev.filter((l) => l.id !== listingId);
        if (selectedId === listingId) {
          setSelectedId(remaining[0]?.id || '');
          setDraftListing(remaining[0] || null);
          setIsDirty(false);
        }
        return remaining;
      });
    },
    [user, selectedId]
  );

  // Explicit user-triggered sync of all 19 live Bentley Dockside listings to cloud Firestore + live website projections
  const handleImportSamplesToCloud = useCallback(async () => {
    if (!user) return;
    setIsLoadingCloud(true);
    try {
      const existingById = new Set(listings.map((l) => l.id));
      const imported: BoatListing[] = [...listings];
      for (const vessel of INITIAL_SAMPLE_LISTINGS) {
        const docId = sanitizeDocumentId(vessel.id);
        const sanitized = sanitizeListingPayload({ ...vessel, id: docId }, user.uid);
        if (existingById.has(docId)) {
          await setDoc(
            doc(db, 'listings', docId),
            {
              ...sanitized,
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          );
          const idx = imported.findIndex((item) => item.id === docId);
          if (idx !== -1) {
            imported[idx] = { ...sanitized, updatedAtIso: new Date().toISOString() };
          }
        } else {
          await setDoc(doc(db, 'listings', docId), {
            ...sanitized,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          imported.push({ ...sanitized, updatedAtIso: new Date().toISOString() });
        }
        await syncSinglePublicWebsiteDocs(sanitized, user.uid, settings.siteBaseUrl);
      }
      await syncPublicSiteConfig(settings, user.uid);
      const sorted = sortListingsByGridOrder(imported);
      setListings(sorted);
      if (sorted[0]) {
        setSelectedId(sorted[0].id);
        setDraftListing(sorted[0]);
      }
      setSaveFeedback('All Boats Live on Website');
      setTimeout(() => setSaveFeedback(null), 2600);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'listings');
    } finally {
      setIsLoadingCloud(false);
    }
  }, [user, listings, settings, syncSinglePublicWebsiteDocs, syncPublicSiteConfig]);

  const handleSyncPublicWebsite = useCallback(async () => {
    if (!user) return;
    setIsSyncingPublic(true);
    try {
      for (const vessel of listings) {
        await syncSinglePublicWebsiteDocs(vessel, user.uid, settings.siteBaseUrl);
      }
      await syncPublicSiteConfig(settings, user.uid);
      setSaveFeedback('All Changes Synced Live');
      setTimeout(() => setSaveFeedback(null), 2600);
    } finally {
      setIsSyncingPublic(false);
    }
  }, [user, listings, settings, syncSinglePublicWebsiteDocs, syncPublicSiteConfig]);

  const handleSaveSettings = useCallback(
    async (next: BrokerageSettings) => {
      const normalizedSettings: BrokerageSettings = {
        ...next,
        gridConfig: sanitizeGridConfig(next.gridConfig),
      };
      setSettings(normalizedSettings);
      if (user) {
        const docPath = `brokerageSettings/${user.uid}`;
        const sanitized = sanitizeBrokerageSettingsPayload(normalizedSettings, user.uid);
        try {
          await setDoc(
            doc(db, 'brokerageSettings', user.uid),
            {
              ...sanitized,
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          );
          await syncPublicSiteConfig(normalizedSettings, user.uid);
          setSaveFeedback('Website Settings Synced');
          setTimeout(() => setSaveFeedback(null), 2400);
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, docPath);
        }
      }
    },
    [user, syncPublicSiteConfig]
  );

  const handleUpdateGridConfig = useCallback(
    (nextGridConfig: GridConfig) => {
      void handleSaveSettings({
        ...settings,
        gridConfig: sanitizeGridConfig(nextGridConfig),
      });
    },
    [settings, handleSaveSettings]
  );

  const effectiveListingsForPreview = useMemo(() => {
    if (!activeListing) return listings;
    return listings.map((l) => (l.id === activeListing.id ? activeListing : l));
  }, [listings, activeListing]);

  const handleTopPrimaryCopy = async () => {
    let textToCopy = '';
    if (view === 'grid') {
      const bundle = generateSquarespaceGridBundle(effectiveListingsForPreview, settings);
      textToCopy = bundle.squarespaceGridCode;
    } else if (activeListing) {
      const bundle = generateSquarespaceBundle(activeListing, effectiveListingsForPreview, settings);
      textToCopy = bundle.squarespaceCodeBlock;
    }
    if (!textToCopy) return;
    try {
      await navigator.clipboard.writeText(textToCopy);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = textToCopy;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedTopCode(true);
    setTimeout(() => setCopiedTopCode(false), 2200);
  };

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Unable to complete Google sign-in.'
      );
    }
  };

  const navHeadings: Array<{
    id: WorkspaceView;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'inventory', label: 'Inventory', icon: LayoutList },
    { id: 'grid', label: 'Listings Grid', icon: LayoutGrid },
    { id: 'editor', label: 'Page Editor', icon: PenLine },
    { id: 'preview', label: 'Page Preview', icon: Eye },
    { id: 'seo-preview', label: 'SEO & Code', icon: Code2 },
  ];

  const activeHeadingLabel =
    navHeadings.find((item) => item.id === view)?.label || 'Inventory';

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F6F5] text-[#141416]">
      {/* Left Edge Hover Trigger Strip & Subtle Handle */}
      <div
        onMouseEnter={() => setIsLeftNavOpen(true)}
        className="fixed inset-y-0 left-0 z-40 w-4 flex items-center"
        aria-hidden={isLeftNavOpen}
      >
        <button
          type="button"
          onClick={() => setIsLeftNavOpen(true)}
          aria-label="Open Dashboard Menu"
          title="Hover or click to open Dashboard Menu"
          className={`flex items-center justify-center w-5 h-14 bg-white border border-l-0 border-[#D5D5D2] rounded-r-md shadow-xs text-[#55575E] hover:text-[#141416] hover:border-[#141416] transition-all duration-200 cursor-pointer ${
            isLeftNavOpen ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Subtle Backdrop for Touch / Click-Out Dismissal */}
      {isLeftNavOpen && (
        <div
          onClick={() => setIsLeftNavOpen(false)}
          className="fixed inset-0 z-40 bg-[#141416]/10 md:bg-transparent transition-opacity"
          aria-hidden="true"
        />
      )}

      {/* Left Hover-Reveal Dashboard Menu Drawer */}
      <aside
        onMouseEnter={() => setIsLeftNavOpen(true)}
        onMouseLeave={() => setIsLeftNavOpen(false)}
        aria-label="Dashboard Menu"
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-[#E4E4E2] shadow-[10px_0_30px_rgba(20,20,22,0.08)] flex flex-col transition-transform duration-200 ease-out ${
          isLeftNavOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 border-b border-[#E4E4E2] flex items-center justify-between gap-2 shrink-0">
          <span className="font-display text-sm font-bold tracking-tight text-[#141416] whitespace-nowrap">
            Dashboard Menu
          </span>
          <button
            type="button"
            onClick={() => setIsLeftNavOpen(false)}
            aria-label="Close Dashboard Menu"
            className="p-1 text-[#55575E] hover:text-[#141416] rounded hover:bg-[#F6F6F5] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1" aria-label="Dashboard Menu">
          {navHeadings.map((item) => {
            const Icon = item.icon;
            const isActive = view === item.id;
            const disabled =
              item.id !== 'inventory' && item.id !== 'grid' && !activeListing;
            return (
              <button
                key={item.id}
                type="button"
                disabled={disabled}
                onClick={() => {
                  navigateView(item.id);
                  setIsLeftNavOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-left text-sm rounded-md transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                  isActive
                    ? 'bg-[#141416] text-white font-medium'
                    : 'text-[#55575E] hover:bg-[#F6F6F5] hover:text-[#141416]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#E4E4E2] text-[11px] text-[#767880] shrink-0">
          Move cursor off Dashboard Menu to hide.
        </div>
      </aside>

      {/* Clean Top Bar */}
      <header className="sticky top-0 z-30 bg-white border-b border-[#E4E4E2]">
        <div className="max-w-[1440px] mx-auto px-6 h-16 flex items-center justify-between gap-6">
          {/* Left: Dashboard Menu Trigger + Wordmark + Active Section */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onMouseEnter={() => setIsLeftNavOpen(true)}
              onClick={() => setIsLeftNavOpen((prev) => !prev)}
              aria-label="Toggle Dashboard Menu"
              title="Dashboard Menu"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 -ml-2 text-xs font-medium text-[#55575E] hover:text-[#141416] hover:bg-[#F6F6F5] rounded-md transition-colors cursor-pointer shrink-0"
            >
              <Menu className="w-4 h-4" />
              <span className="hidden sm:inline">Dashboard Menu</span>
            </button>
            <button
              type="button"
              onClick={() => navigateView('inventory')}
              className="font-display text-base font-bold tracking-tight text-[#141416] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Bentley Dockside
            </button>
            <span className="text-[#D5D5D2]" aria-hidden="true">
              /
            </span>
            <span className="text-sm font-medium text-[#55575E] truncate">
              {activeHeadingLabel}
            </span>
          </div>

          {/* Right: 1 Context-Aware Primary Action */}
          <div className="shrink-0">
            <button
              type="button"
              disabled={view !== 'grid' && !activeListing}
              onClick={() => void handleTopPrimaryCopy()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#141416] rounded-md hover:bg-[#2B2C31] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedTopCode ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  {view === 'grid' ? 'Copied Grid Code' : 'Copied Page Code'}
                </>
              ) : (
                <>
                  <Code2 className="w-3.5 h-3.5" />
                  {view === 'grid' ? 'Copy Grid Code' : 'Copy Squarespace Code'}
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Quiet Workspace Toolbar (Vessel Selector, Defaults, Live Website Sync) */}
      <div className="bg-[#FAFAF9] border-b border-[#E4E4E2]">
        <div className="max-w-[1360px] mx-auto px-6 py-2.5 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-3 min-w-0">
            {listings.length > 0 && activeListing && (
              <label className="inline-flex items-center gap-2 min-w-0">
                <span className="text-[#55575E] whitespace-nowrap">Active Vessel:</span>
                <select
                  value={activeListing.id}
                  onChange={(e) => selectVessel(e.target.value)}
                  className="bg-white border border-[#D5D5D2] rounded px-2.5 py-1 text-xs font-medium text-[#141416] max-w-[260px] sm:max-w-[360px] truncate focus:outline-none focus:border-[#141416]"
                >
                  {listings.map((item) => (
                    <option key={item.id} value={item.id}>
                      #{item.gridOrder} · {item.title}{' '}
                      {item.stockNumber ? `(${item.stockNumber})` : ''}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {isSaving ? (
              <span className="text-xs text-[#55575E] whitespace-nowrap">
                Updating website...
              </span>
            ) : saveFeedback ? (
              <span className="text-xs font-medium text-[#15803D] whitespace-nowrap">
                {saveFeedback}
              </span>
            ) : isDirty ? (
              <button
                type="button"
                onClick={() => activeListing && void persistListing(activeListing)}
                className="text-xs font-semibold text-[#141416] underline underline-offset-2 whitespace-nowrap cursor-pointer"
              >
                {user ? 'Syncing shortly · Save now' : 'Save local changes'}
              </button>
            ) : null}
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <button
              type="button"
              onClick={() => setShowSettingsModal(true)}
              className="inline-flex items-center gap-1.5 text-[#55575E] hover:text-[#141416] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5" />
              Brokerage Defaults
            </button>

            <span className="text-[#D5D5D2]" aria-hidden="true">
              |
            </span>

            {user ? (
              <div className="inline-flex items-center gap-3">
                <button
                  type="button"
                  disabled={isSyncingPublic}
                  onClick={() => void handleSyncPublicWebsite()}
                  title="Push all boats and grid settings immediately to bentleydockside.com"
                  className="inline-flex items-center gap-1.5 font-medium text-[#141416] hover:underline underline-offset-2 whitespace-nowrap cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncingPublic ? 'animate-spin' : ''}`} />
                  {isSyncingPublic ? 'Syncing All...' : 'Auto-Sync Live'}
                </button>
                <span className="hidden sm:inline-flex items-center gap-1.5 text-[#55575E] truncate max-w-[180px]">
                  <Cloud className="w-3.5 h-3.5" />
                  {user.email}
                </span>
                <button
                  type="button"
                  onClick={() => void signOutUser()}
                  className="inline-flex items-center gap-1 text-[#55575E] hover:text-[#141416] cursor-pointer whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => void handleGoogleSignIn()}
                className="inline-flex items-center gap-1.5 font-medium text-[#141416] hover:underline underline-offset-2 whitespace-nowrap cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                Sign In to Auto-Sync Website
              </button>
            )}
          </div>
        </div>
        {authError && (
          <div className="max-w-[1360px] mx-auto px-6 pb-2 text-xs text-[#B91C1C]">
            {authError}
          </div>
        )}
      </div>

      {/* Main Content Viewport */}
      <main className="flex-1">
        {view === 'inventory' && (
          <InventoryDashboard
            listings={effectiveListingsForPreview}
            allListings={effectiveListingsForPreview}
            settings={settings}
            isLoading={isLoadingCloud}
            isCloudSynced={Boolean(user)}
            onSelectEdit={(id) => selectVessel(id, 'editor')}
            onSelectPreview={(id) => selectVessel(id, 'preview')}
            onSelectSeo={(id) => selectVessel(id, 'seo-preview')}
            onOpenGridStudio={() => navigateView('grid')}
            onCreateNew={handleCreateNew}
            onDuplicate={handleDuplicate}
            onDelete={(id) => void handleDelete(id)}
            onQuickUpdateListing={handleQuickUpdateListing}
            onReorderListing={handleReorderListing}
            onImportSamples={user ? () => void handleImportSamplesToCloud() : undefined}
          />
        )}

        {view === 'grid' && (
          <ListingsGridStudio
            listings={effectiveListingsForPreview}
            settings={settings}
            isCloudSynced={Boolean(user)}
            onUpdateGridConfig={handleUpdateGridConfig}
            onSelectEditBoat={(id) => selectVessel(id, 'editor')}
            onSelectPreviewBoat={(id) => selectVessel(id, 'preview')}
            onSyncPublicCatalog={user ? () => void handleSyncPublicWebsite() : undefined}
            isSyncingPublic={isSyncingPublic}
          />
        )}

        {view === 'editor' && activeListing && (
          <ListingEditor
            listing={activeListing}
            allListings={effectiveListingsForPreview}
            settings={settings}
            isDirty={isDirty}
            isSaving={isSaving}
            saveFeedback={saveFeedback}
            onChange={handleDraftChange}
            onSave={() => void persistListing(activeListing)}
          />
        )}

        {view === 'preview' && activeListing && (
          <div>
            <div className="max-w-[1360px] mx-auto px-6 pt-6 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-[#55575E]">
                Interactive preview for <strong className="text-[#141416]">{activeListing.title}</strong>
              </p>
              <div className="inline-flex items-center gap-1 p-1 bg-[#ECECEB] rounded-md">
                <button
                  type="button"
                  onClick={() => setPagePreviewDevice('desktop')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                    pagePreviewDevice === 'desktop'
                      ? 'bg-white text-[#141416] shadow-xs'
                      : 'text-[#55575E] hover:text-[#141416]'
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5" />
                  Desktop
                </button>
                <button
                  type="button"
                  onClick={() => setPagePreviewDevice('mobile')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                    pagePreviewDevice === 'mobile'
                      ? 'bg-white text-[#141416] shadow-xs'
                      : 'text-[#55575E] hover:text-[#141416]'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  Mobile (390px)
                </button>
              </div>
            </div>
            <ListingLivePreview
              listing={activeListing}
              allListings={effectiveListingsForPreview}
              settings={settings}
              mode={pagePreviewDevice}
              onSelectRelatedBoat={(boatId) => selectVessel(boatId, 'preview')}
            />
          </div>
        )}

        {view === 'seo-preview' && activeListing && (
          <SeoAndExportView
            listing={activeListing}
            allListings={effectiveListingsForPreview}
            settings={settings}
          />
        )}

      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-[#E4E4E2] bg-white py-4 px-6 mt-auto">
        <div className="max-w-[1360px] mx-auto flex flex-wrap items-center justify-between gap-2 text-xs text-[#767880]">
          <span>{settings.brokerageName} · Unified Inventory Grid &amp; Listing Page Platform</span>
          <span>Semantic HTML · Scoped CSS/JS · Product, Offer &amp; ItemList JSON-LD</span>
        </div>
      </footer>

      {showSettingsModal && (
        <BrokerageSettingsModal
          settings={settings}
          onSave={(next) => void handleSaveSettings(next)}
          onClose={() => setShowSettingsModal(false)}
        />
      )}
    </div>
  );
}

export default function App() {
  const searchParams =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search)
      : new URLSearchParams();
  const isEmbedMode = searchParams.get('embed') === 'true';
  const boatEmbedParam = (searchParams.get('boat') || '').trim();

  return (
    <ErrorBoundary>
      {boatEmbedParam ? (
        <StandaloneBoatEmbedShell boatKey={boatEmbedParam} />
      ) : isEmbedMode ? (
        <StandaloneEmbedShell />
      ) : (
        <WorkspaceApp />
      )}
    </ErrorBoundary>
  );
}
