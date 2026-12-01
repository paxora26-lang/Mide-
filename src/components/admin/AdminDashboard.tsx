import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useCMS } from '../../context/CMSContext';
import {
  PortfolioItem,
  ServiceItem,
  PackageItem,
  TestimonialItem,
  FaqItem,
  SiteSettings,
  NavigationItem,
  PortfolioCategoryRecord,
  ProcessStepItem,
  PageSectionRecord,
} from '../../types/database';
import { AdminSidebar, AdminTab } from './AdminSidebar';
import { AdminHeader } from './AdminHeader';
import { CharacterAnimationsPanel } from './CharacterAnimationsPanel';
import { EmptyState } from '../ui/EmptyState';
import {
  paginateItems,
  parseBulkImageUrls,
  mergeGalleryImages,
  MAX_PROJECT_GALLERY_IMAGES,
  resolveBrandVisuals,
  resolveDisplayCreatorName,
} from '../../utils/logic';
import {
  Plus,
  Trash2,
  Edit3,
  Eye,
  EyeOff,
  Check,
  X,
  ArrowUp,
  ArrowDown,
  Upload,
  ExternalLink,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  MoreVertical,
  Image as ImageIcon,
  Layers,
  FolderKanban,
  Package,
  AlertTriangle,
  LayoutGrid,
  List as ListIcon,
  CheckCircle2,
  Clock,
  RefreshCw,
  Database,
} from 'lucide-react';

export interface AdminDashboardProps {
  onViewPublicSite: () => void;
  adminEmail?: string;
}

type WebsitePageKey = 'page-home' | 'page-about' | 'page-portfolio' | 'page-services' | 'page-packages' | 'page-contact';
type SettingsSubTab = 'brand' | 'header_footer' | 'whatsapp' | 'seo' | 'theme' | 'characters';
type CustomersSubTab = 'enquiries' | 'bookings' | 'crm' | 'subscribers';

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const SECTION_TYPE_META: Record<
  string,
  { title: string; subtitle: string }
> = {
  header: {
    title: 'Header & Navigation Bar',
    subtitle: 'Top brand wordmark, navigation menu links, availability pill, and CTA buttons',
  },
  footer: {
    title: 'Website Footer',
    subtitle: 'Footer tagline, navigation & service columns, copyright text, and watermark',
  },
  hero: {
    title: 'Hero & Picture Cards',
    subtitle: 'Main headline, supporting description, hero photograph, floating picture cards & buttons',
  },
  marquee: {
    title: 'Editorial Marquee',
    subtitle: 'Scrolling ticker strip displaying studio disciplines and highlights',
  },
  about: {
    title: 'About & Studio Picture Cards',
    subtitle: 'Photographer biography, studio photograph, picture overlay cards, and milestones',
  },
  services: {
    title: 'Services',
    subtitle: 'Photography disciplines, deliverables, and service descriptions',
  },
  cases: {
    title: 'Featured Portfolio',
    subtitle: 'Curated showcase of featured photography projects and picture badges',
  },
  portfolio: {
    title: 'Featured Portfolio',
    subtitle: 'Curated showcase of featured photography projects and picture badges',
  },
  process: {
    title: 'Process',
    subtitle: 'Step-by-step creative workflow from briefing to final delivery',
  },
  workflow: {
    title: 'Process',
    subtitle: 'Step-by-step creative workflow from briefing to final delivery',
  },
  testimonials: {
    title: 'Testimonials',
    subtitle: 'Client reviews, ratings, and studio endorsements',
  },
  packages: {
    title: 'Packages',
    subtitle: 'Session tiers, pricing, timeframes, and included deliverables',
  },
  faq: {
    title: 'FAQ',
    subtitle: 'Frequently asked questions about booking, licensing, and turnaround',
  },
  cta_banner: {
    title: 'Contact CTA Banner',
    subtitle: 'High-contrast call-to-action banner before the contact section',
  },
  contact: {
    title: 'Contact CTA & Form',
    subtitle: 'Direct studio contact details, location, WhatsApp, and inquiry form',
  },
};

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  onViewPublicSite,
  adminEmail = 'admin@studio.com',
}) => {
  const {
    content,
    persistence,
    loading,
    hydrated,
    getLastError,
    checkSupabaseHealth,
    logout,
    refreshContent,
    updateSettings,
    updateTheme,
    upsertNavigationItem,
    upsertPageSection,
    reorderPageSections,
    updateProcessSteps,
    createPortfolioItem,
    updatePortfolioItem,
    deletePortfolioItem,
    createCategory,
    updateCategory,
    reorderCategories,
    deleteCategory,
    createService,
    updateService,
    deleteService,
    createPackage,
    updatePackage,
    deletePackage,
    createTestimonial,
    updateTestimonial,
    deleteTestimonial,
    createFaq,
    updateFaq,
    deleteFaq,
    registerMediaAsset,
    deleteMediaAsset,
    updateEnquiryStatus,
    deleteBooking,
    updateCRMLeadStatus,
    deleteCRMLead,
    revalidateCache,
  } = useCMS();

  // 8 Simplified Top-Level Navigation Tabs (Phase 2)
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Toast Notification
  const [toast, setToast] = useState<{
    message: string;
    type: 'success' | 'error' | 'info';
  } | null>(null);
  const [saveState, setSaveState] = useState<'saved' | 'dirty' | 'saving' | 'draft'>('saved');
  const [activeUploads, setActiveUploads] = useState(0);
  const [confirmDiscardModal, setConfirmDiscardModal] = useState<{
    title: string;
    message: string;
    onConfirm: () => void;
  } | null>(null);

  const notify = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3600);
  };

  // Overview state
  const [overviewTimeRange, setOverviewTimeRange] = useState<'1W' | '1M' | '1Y' | 'ALL'>('1W');
  const [overviewPage, setOverviewPage] = useState(1);
  const [testingSupabase, setTestingSupabase] = useState(false);
  const [supabaseHealthNote, setSupabaseHealthNote] = useState<string | null>(null);

  // Phase 3 & 4: Pages & Two-Panel Section Editor state
  const [selectedWebsitePage, setSelectedWebsitePage] = useState<WebsitePageKey>('page-home');
  const [pagesSectionPage, setPagesSectionPage] = useState(1);
  const [editingSection, setEditingSection] = useState<PageSectionRecord | null>(null);
  const [sectionDraftSettings, setSectionDraftSettings] = useState<SiteSettings | null>(null);
  const sectionBaseSettingsRef = useRef<SiteSettings | null>(null);
  const [sectionDraftEnabled, setSectionDraftEnabled] = useState<boolean>(true);
  const [sectionDraftProcess, setSectionDraftProcess] = useState<ProcessStepItem[]>([]);
  const [sectionAdvancedOpen, setSectionAdvancedOpen] = useState(false);

  // Inline item modals inside section editor
  const [editingService, setEditingService] = useState<Partial<ServiceItem> | null>(null);
  const [editingTestimonial, setEditingTestimonial] = useState<Partial<TestimonialItem> | null>(null);
  const [editingFAQ, setEditingFAQ] = useState<Partial<FaqItem> | null>(null);

  // Phase 5: Categories state
  const [categoriesPage, setCategoriesPage] = useState(1);
  const [editingCategoryModal, setEditingCategoryModal] = useState<{
    mode: 'create' | 'edit';
    id?: string;
    name: string;
    slug: string;
    description: string;
    cover_image: string;
    visibility: boolean;
  } | null>(null);
  const [uploadingCategoryCover, setUploadingCategoryCover] = useState(false);
  const [categoryError, setCategoryError] = useState<string | null>(null);
  const [deletingCategory, setDeletingCategory] = useState<PortfolioCategoryRecord | null>(null);
  const [reassignTargetCategory, setReassignTargetCategory] = useState<string>('');
  const [assigningCategoryProjects, setAssigningCategoryProjects] =
    useState<PortfolioCategoryRecord | null>(null);

  // Phase 6: Portfolio state
  const [portfolioViewMode, setPortfolioViewMode] = useState<'cards' | 'table'>('cards');
  const [portfolioCategoryFilter, setPortfolioCategoryFilter] = useState<string>('ALL');
  const [portfolioPage, setPortfolioPage] = useState(1);
  const [editingProject, setEditingProject] = useState<Partial<PortfolioItem> | null>(null);
  const [projectAdvancedOpen, setProjectAdvancedOpen] = useState(false);
  const [projectDirty, setProjectDirty] = useState(false);
  const [previewProject, setPreviewProject] = useState<PortfolioItem | null>(null);
  const [openProjectMenuId, setOpenProjectMenuId] = useState<string | null>(null);
  const [draggedPhotoIdx, setDraggedPhotoIdx] = useState<number | null>(null);
  const [newGalleryUrl, setNewGalleryUrl] = useState('');
  const [bulkUrlsOpen, setBulkUrlsOpen] = useState(false);
  const [bulkUrlsText, setBulkUrlsText] = useState('');
  const [isGalleryDragging, setIsGalleryDragging] = useState(false);
  const [galleryUploadProgress, setGalleryUploadProgress] = useState<{
    completed: number;
    total: number;
  } | null>(null);
  const [quickNewCategoryName, setQuickNewCategoryName] = useState('');
  const [showQuickNewCategory, setShowQuickNewCategory] = useState(false);

  // Packages state
  const [packagesPage, setPackagesPage] = useState(1);
  const [editingPackage, setEditingPackage] = useState<Partial<PackageItem> | null>(null);
  const [packageDirty, setPackageDirty] = useState(false);
  const [packageFeaturesText, setPackageFeaturesText] = useState('');
  const [packageCategoryFilter, setPackageCategoryFilter] = useState<string>('Commercial');

  // Media Library state
  const [mediaPage, setMediaPage] = useState(1);
  const [mediaUrlInput, setMediaUrlInput] = useState('');
  const [mediaNameInput, setMediaNameInput] = useState('');

  // Customers state
  const [customersSubTab, setCustomersSubTab] = useState<CustomersSubTab>('enquiries');
  const [customersPage, setCustomersPage] = useState(1);

  // Settings state
  const [settingsSubTab, setSettingsSubTab] = useState<SettingsSubTab>('brand');
  const [settingsDraft, setSettingsDraft] = useState<SiteSettings | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);
  const settingsBaseRef = useRef<SiteSettings | null>(null);
  const [themeDraft, setThemeDraft] = useState(content?.theme || null);
  const prevSettingsTabActiveRef = useRef<boolean>(false);

  // Local navigation draft + debounced save so typing never fires per-keystroke racing POSTs
  const [navDrafts, setNavDrafts] = useState<Record<string, { label: string; url: string }>>({});
  const navSaveTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const diffSettings = (
    base: SiteSettings | null,
    draft: SiteSettings
  ): Partial<SiteSettings> => {
    if (!base) {
      const { updated_at: _ignored, ...rest } = draft;
      return rest;
    }
    const patch: Record<string, any> = {};
    for (const key of Object.keys(draft) as (keyof SiteSettings)[]) {
      if (key === 'updated_at') continue;
      if (JSON.stringify(draft[key]) !== JSON.stringify(base[key])) {
        patch[key] = draft[key];
      }
    }
    return patch as Partial<SiteSettings>;
  };

  useEffect(() => {
    const isSettingsTab = activeTab === 'settings';
    if (isSettingsTab && !prevSettingsTabActiveRef.current) {
      setSettingsDraft({ ...content.settings });
      settingsBaseRef.current = { ...content.settings };
      setThemeDraft({ ...content.theme });
    } else if (isSettingsTab) {
      setSettingsDraft((prev) => {
        if (!prev) {
          settingsBaseRef.current = { ...content.settings };
          return { ...content.settings };
        }
        // Preserve any keys the admin actively modified in this draft, while keeping
        // all unmodified keys synchronized with latest live content.settings.
        const dirtyPatch = diffSettings(settingsBaseRef.current, prev);
        settingsBaseRef.current = { ...content.settings };
        return { ...content.settings, ...dirtyPatch };
      });
    }
    prevSettingsTabActiveRef.current = isSettingsTab;
  }, [activeTab, content.settings, content.theme]);

  const saveSettingsDraft = async (
    subTabKeys: (keyof SiteSettings)[],
    successMessage: string,
    errorFallback: string
  ) => {
    const currentDraft = settingsDraft || content.settings;
    if (!currentDraft || savingSettings) return;
    setSavingSettings(true);
    try {
      const changed = diffSettings(settingsBaseRef.current, currentDraft);
      const patch: Record<string, any> = { ...changed };
      for (const key of subTabKeys) {
        if (currentDraft[key] !== undefined) {
          patch[key] = currentDraft[key];
        }
      }
      const ok = await updateSettings(patch as Partial<SiteSettings>);
      if (!ok) {
        notify(getLastError() || errorFallback, 'error');
        return;
      }
      settingsBaseRef.current = {
        ...(settingsBaseRef.current || content.settings),
        ...patch,
      } as SiteSettings;
      notify(successMessage);
    } finally {
      setSavingSettings(false);
    }
  };

  useEffect(() => {
    return () => {
      Object.values(navSaveTimersRef.current).forEach((t) => clearTimeout(t));
    };
  }, []);

  const handleNavDraftChange = (
    nav: NavigationItem,
    field: 'label' | 'url',
    value: string
  ) => {
    const current = navDrafts[nav.id] || { label: nav.label, url: nav.url };
    const next = { ...current, [field]: value };
    setNavDrafts((prev) => ({ ...prev, [nav.id]: next }));
    if (navSaveTimersRef.current[nav.id]) {
      clearTimeout(navSaveTimersRef.current[nav.id]);
    }
    navSaveTimersRef.current[nav.id] = setTimeout(async () => {
      delete navSaveTimersRef.current[nav.id];
      if (!next.label.trim() || !next.url.trim()) return;
      const ok = await upsertNavigationItem({ ...nav, label: next.label.trim(), url: next.url.trim() });
      if (!ok) {
        notify(getLastError() || 'Could not save navigation link', 'error');
      }
    }, 500);
  };

  const handleNavDraftFlush = async (nav: NavigationItem) => {
    if (navSaveTimersRef.current[nav.id]) {
      clearTimeout(navSaveTimersRef.current[nav.id]);
      delete navSaveTimersRef.current[nav.id];
    }
    const draft = navDrafts[nav.id];
    if (!draft) return;
    const cleanLabel = draft.label.trim();
    const cleanUrl = draft.url.trim();
    if (!cleanLabel || !cleanUrl) {
      notify('Navigation label and URL are both required', 'error');
      return;
    }
    if (cleanLabel === nav.label && cleanUrl === nav.url) return;
    const ok = await upsertNavigationItem({ ...nav, label: cleanLabel, url: cleanUrl });
    if (!ok) {
      notify(getLastError() || 'Could not save navigation link', 'error');
    }
  };

  // Memoized sorted collections
  const sortedCategories = useMemo(() => {
    if (!content?.categories) return [];
    return [...content.categories].sort((a, b) => a.sort_order - b.sort_order);
  }, [content?.categories]);

  const homePageSections = useMemo(() => {
    const sections = (content?.pageSections || []).filter(
      (s) =>
        s.page_id === 'page-home' &&
        !['marquee', 'header', 'footer', 'process', 'workflow'].includes(s.section_type)
    );
    return [...sections].sort((a, b) => a.position - b.position);
  }, [content?.pageSections]);

  const projectCountByCategory = useMemo(() => {
    const counts: Record<string, number> = {};
    if (!content?.portfolio) return counts;
    for (const proj of content.portfolio) {
      const key = (proj.category || '').trim().toLowerCase();
      counts[key] = (counts[key] || 0) + 1;
    }
    return counts;
  }, [content?.portfolio]);

  const packageCategoriesList = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const cat of sortedCategories) {
      const name = cat.name.trim();
      if (name && !seen.has(name.toLowerCase())) {
        seen.add(name.toLowerCase());
        list.push(name);
      }
    }
    for (const pkg of content?.packages || []) {
      const name = (pkg.category || 'Commercial').trim();
      if (name && !seen.has(name.toLowerCase())) {
        seen.add(name.toLowerCase());
        list.push(name);
      }
    }
    return list.length > 0 ? list : ['Commercial'];
  }, [sortedCategories, content?.packages]);

  const packageCountByCategory = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const pkg of content?.packages || []) {
      const key = (pkg.category || 'Commercial').trim().toLowerCase();
      counts[key] = (counts[key] || 0) + 1;
    }
    return counts;
  }, [content?.packages]);

  if (!hydrated && loading) {
    return (
      <div className="min-h-screen bg-[#DCE9FA] flex items-center justify-center p-6">
        <div className="bg-white rounded-3xl p-8 shadow-xl flex flex-col items-center gap-3 max-w-sm w-full text-center">
          <div className="w-10 h-10 rounded-2xl bg-[#141519] text-[#F5E7C6] flex items-center justify-center animate-spin">
            <RefreshCw className="w-5 h-5" />
          </div>
          <h2 className="text-base font-extrabold text-[#141519]">Loading Photography CMS</h2>
          <p className="text-xs text-zinc-500">Synchronizing pages, portfolio, and studio settings...</p>
        </div>
      </div>
    );
  }

  // Open Section Editor (Phase 3 & 4)
  const openSectionEditor = (section: PageSectionRecord) => {
    setEditingSection(section);
    setSectionDraftSettings({ ...content.settings });
    sectionBaseSettingsRef.current = { ...content.settings };
    setSectionDraftEnabled(section.enabled !== false);
    setSectionDraftProcess(
      [...(content.processSteps || [])].sort((a, b) => a.order_index - b.order_index)
    );
    setSectionAdvancedOpen(false);
    setSaveState('saved');
  };

  const openSectionByType = (sectionType: string) => {
    const found =
      (content.pageSections || []).find(
        (s) => s.page_id === 'page-home' && s.section_type === sectionType
      ) || {
        id: `sec-${sectionType}`,
        page_id: 'page-home',
        section_type: sectionType,
        position: 1,
        enabled: true,
        content_json: {},
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
    openSectionEditor(found);
  };

  const closeSectionEditor = () => {
    if (saveState === 'dirty') {
      setConfirmDiscardModal({
        title: 'Discard Unsaved Section Changes?',
        message: 'You have unsaved changes in this section editor. Would you like to close without saving?',
        onConfirm: () => {
          setEditingSection(null);
          setSectionDraftSettings(null);
          setSaveState('saved');
          setConfirmDiscardModal(null);
        },
      });
      return;
    }
    setEditingSection(null);
    setSectionDraftSettings(null);
    setSaveState('saved');
  };

  const handleSaveSectionEditor = async (publish: boolean) => {
    if (!editingSection || !sectionDraftSettings) return;
    try {
      setSaveState('saving');
      const changedSettings = diffSettings(sectionBaseSettingsRef.current, sectionDraftSettings);
      const tasks: Promise<boolean>[] = [];
      const hasSectionToggleChange =
        editingSection.section_type !== 'header' &&
        editingSection.section_type !== 'footer' &&
        sectionDraftEnabled !== editingSection.enabled;
      const isProcessSection =
        editingSection.section_type === 'process' ||
        editingSection.section_type === 'workflow';

      if (Object.keys(changedSettings).length > 0 || (!hasSectionToggleChange && !isProcessSection)) {
        tasks.push(updateSettings(changedSettings));
      }

      if (hasSectionToggleChange) {
        tasks.push(
          upsertPageSection({
            ...editingSection,
            enabled: sectionDraftEnabled,
          })
        );
      }

      if (isProcessSection) {
        tasks.push(updateProcessSteps(sectionDraftProcess));
      }

      const results = await Promise.all(tasks);
      if (results.some((ok) => !ok)) {
        setSaveState('dirty');
        notify(getLastError() || 'Failed to save section changes to server', 'error');
        return;
      }

      sectionBaseSettingsRef.current = { ...sectionDraftSettings };
      if (publish) {
        setSaveState('saved');
        notify('Section published to live website');
      } else {
        setSaveState('draft');
        notify('Draft saved');
      }
    } catch (err: any) {
      setSaveState('dirty');
      notify(err?.message || getLastError() || 'Failed to save section changes', 'error');
    }
  };

  const handleMoveSection = async (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= homePageSections.length) return;
    const list = [...homePageSections];
    const [moved] = list.splice(index, 1);
    list.splice(targetIndex, 0, moved);
    const ok = await reorderPageSections(
      'page-home',
      list.map((s) => s.id)
    );
    if (!ok) {
      notify(getLastError() || 'Failed to update section order', 'error');
      return;
    }
    notify('Homepage section order updated');
  };

  const handleToggleSectionVisibility = async (section: PageSectionRecord) => {
    const nextEnabled = section.enabled === false ? true : false;
    const ok = await upsertPageSection({
      ...section,
      enabled: nextEnabled,
    });
    if (!ok) {
      notify(getLastError() || 'Failed to update section visibility', 'error');
      return;
    }
    const meta = SECTION_TYPE_META[section.section_type];
    notify(
      `${meta?.title || section.section_type} is now ${nextEnabled ? 'visible' : 'hidden'}`
    );
  };

  // Phase 5: Category Handlers
  const openCreateCategory = () => {
    setCategoryError(null);
    setEditingCategoryModal({
      mode: 'create',
      name: '',
      slug: '',
      description: '',
      cover_image: '',
      visibility: true,
    });
  };

  const openEditCategory = (cat: PortfolioCategoryRecord) => {
    setCategoryError(null);
    setEditingCategoryModal({
      mode: 'edit',
      id: cat.id,
      name: cat.name,
      slug: cat.slug,
      description: cat.description || '',
      cover_image: cat.cover_image || '',
      visibility: cat.visibility,
    });
  };

  const handleCategoryCoverUpload = async (file: File) => {
    if (!editingCategoryModal) return;
    setUploadingCategoryCover(true);
    setCategoryError(null);
    try {
      const uploadedUrl = await uploadSingleImageFile(file);
      setEditingCategoryModal((prev) => (prev ? { ...prev, cover_image: uploadedUrl } : prev));
      notify('Category cover image uploaded');
    } catch (err: any) {
      setCategoryError(err?.message || 'Could not upload category cover image.');
    } finally {
      setUploadingCategoryCover(false);
    }
  };

  const handleTestSupabaseConnection = async () => {
    setTestingSupabase(true);
    setSupabaseHealthNote(null);
    try {
      const res = await checkSupabaseHealth();
      if (res?.connected) {
        const msg = `Connected to Supabase (${res.persistence?.engine || 'cloud'})`;
        setSupabaseHealthNote(msg);
        notify(msg, 'success');
      } else if (!res?.configured) {
        const missing = (res?.persistence?.missingVariables || []).filter(
          (k: string) => k === 'SUPABASE_URL' || k === 'SUPABASE_SERVICE_ROLE_KEY'
        );
        const detected = res?.persistence?.detectedEnvKeys || [];
        const detail =
          res?.persistence?.urlIssue ||
          (missing.length > 0
            ? `Missing in Function runtime: ${missing.join(', ')}.${
                detected.length > 0 ? ` Detected: ${detected.join(', ')}.` : ''
              } Ensure Scope includes "Functions" and redeploy.`
            : 'Supabase keys are missing in Netlify Function runtime.');
        const msg = res?.persistence?.isServerless
          ? detail
          : 'Running in local persistent server mode (set SUPABASE_URL & SUPABASE_SERVICE_ROLE_KEY for cloud sync).';
        setSupabaseHealthNote(msg);
        notify(msg, res?.persistence?.isServerless ? 'error' : 'info');
      } else {
        const msg = res?.error || 'Supabase connection test failed.';
        setSupabaseHealthNote(msg);
        notify(msg, 'error');
      }
    } finally {
      setTestingSupabase(false);
    }
  };

  const handleSaveCategoryModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCategoryModal) return;
    setCategoryError(null);
    const cleanName = editingCategoryModal.name.trim();
    const cleanSlug = slugify(editingCategoryModal.slug || cleanName);
    if (!cleanName) {
      setCategoryError('Category name is required.');
      return;
    }
    if (!cleanSlug) {
      setCategoryError('A valid URL slug is required.');
      return;
    }

    if (editingCategoryModal.mode === 'create') {
      const res = await createCategory({
        name: cleanName,
        slug: cleanSlug,
        description: editingCategoryModal.description.trim(),
        cover_image: editingCategoryModal.cover_image.trim(),
        visibility: editingCategoryModal.visibility,
      });
      if (!res.ok) {
        setCategoryError(res.error || 'Could not create category');
        return;
      }
      notify(`Category "${cleanName}" created`);
    } else if (editingCategoryModal.id) {
      const res = await updateCategory(editingCategoryModal.id, {
        name: cleanName,
        slug: cleanSlug,
        description: editingCategoryModal.description.trim(),
        cover_image: editingCategoryModal.cover_image.trim(),
        visibility: editingCategoryModal.visibility,
      });
      if (!res.ok) {
        setCategoryError(res.error || 'Could not update category');
        return;
      }
      notify(`Category "${cleanName}" updated`);
    }
    setEditingCategoryModal(null);
  };

  const handleMoveCategory = async (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= sortedCategories.length) return;
    const next = [...sortedCategories];
    const [moved] = next.splice(index, 1);
    next.splice(targetIndex, 0, moved);
    const ok = await reorderCategories(next.map((c) => c.id));
    if (!ok) {
      notify(getLastError() || 'Failed to update category order', 'error');
      return;
    }
    notify('Category order updated');
  };

  const initiateDeleteCategory = (cat: PortfolioCategoryRecord) => {
    const fallback = sortedCategories.find((c) => c.id !== cat.id)?.name || '';
    setReassignTargetCategory(fallback);
    setDeletingCategory(cat);
  };

  const handleConfirmDeleteCategory = async () => {
    if (!deletingCategory) return;
    const key = deletingCategory.name.toLowerCase();
    const projCount = projectCountByCategory[key] || 0;
    const pkgCount = packageCountByCategory[key] || 0;
    const totalLinked = projCount + pkgCount;
    if (totalLinked > 0 && !reassignTargetCategory) {
      notify('Please select a category to reassign existing projects or packages', 'error');
      return;
    }
    const res = await deleteCategory(
      deletingCategory.id,
      totalLinked > 0 ? reassignTargetCategory : undefined
    );
    if (!res.ok) {
      notify(res.error || 'Failed to delete category', 'error');
      return;
    }
    notify(`Category "${deletingCategory.name}" deleted`);
    setDeletingCategory(null);
  };

  // Phase 6: Portfolio Project Editor Handlers
  const openNewProjectEditor = () => {
    const defaultCat = sortedCategories[0]?.name || 'Commercial';
    setEditingProject({
      title: '',
      slug: '',
      category: defaultCat,
      summary: '',
      description: '',
      client: '',
      year: new Date().getFullYear(),
      cover_image: content.portfolio[0]?.cover_image || '/assets/studio/case-marete.svg',
      gallery_images: [],
      deliverables: ['Creative Direction', 'High-Res Retouching'],
      featured: false,
      published: true,
      status: 'published',
      order_index: content.portfolio.length + 1,
    });
    setProjectAdvancedOpen(false);
    setProjectDirty(false);
  };

  const openEditProjectEditor = (project: PortfolioItem) => {
    setEditingProject({
      ...project,
      gallery_images: Array.isArray(project.gallery_images) ? [...project.gallery_images] : [],
    });
    setProjectAdvancedOpen(false);
    setProjectDirty(false);
  };

  const handleSaveProject = async (targetStatus: 'draft' | 'published') => {
    if (!editingProject) return;
    const cleanTitle = (editingProject.title || '').trim();
    if (!cleanTitle) {
      notify('Project title is required', 'error');
      return;
    }
    const cleanCategory = (editingProject.category || '').trim() || 'Commercial';
    const cleanSlug = slugify(editingProject.slug || cleanTitle);
    const cleanGallery = (editingProject.gallery_images || []).filter((u) => Boolean(u && u.trim()));
    const resolvedCover =
      (editingProject.cover_image || '').trim() ||
      cleanGallery[0] ||
      '/assets/studio/case-marete.svg';
    const payload: Partial<PortfolioItem> = {
      ...editingProject,
      title: cleanTitle,
      slug: cleanSlug,
      category: cleanCategory,
      cover_image: resolvedCover,
      gallery_images: cleanGallery,
      summary: (editingProject.summary ?? '').trim(),
      description: (editingProject.description ?? '').trim(),
      status: targetStatus,
      published: targetStatus === 'published',
    };

    const ok = editingProject.id
      ? await updatePortfolioItem(editingProject.id, payload)
      : await createPortfolioItem(payload);

    if (!ok) {
      notify(getLastError() || 'Failed to save project', 'error');
      return;
    }
    setProjectDirty(false);
    setEditingProject(null);
    notify(
      targetStatus === 'published'
        ? `Project "${cleanTitle}" published`
        : `Draft saved for "${cleanTitle}"`
    );
  };

  const handleProjectPhotoDrop = (targetIdx: number) => {
    if (draggedPhotoIdx === null || !editingProject?.gallery_images) return;
    if (draggedPhotoIdx === targetIdx) return;
    const list = [...editingProject.gallery_images];
    const [moved] = list.splice(draggedPhotoIdx, 1);
    list.splice(targetIdx, 0, moved);
    setEditingProject({ ...editingProject, gallery_images: list });
    setDraggedPhotoIdx(null);
    setProjectDirty(true);
  };

  const handleMoveProjectPhoto = (idx: number, dir: -1 | 1) => {
    if (!editingProject?.gallery_images) return;
    const target = idx + dir;
    if (target < 0 || target >= editingProject.gallery_images.length) return;
    const list = [...editingProject.gallery_images];
    const [moved] = list.splice(idx, 1);
    list.splice(target, 0, moved);
    setEditingProject({ ...editingProject, gallery_images: list });
    setProjectDirty(true);
  };

  // Client-side image optimization for fast, high-res batch uploads (supports 50+ photos cleanly)
  const readAndOptimizeImageFile = (file: File): Promise<{ dataUrl: string; width: number; height: number; mimeType: string; sizeBytes: number }> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
      reader.onload = () => {
        const rawDataUrl = reader.result as string;
        const isVectorOrAnimated =
          file.type === 'image/svg+xml' ||
          file.type === 'image/gif' ||
          file.type === 'image/x-icon' ||
          file.type === 'image/vnd.microsoft.icon';
        if (isVectorOrAnimated || typeof Image === 'undefined') {
          resolve({
            dataUrl: rawDataUrl,
            width: 1600,
            height: 1200,
            mimeType: file.type || 'image/jpeg',
            sizeBytes: file.size,
          });
          return;
        }
        const img = new Image();
        img.onerror = () => {
          resolve({
            dataUrl: rawDataUrl,
            width: 1600,
            height: 1200,
            mimeType: file.type || 'image/jpeg',
            sizeBytes: file.size,
          });
        };
        img.onload = () => {
          const maxDim = 1800;
          const naturalW = img.naturalWidth || 1600;
          const naturalH = img.naturalHeight || 1200;
          const needsResize = naturalW > maxDim || naturalH > maxDim || file.size > 900_000;
          if (!needsResize) {
            resolve({
              dataUrl: rawDataUrl,
              width: naturalW,
              height: naturalH,
              mimeType: file.type || 'image/jpeg',
              sizeBytes: file.size,
            });
            return;
          }
          const scale = Math.min(1, maxDim / Math.max(naturalW, naturalH));
          const targetW = Math.max(1, Math.round(naturalW * scale));
          const targetH = Math.max(1, Math.round(naturalH * scale));
          try {
            const canvas = document.createElement('canvas');
            canvas.width = targetW;
            canvas.height = targetH;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
              resolve({
                dataUrl: rawDataUrl,
                width: naturalW,
                height: naturalH,
                mimeType: file.type || 'image/jpeg',
                sizeBytes: file.size,
              });
              return;
            }
            ctx.drawImage(img, 0, 0, targetW, targetH);
            let targetMime = file.type === 'image/png' ? 'image/webp' : 'image/jpeg';
            let quality = 0.84;
            let compressed = canvas.toDataURL(targetMime, quality);
            // iOS Safari silently ignores 'image/webp' in canvas.toDataURL and outputs huge uncompressed PNG.
            if (targetMime === 'image/webp' && !compressed.startsWith('data:image/webp')) {
              targetMime = 'image/jpeg';
              compressed = canvas.toDataURL(targetMime, quality);
            }
            while (compressed.length > 1_800_000 && quality > 0.5) {
              quality = Number((quality - 0.12).toFixed(2));
              compressed = canvas.toDataURL(targetMime, quality);
            }
            // If still large (e.g. high-detail 48MP mobile camera photo), downscale cleanly
            if (compressed.length > 1_800_000) {
              const smallerCanvas = document.createElement('canvas');
              const smallerScale = Math.min(0.7, 1280 / Math.max(targetW, targetH));
              smallerCanvas.width = Math.max(1, Math.round(targetW * smallerScale));
              smallerCanvas.height = Math.max(1, Math.round(targetH * smallerScale));
              const sCtx = smallerCanvas.getContext('2d');
              if (sCtx) {
                sCtx.drawImage(canvas, 0, 0, smallerCanvas.width, smallerCanvas.height);
                targetMime = 'image/jpeg';
                compressed = smallerCanvas.toDataURL(targetMime, 0.78);
              }
            }
            resolve({
              dataUrl: compressed,
              width: targetW,
              height: targetH,
              mimeType: targetMime,
              sizeBytes: Math.round((compressed.length * 3) / 4),
            });
          } catch {
            resolve({
              dataUrl: rawDataUrl,
              width: naturalW,
              height: naturalH,
              mimeType: file.type || 'image/jpeg',
              sizeBytes: file.size,
            });
          }
        };
        img.src = rawDataUrl;
      };
      reader.readAsDataURL(file);
    });
  };

  const isSupportedImageFile = (file: File): boolean =>
    Boolean(
      (file.type && file.type.startsWith('image/')) ||
        /\.(jpe?g|png|webp|gif|avif|svg|ico|heic|heif)$/i.test(file.name || '')
    );

  const uploadSingleImageFile = async (file: File): Promise<string> => {
    setActiveUploads((c) => c + 1);
    try {
      const optimized = await readAndOptimizeImageFile(file);
      const asset = await registerMediaAsset({
        storage_path: `uploads/${file.name}`,
        url: optimized.dataUrl,
        alt_text: file.name.replace(/\.[^.]+$/, ''),
        width: optimized.width,
        height: optimized.height,
        file_size_bytes: optimized.sizeBytes,
        mime_type: optimized.mimeType,
        tags: ['uploaded', 'selected-work'],
        folder: 'portfolio',
      });
      if (!asset?.url) {
        throw new Error(getLastError() || `Failed to upload ${file.name} to storage.`);
      }
      return asset.url;
    } finally {
      setActiveUploads((c) => Math.max(0, c - 1));
    }
  };

  // Single image file upload helper
  const handleFileUploadToCallback = (
    file: File,
    onUploaded: (url: string) => void
  ) => {
    uploadSingleImageFile(file)
      .then((resolvedUrl) => onUploaded(resolvedUrl))
      .catch((err: any) => {
        notify(err?.message || `Could not upload ${file.name}`, 'error');
      });
  };

  // Multi-file batch uploader for Selected Work galleries (supports 50-200+ photographs)
  const handleBatchGalleryUpload = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList).filter(isSupportedImageFile);
    if (files.length === 0) {
      notify('Please select image files (JPG, PNG, WebP, AVIF).', 'error');
      return;
    }

    const currentCount = (editingProject?.gallery_images || []).length;
    const availableSlots = Math.max(0, MAX_PROJECT_GALLERY_IMAGES - currentCount);
    if (availableSlots === 0) {
      notify(`Gallery limit of ${MAX_PROJECT_GALLERY_IMAGES} photos reached for this project.`, 'error');
      return;
    }

    const queue = files.slice(0, availableSlots);
    setGalleryUploadProgress({ completed: 0, total: queue.length });

    const uploadedUrls: string[] = new Array(queue.length);
    let completed = 0;
    let failedCount = 0;
    let cursor = 0;
    const concurrency = Math.min(4, queue.length);

    const worker = async () => {
      while (cursor < queue.length) {
        const idx = cursor++;
        try {
          uploadedUrls[idx] = await uploadSingleImageFile(queue[idx]);
        } catch {
          uploadedUrls[idx] = '';
          failedCount += 1;
        } finally {
          completed += 1;
          setGalleryUploadProgress({ completed, total: queue.length });
        }
      }
    };

    await Promise.all(Array.from({ length: concurrency }, () => worker()));
    const validUrls = uploadedUrls.filter(Boolean);

    if (validUrls.length > 0) {
      setEditingProject((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          cover_image: prev.cover_image || validUrls[0],
          gallery_images: mergeGalleryImages(prev.gallery_images, validUrls),
        };
      });
      setProjectDirty(true);
      notify(
        failedCount > 0
          ? `Added ${validUrls.length} photo${validUrls.length === 1 ? '' : 's'} (${failedCount} failed to upload)`
          : `Added ${validUrls.length} photograph${validUrls.length === 1 ? '' : 's'} to Selected Work gallery`,
        failedCount > 0 ? 'info' : 'success'
      );
    } else if (failedCount > 0) {
      notify(getLastError() || `Could not upload ${failedCount} selected photo(s).`, 'error');
    }
    setGalleryUploadProgress(null);
  };

  // Single Consistent Header Config (Phase 2)
  const headerConfig = useMemo(() => {
    switch (activeTab) {
      case 'overview':
        return {
          title: 'Overview',
          description: 'Studio activity, portfolio highlights, and quick actions',
          primaryAction: {
            label: 'Edit Pages',
            icon: <Layers className="w-3.5 h-3.5" />,
            onClick: () => setActiveTab('pages'),
          },
        };
      case 'pages':
        return {
          title: 'Pages',
          description: 'Select a page and edit its sections in their exact website order',
          primaryAction: {
            label: 'View Live Website',
            icon: <ExternalLink className="w-3.5 h-3.5" />,
            onClick: onViewPublicSite,
          },
        };
      case 'portfolio':
        return {
          title: 'Portfolio',
          description: `${content.portfolio.length} photography projects across ${sortedCategories.length} categories`,
          primaryAction: {
            label: 'Add Project',
            icon: <Plus className="w-3.5 h-3.5" />,
            onClick: openNewProjectEditor,
          },
        };
      case 'categories':
        return {
          title: 'Categories',
          description: 'Organize portfolio categories, slugs, ordering, and project assignments',
          primaryAction: {
            label: 'Add Category',
            icon: <Plus className="w-3.5 h-3.5" />,
            onClick: openCreateCategory,
          },
        };
      case 'packages':
        return {
          title: 'Packages & Category Pricing',
          description: 'Select a photography category to manage its dedicated session tiers and pricing',
          primaryAction: {
            label: `Add ${packageCategoryFilter === 'ALL' ? 'Commercial' : packageCategoryFilter} Package`,
            icon: <Plus className="w-3.5 h-3.5" />,
            onClick: () => {
              const targetCategory =
                packageCategoryFilter === 'ALL' ? 'Commercial' : packageCategoryFilter;
              setEditingPackage({
                name: '',
                category: targetCategory,
                subtitle: `${targetCategory} Photography Session`,
                timeframe_label: 'Half Day (4 Hours)',
                price: 3500,
                installments_label: 'Up to 6x interest-free',
                features: ['High-resolution edited gallery', 'Commercial usage license'],
                is_popular: false,
                cta_text: 'Select Package',
                order_index: content.packages.length + 1,
                published: true,
              });
              setPackageFeaturesText('High-resolution edited gallery\nCommercial usage license');
              setPackageDirty(false);
            },
          },
        };
      case 'media':
        return {
          title: 'Media Library',
          description: `${content.mediaAssets.length} photographs and visual assets stored`,
        };
      case 'customers':
        return {
          title: 'Customers',
          description: 'Client inquiries, session bookings, CRM pipeline, and newsletter subscribers',
        };
      case 'settings':
        return {
          title: 'Settings',
          description: 'Brand contact details, WhatsApp Click-to-Chat, navigation, SEO, and theme',
        };
    }
  }, [
    activeTab,
    content.portfolio.length,
    sortedCategories.length,
    content.packages.length,
    content.mediaAssets.length,
    packageCategoryFilter,
  ]);

  // Filtered projects for Portfolio screen
  const filteredPortfolioProjects = useMemo(() => {
    return content.portfolio
      .filter((p) => {
        const matchesCat =
          portfolioCategoryFilter === 'ALL' ||
          p.category.toLowerCase() === portfolioCategoryFilter.toLowerCase();
        const matchesSearch =
          !searchQuery.trim() ||
          p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          p.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (p.description || '').toLowerCase().includes(searchQuery.toLowerCase());
        return matchesCat && matchesSearch;
      })
      .sort((a, b) => a.order_index - b.order_index);
  }, [content.portfolio, portfolioCategoryFilter, searchQuery]);

  const PORTFOLIO_PER_PAGE = 6;
  const portfolioPagination = paginateItems(
    filteredPortfolioProjects,
    portfolioPage,
    PORTFOLIO_PER_PAGE
  );
  const totalPortfolioPages = portfolioPagination.totalPages;
  const paginatedPortfolioProjects = portfolioPagination.items;

  // Overview portfolio pagination (4 fitted rows matching reference table)
  const overviewPagination = paginateItems(content.portfolio, overviewPage, 4);

  // Pages section pagination (4 compact rows per page so Pages fits cleanly without scroll)
  const filteredWebsiteSections = useMemo(() => {
    return homePageSections.filter((sec) => {
      if (selectedWebsitePage === 'page-home') return true;
      if (selectedWebsitePage === 'page-about') {
        return ['about', 'cta_banner'].includes(sec.section_type);
      }
      if (selectedWebsitePage === 'page-portfolio') {
        return ['cases', 'portfolio', 'cta_banner'].includes(sec.section_type);
      }
      if (selectedWebsitePage === 'page-services') {
        return ['services', 'faq', 'cta_banner'].includes(sec.section_type);
      }
      if (selectedWebsitePage === 'page-packages') {
        return ['packages', 'faq', 'cta_banner'].includes(sec.section_type);
      }
      if (selectedWebsitePage === 'page-contact') {
        return ['contact', 'faq'].includes(sec.section_type);
      }
      return true;
    });
  }, [homePageSections, selectedWebsitePage]);
  const pagesPagination = paginateItems(filteredWebsiteSections, pagesSectionPage, 5);

  // Categories pagination (6 compact rows per page)
  const categoriesPagination = paginateItems(sortedCategories, categoriesPage, 6);

  // Packages pagination (3 cards per page so cards never stack vertically)
  const filteredPackagesList = useMemo(() => {
    return content.packages
      .filter(
        (pkg) =>
          packageCategoryFilter === 'ALL' ||
          (pkg.category || 'Commercial').toLowerCase() === packageCategoryFilter.toLowerCase()
      )
      .slice()
      .sort((a, b) => a.order_index - b.order_index);
  }, [content.packages, packageCategoryFilter]);
  const packagesPagination = paginateItems(filteredPackagesList, packagesPage, 3);

  // Media Library pagination (8 compact cards per page)
  const mediaPagination = paginateItems(content.mediaAssets, mediaPage, 8);

  // Customers subtab pagination (5 compact rows per page)
  const enquiriesPagination = paginateItems(content.enquiries, customersPage, 5);
  const bookingsPagination = paginateItems(content.bookings, customersPage, 5);
  const crmPagination = paginateItems(content.crmLeads, customersPage, 5);
  const subscribersPagination = paginateItems(content.subscribers || [], customersPage, 5);

  return (
    <div className="cms-light-theme min-h-dvh lg:h-dvh w-full lg:w-screen lg:overflow-hidden bg-white md:bg-[#DCE9FA] p-0 md:p-3 lg:p-5 flex items-stretch lg:items-center justify-center font-sans text-[#141519]">
      {/* Accessible Toast Notification */}
      {toast && (
        <div
          role={toast.type === 'error' ? 'alert' : 'status'}
          aria-live={toast.type === 'error' ? 'assertive' : 'polite'}
          className="fixed bottom-4 left-4 right-4 sm:left-auto sm:bottom-5 sm:right-5 z-[90] flex items-center gap-2.5 px-4 py-3 rounded-2xl shadow-xl border border-zinc-800 bg-[#141519] text-white text-xs font-bold"
        >
          {toast.type === 'error' ? (
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
          )}
          <span className="truncate">{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="ml-1 w-7 h-7 rounded-full text-zinc-400 hover:text-white hover:bg-white/10 inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Outer Dark Rounded Frame: edge-to-edge on mobile, full-height on tablet, viewport-fitted on desktop */}
      <div className="w-full max-w-[1380px] min-h-dvh md:min-h-[calc(100dvh_-_1.5rem)] lg:min-h-0 lg:h-full lg:max-h-[820px] bg-white md:bg-[#141519] md:rounded-[28px] lg:rounded-[32px] p-0 md:p-2.5 lg:p-3 md:shadow-[0_32px_90px_rgba(15,23,42,0.22)] flex flex-col md:flex-row md:overflow-hidden">
        <AdminSidebar
          currentTab={activeTab}
          onSelectTab={(tab) => {
            setActiveTab(tab);
            setEditingSection(null);
            setEditingProject(null);
            setEditingPackage(null);
          }}
          onLogout={async () => {
            await logout();
            onViewPublicSite();
          }}
          onViewPublicSite={onViewPublicSite}
          customersBadgeCount={
            content.enquiries.filter((e) => e.status === 'new').length +
            content.bookings.filter((b) => b.status === 'pending').length
          }
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />

        {/* White Rounded Main Content Surface */}
        <div className="flex-1 lg:h-full bg-white md:rounded-[22px] lg:rounded-[26px] flex flex-col min-w-0 lg:overflow-hidden md:shadow-sm">
          <AdminHeader
            title={headerConfig.title}
            description={headerConfig.description}
            primaryAction={headerConfig.primaryAction}
            adminName={resolveDisplayCreatorName(content.settings)}
            avatarUrl={content.settings.hero_image_url}
            adminEmail={adminEmail}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onRefresh={() => {
              refreshContent();
              notify('Website data refreshed');
            }}
            onRevalidateCache={async () => {
              const ok = await revalidateCache();
              if (!ok) {
                notify(getLastError() || 'Could not publish changes to live website', 'error');
                return;
              }
              notify('All changes published to live website');
            }}
            onViewPublicSite={onViewPublicSite}
            onOpenMobileMenu={() => setMobileMenuOpen(true)}
          />

          <main className="flex-1 lg:min-h-0 lg:overflow-y-auto px-3.5 sm:px-6 lg:px-8 pb-[max(1.5rem,env(safe-area-inset-bottom))] lg:pb-4 pt-3">
            {/* =========================================================
                1. OVERVIEW SCREEN (Fitted Coinview Reference Layout)
               ========================================================= */}
            {activeTab === 'overview' && (
              <div className="lg:h-full flex flex-col lg:justify-between gap-4">
                {/* Database Persistence & Supabase Sync Status Banner */}
                <div
                  data-testid="cms-persistence-banner"
                  className={`rounded-2xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0 ${
                    persistence?.lastError || (persistence?.isServerless && !persistence?.configured)
                      ? 'bg-rose-50 border-rose-200 text-rose-900'
                      : persistence?.configured
                      ? 'bg-emerald-50/80 border-emerald-200 text-emerald-950'
                      : 'bg-[#F4F6FA] border-zinc-200 text-[#141519]'
                  }`}
                >
                  <div className="flex items-start sm:items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        persistence?.lastError || (persistence?.isServerless && !persistence?.configured)
                          ? 'bg-rose-100 text-rose-700'
                          : persistence?.configured
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-white text-zinc-700 border border-zinc-200'
                      }`}
                    >
                      <Database className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-extrabold">
                          {persistence?.configured
                            ? 'Supabase Cloud Persistence Active'
                            : persistence?.isServerless
                            ? 'Supabase Environment Variables Missing'
                            : 'Local Server Persistence Active'}
                        </span>
                        <span className="text-[11px] font-mono opacity-75">
                          {persistence?.engine === 'dual'
                            ? 'PostgreSQL + Storage Sync'
                            : persistence?.engine === 'postgres-revision-state'
                            ? 'PostgreSQL ACID Sync'
                            : persistence?.engine === 'cms_app_state'
                            ? 'PostgreSQL cms_app_state'
                            : persistence?.engine === 'storage-snapshot'
                            ? 'Storage Snapshot'
                            : 'Local JSON + /uploads'}
                        </span>
                      </div>
                      <p className="text-[11px] opacity-80 mt-0.5 leading-snug">
                        {supabaseHealthNote ||
                          persistence?.lastError ||
                          (persistence?.lastSuccessAt
                            ? `Last verified cloud sync: ${new Date(persistence.lastSuccessAt).toLocaleString()}`
                            : persistence?.isServerless && !persistence?.configured
                            ? persistence?.urlIssue ||
                              `Function runtime missing: ${(
                                persistence?.missingVariables?.filter(
                                  (k) => k === 'SUPABASE_URL' || k === 'SUPABASE_SERVICE_ROLE_KEY'
                                ) || ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY']
                              ).join(', ')}${
                                persistence?.detectedEnvKeys?.length
                                  ? ` (Detected: ${persistence.detectedEnvKeys.join(', ')})`
                                  : ''
                              }. Check "Functions" scope in Netlify and redeploy.`
                            : 'All CMS edits save immediately and sync automatically to the live website.')}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleTestSupabaseConnection}
                    disabled={testingSupabase}
                    className="px-3.5 py-1.5 rounded-full bg-[#141519] text-white text-[11px] font-extrabold hover:bg-zinc-800 disabled:opacity-50 inline-flex items-center gap-1.5 shrink-0 cursor-pointer self-start sm:self-center"
                  >
                    <RefreshCw className={`w-3 h-3 ${testingSupabase ? 'animate-spin' : ''}`} />
                    <span>{testingSupabase ? 'Testing...' : 'Verify Database Sync'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-stretch shrink-0">
                  {/* Left: Portfolio Activity Sparkline Card */}
                  <div className="lg:col-span-5 flex flex-col">
                    <div className="flex items-center justify-between mb-2">
                      <h2 className="text-[15px] font-extrabold text-[#141519]">Portfolio</h2>
                    </div>
                    <div className="flex-1 bg-[#EAF2FF] rounded-[22px] p-4 sm:p-5 flex flex-col justify-between">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xl sm:text-2xl font-extrabold text-[#141519] tracking-tight leading-tight">
                            {content.portfolio.filter((p) => p.published).length} Active Works
                          </div>
                          <p className="text-[11px] font-semibold text-zinc-500 mt-0.5">
                            Published across {sortedCategories.filter((c) => c.visibility).length}{' '}
                            categories
                          </p>
                        </div>
                        <span className="px-2.5 py-1 rounded-full bg-[#141519] text-white text-[11px] font-extrabold shrink-0">
                          {content.bookings.length}{' '}
                          {content.bookings.length === 1 ? 'Booking' : 'Bookings'}
                        </span>
                      </div>

                      {/* Clean SVG Trend Sparkline matching Coinview reference */}
                      <div className="h-20 w-full my-1.5 relative">
                        <svg
                          viewBox="0 0 360 80"
                          className="w-full h-full overflow-visible"
                          preserveAspectRatio="none"
                        >
                          <defs>
                            <linearGradient id="sparkFill" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.28" />
                              <stop offset="100%" stopColor="#3B82F6" stopOpacity="0.0" />
                            </linearGradient>
                          </defs>
                          <path
                            d="M0,58 C40,52 75,38 120,42 C165,45 205,22 255,18 C295,15 330,26 360,12 L360,80 L0,80 Z"
                            fill="url(#sparkFill)"
                          />
                          <path
                            d="M0,58 C40,52 75,38 120,42 C165,45 205,22 255,18 C295,15 330,26 360,12"
                            fill="none"
                            stroke="#3B82F6"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                          />
                          <circle cx="255" cy="18" r="4.5" fill="#3B82F6" />
                        </svg>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-3 text-[11px] font-extrabold text-zinc-400">
                        {(['1W', '1M', '1Y', 'ALL'] as const).map((rng) => (
                          <button
                            key={rng}
                            type="button"
                            onClick={() => setOverviewTimeRange(rng)}
                            className={`inline-flex items-center justify-center px-2 py-1 rounded-lg cursor-pointer transition-colors ${
                              overviewTimeRange === rng
                                ? 'text-[#141519] bg-zinc-100 sm:bg-transparent'
                                : 'text-zinc-400 hover:text-zinc-700'
                            }`}
                          >
                            {rng}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Right: Studio Assets (3 Pastel Cards) */}
                  <div className="lg:col-span-7 flex flex-col">
                    <div className="flex items-center justify-between mb-2">
                      <h2 className="text-[15px] font-extrabold text-[#141519]">Your Assets</h2>
                      <button
                        type="button"
                        onClick={() => setActiveTab('pages')}
                        className="text-xs font-bold text-zinc-500 hover:text-[#141519] cursor-pointer"
                      >
                        Manage Pages
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 lg:gap-3.5 flex-1">
                      <button
                        type="button"
                        onClick={() => setActiveTab('portfolio')}
                        className="bg-[#EFE7FA] hover:bg-[#e7dbf7] transition-colors rounded-[22px] p-4 lg:p-3.5 xl:p-5 flex flex-col justify-between text-left cursor-pointer min-w-0"
                      >
                        <div className="min-w-0">
                          <div className="text-base lg:text-[15px] xl:text-lg font-extrabold text-[#141519] whitespace-nowrap">
                            {content.portfolio.length} Projects
                          </div>
                          <div className="text-[11px] font-semibold text-zinc-600 mt-0.5 truncate">
                            {content.portfolio.filter((p) => p.featured).length} Featured on Home
                          </div>
                        </div>
                        <div className="flex items-center justify-between gap-2 mt-4">
                          <div className="w-8 h-8 xl:w-9 xl:h-9 rounded-xl bg-white flex items-center justify-center text-[#141519] shadow-xs shrink-0">
                            <ImageIcon className="w-4 h-4" />
                          </div>
                          <span className="text-[11px] xl:text-xs font-extrabold text-[#7C3AED] whitespace-nowrap">
                            Open
                          </span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setActiveTab('categories')}
                        className="bg-[#DFF4E6] hover:bg-[#d2eedb] transition-colors rounded-[22px] p-4 lg:p-3.5 xl:p-5 flex flex-col justify-between text-left cursor-pointer min-w-0"
                      >
                        <div className="min-w-0">
                          <div className="text-base lg:text-[15px] xl:text-lg font-extrabold text-[#141519] whitespace-nowrap">
                            {sortedCategories.length} Categories
                          </div>
                          <div className="text-[11px] font-semibold text-zinc-600 mt-0.5 truncate">
                            {sortedCategories.filter((c) => c.visibility).length} Publicly Active
                          </div>
                        </div>
                        <div className="flex items-center justify-between gap-2 mt-4">
                          <div className="w-8 h-8 xl:w-9 xl:h-9 rounded-xl bg-white flex items-center justify-center text-[#141519] shadow-xs shrink-0">
                            <FolderKanban className="w-4 h-4" />
                          </div>
                          <span className="text-[11px] xl:text-xs font-extrabold text-emerald-700 whitespace-nowrap">
                            Manage
                          </span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setActiveTab('packages')}
                        className="bg-[#F9F2DF] hover:bg-[#f4ead0] transition-colors rounded-[22px] p-4 lg:p-3.5 xl:p-5 flex flex-col justify-between text-left cursor-pointer min-w-0"
                      >
                        <div className="min-w-0">
                          <div className="text-base lg:text-[15px] xl:text-lg font-extrabold text-[#141519] whitespace-nowrap">
                            {content.packages.length} Packages
                          </div>
                          <div className="text-[11px] font-semibold text-zinc-600 mt-0.5 truncate">
                            {content.enquiries.length} Client Inquiries
                          </div>
                        </div>
                        <div className="flex items-center justify-between gap-2 mt-4">
                          <div className="w-8 h-8 xl:w-9 xl:h-9 rounded-xl bg-white flex items-center justify-center text-[#141519] shadow-xs shrink-0">
                            <Package className="w-4 h-4" />
                          </div>
                          <span className="text-[11px] xl:text-xs font-extrabold text-amber-700 whitespace-nowrap">
                            Pricing
                          </span>
                        </div>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Bottom Row: Fitted Paginated Published Portfolio Table + Matching-Height Dark Quick-Launch Card */}
                <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch pt-1">
                  <div className="lg:col-span-8 flex flex-col min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                      <h2 className="text-[15px] sm:text-[16px] font-extrabold text-[#141519]">
                        Published Portfolio Works
                      </h2>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setOverviewPage((p) => Math.max(1, p - 1))}
                          disabled={overviewPagination.page <= 1}
                          className="px-2.5 py-1 rounded-full bg-[#F4F6FA] hover:bg-zinc-200/70 text-[11px] font-bold text-zinc-700 disabled:opacity-40 cursor-pointer"
                        >
                          Prev
                        </button>
                        <span className="text-[11px] font-bold text-zinc-500 px-1 whitespace-nowrap">
                          {overviewPagination.page} / {overviewPagination.totalPages}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setOverviewPage((p) =>
                              Math.min(overviewPagination.totalPages, p + 1)
                            )
                          }
                          disabled={overviewPagination.page >= overviewPagination.totalPages}
                          className="px-2.5 py-1 rounded-full bg-[#F4F6FA] hover:bg-zinc-200/70 text-[11px] font-bold text-zinc-700 disabled:opacity-40 cursor-pointer"
                        >
                          Next
                        </button>
                      </div>
                    </div>

                    <div className="flex-1 overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="text-[11px] font-bold text-zinc-400 border-b border-zinc-100">
                            <th className="pb-2.5 font-semibold">Project</th>
                            <th className="pb-2.5 font-semibold hidden sm:table-cell">Category</th>
                            <th className="pb-2.5 font-semibold hidden sm:table-cell">Status</th>
                            <th className="pb-2.5 font-semibold text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-100 text-xs">
                          {overviewPagination.items.map((proj) => (
                            <tr key={proj.id} className="group hover:bg-zinc-50/70">
                              <td className="py-2.5 pr-2 sm:pr-3 max-w-0 sm:max-w-none w-full sm:w-auto">
                                <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                                  <img
                                    src={proj.cover_image}
                                    alt={proj.title}
                                    className="w-10 h-10 rounded-xl object-cover bg-zinc-900 shrink-0"
                                  />
                                  <div className="min-w-0 flex-1">
                                    <div className="font-extrabold text-[#141519] leading-tight truncate sm:max-w-[220px]">
                                      {proj.title}
                                    </div>
                                    <div className="text-[11px] text-zinc-400 leading-tight mt-0.5 truncate sm:max-w-[220px]">
                                      {proj.client || proj.year}
                                    </div>
                                    <div className="flex items-center gap-1.5 mt-1 sm:hidden">
                                      <span className="text-[11px] font-bold text-zinc-500 truncate">
                                        {proj.category}
                                      </span>
                                      <span className="text-zinc-300">·</span>
                                      <span
                                        className={`inline-flex items-center px-1.5 py-0.5 rounded-full text-[11px] font-bold ${
                                          proj.published
                                            ? 'bg-emerald-50 text-emerald-600'
                                            : 'bg-zinc-100 text-zinc-500'
                                        }`}
                                      >
                                        {proj.published ? 'Published' : 'Draft'}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              </td>
                              <td className="py-2.5 pr-3 font-bold text-zinc-600 whitespace-nowrap hidden sm:table-cell">
                                {proj.category}
                              </td>
                              <td className="py-2.5 pr-3 whitespace-nowrap hidden sm:table-cell">
                                <span
                                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                    proj.published
                                      ? 'bg-emerald-50 text-emerald-600'
                                      : 'bg-zinc-100 text-zinc-500'
                                  }`}
                                >
                                  {proj.published ? 'Published' : 'Draft'}
                                </span>
                              </td>
                              <td className="py-2.5 text-right whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveTab('portfolio');
                                    openEditProjectEditor(proj);
                                  }}
                                  className="px-3.5 py-1.5 rounded-full bg-[#F4F6FA] hover:bg-zinc-200 text-[#141519] font-bold text-[11px] cursor-pointer"
                                >
                                  Edit
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Right: Dark Quick-Launch Card stretched to align cleanly with table */}
                  <div className="lg:col-span-4 flex flex-col">
                    <div className="flex-1 bg-[#141519] text-white rounded-[24px] p-5 sm:p-6 relative overflow-hidden flex flex-col justify-between border border-zinc-800/80">
                      <div className="relative z-10 space-y-2.5">
                        <div className="text-[11px] font-mono font-bold uppercase tracking-[0.18em] text-[#C5FF3D]">
                          Visual Page Editor
                        </div>
                        <h3 className="text-lg sm:text-xl font-extrabold leading-snug">
                          Edit your website sections with live preview
                        </h3>
                        <p className="text-xs text-zinc-400 leading-relaxed">
                          Update your Homepage Hero, Portfolio Categories, and WhatsApp Click-to-Chat
                          in seconds without touching code.
                        </p>
                      </div>

                      <div className="relative z-10 pt-4 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab('pages');
                            openSectionByType('hero');
                          }}
                          className="px-4 py-2 rounded-full bg-[#C5FF3D] text-[#141519] text-xs font-extrabold hover:bg-[#d2ff63] transition-colors cursor-pointer"
                        >
                          Edit Hero Section
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* =========================================================
                2. PAGES SCREEN (PHASE 3 & 4: PAGE-FIRST + TWO-PANEL EDITOR)
               ========================================================= */}
            {activeTab === 'pages' && (
              <div className={editingSection ? '' : 'lg:h-full'}>
                {!editingSection ? (
                  <div className="lg:h-full flex flex-col lg:justify-between gap-3">
                    <div className="space-y-3">
                      {/* Compact Global Website Header & Footer Quick-Edit Bar */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="px-4 py-3 rounded-2xl bg-[#F8FAFC] border border-zinc-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-extrabold text-[#141519]">
                                Header & Navigation Bar
                              </span>
                              <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-emerald-700">
                                Global
                              </span>
                            </div>
                            <p className="text-[11px] text-zinc-500 sm:truncate mt-0.5 leading-snug">
                              Brand name, links & “{content.settings.navbar_cta_label || 'Request a Quote'}”
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => openSectionByType('header')}
                            className="w-full sm:w-auto px-3.5 py-1.5 rounded-full bg-[#141519] hover:bg-zinc-800 text-white text-[11px] font-extrabold flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>Edit Header</span>
                          </button>
                        </div>

                        <div className="px-4 py-3 rounded-2xl bg-[#F8FAFC] border border-zinc-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-extrabold text-[#141519]">
                                Website Footer
                              </span>
                              <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-emerald-700">
                                Global
                              </span>
                            </div>
                            <p className="text-[11px] text-zinc-500 sm:truncate mt-0.5 leading-snug">
                              Footer bio, contact channels, copyright & watermark
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => openSectionByType('footer')}
                            className="w-full sm:w-auto px-3.5 py-1.5 rounded-full bg-[#141519] hover:bg-zinc-800 text-white text-[11px] font-extrabold flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>Edit Footer</span>
                          </button>
                        </div>
                      </div>

                      {/* Website Pages Selector Bar (Swipeable single row on mobile) */}
                      <div className="flex flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap items-center gap-1.5 border-b border-zinc-100 pb-2.5 -mx-1 px-1 sm:mx-0 sm:px-0">
                        {(
                          [
                            { key: 'page-home', label: 'Home', count: homePageSections.length },
                            { key: 'page-about', label: 'About', count: 3 },
                            { key: 'page-portfolio', label: 'Portfolio', count: 2 },
                            { key: 'page-services', label: 'Services', count: 4 },
                            { key: 'page-packages', label: 'Packages', count: 3 },
                            { key: 'page-contact', label: 'Contact', count: 2 },
                          ] as { key: WebsitePageKey; label: string; count: number }[]
                        ).map((page) => {
                          const active = selectedWebsitePage === page.key;
                          return (
                            <button
                              key={page.key}
                              type="button"
                              onClick={() => {
                                setSelectedWebsitePage(page.key);
                                setPagesSectionPage(1);
                              }}
                              className={`shrink-0 whitespace-nowrap px-3.5 py-1.5 rounded-full text-xs font-extrabold transition-all flex items-center gap-1.5 cursor-pointer ${
                                active
                                  ? 'bg-[#141519] text-white shadow-xs'
                                  : 'bg-[#F4F6FA] text-zinc-600 hover:bg-zinc-200/70'
                              }`}
                            >
                              <span>{page.label}</span>
                              <span
                                className={`px-1.5 py-0.5 rounded-full text-[11px] ${
                                  active ? 'bg-white/20 text-white' : 'bg-white text-zinc-500'
                                }`}
                              >
                                {page.count}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      {/* Paginated Page Sections List in Exact Frontend Order */}
                      <div className="space-y-2.5">
                        {pagesPagination.items.map((sec) => {
                          const actualIdx = homePageSections.findIndex((s) => s.id === sec.id);
                          const meta = SECTION_TYPE_META[sec.section_type] || {
                            title: sec.section_type,
                            subtitle: 'Website section',
                          };
                          const isVisible = sec.enabled !== false;
                          return (
                            <div
                              key={sec.id}
                              className={`rounded-2xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all ${
                                isVisible
                                  ? 'border-zinc-200/90 bg-white hover:border-zinc-300'
                                  : 'border-zinc-200/50 bg-zinc-50/70 opacity-75'
                              }`}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                {selectedWebsitePage === 'page-home' && actualIdx >= 0 && (
                                  <div className="flex items-center gap-1 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => handleMoveSection(actualIdx, -1)}
                                      disabled={actualIdx === 0}
                                      title="Move section up"
                                      className="p-1 rounded-lg hover:bg-zinc-100 text-zinc-400 hover:text-zinc-800 disabled:opacity-25 cursor-pointer"
                                    >
                                      <ArrowUp className="w-3.5 h-3.5" />
                                    </button>
                                    <span className="w-6 h-6 rounded-lg bg-[#F4F6FA] text-[#141519] text-[11px] font-extrabold flex items-center justify-center">
                                      {actualIdx + 1}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => handleMoveSection(actualIdx, 1)}
                                      disabled={actualIdx === homePageSections.length - 1}
                                      title="Move section down"
                                      className="p-1 rounded-lg hover:bg-zinc-100 text-zinc-400 hover:text-zinc-800 disabled:opacity-25 cursor-pointer"
                                    >
                                      <ArrowDown className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                )}

                                <div className="min-w-0">
                                  <div className="flex items-center gap-2.5 flex-wrap">
                                    <h3 className="text-xs sm:text-sm font-extrabold text-[#141519]">
                                      {meta.title}
                                    </h3>
                                    <span
                                      className={`inline-flex items-center gap-1.5 text-[11px] font-bold ${
                                        isVisible ? 'text-emerald-700' : 'text-zinc-400'
                                      }`}
                                    >
                                      <span
                                        className={`w-1.5 h-1.5 rounded-full ${
                                          isVisible ? 'bg-emerald-500' : 'bg-zinc-400'
                                        }`}
                                      />
                                      {isVisible ? 'Visible' : 'Hidden'}
                                    </span>
                                  </div>
                                  <p className="text-[11px] text-zinc-500 mt-0.5 truncate">
                                    {meta.subtitle}
                                  </p>
                                </div>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleToggleSectionVisibility(sec)}
                                  className="px-3 py-1.5 rounded-full bg-[#F4F6FA] hover:bg-zinc-200/70 text-[11px] font-bold text-zinc-700 flex items-center gap-1.5 cursor-pointer"
                                >
                                  {isVisible ? (
                                    <>
                                      <EyeOff className="w-3.5 h-3.5" />
                                      <span>Hide</span>
                                    </>
                                  ) : (
                                    <>
                                      <Eye className="w-3.5 h-3.5" />
                                      <span>Show</span>
                                    </>
                                  )}
                                </button>

                                <button
                                  type="button"
                                  onClick={() => openSectionEditor(sec)}
                                  className="px-3.5 py-1.5 rounded-full bg-[#141519] hover:bg-zinc-800 text-white text-[11px] font-extrabold flex items-center gap-1.5 cursor-pointer"
                                >
                                  <Edit3 className="w-3 h-3" />
                                  <span>Edit</span>
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Pages Pagination Footer */}
                    {pagesPagination.totalPages > 1 && (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2.5 border-t border-zinc-100 shrink-0">
                        <span className="text-xs font-bold text-zinc-400">
                          Showing sections {pagesPagination.startIndex + 1}–{pagesPagination.endIndex}{' '}
                          of {pagesPagination.totalItems} (Page {pagesPagination.page} of{' '}
                          {pagesPagination.totalPages})
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setPagesSectionPage((p) => Math.max(1, p - 1))}
                            disabled={pagesPagination.page <= 1}
                            className="px-3.5 py-1.5 rounded-full bg-[#F4F6FA] text-xs font-extrabold disabled:opacity-40 cursor-pointer"
                          >
                            Previous
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setPagesSectionPage((p) =>
                                Math.min(pagesPagination.totalPages, p + 1)
                              )
                            }
                            disabled={pagesPagination.page >= pagesPagination.totalPages}
                            className="px-3.5 py-1.5 rounded-full bg-[#141519] text-white text-xs font-extrabold disabled:opacity-40 cursor-pointer"
                          >
                            Next
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  /* =========================================================
                     PHASE 4: TWO-PANEL SECTION EDITOR (LEFT FIELDS, RIGHT LIVE PREVIEW)
                     ========================================================= */
                  sectionDraftSettings && (
                    <div className="space-y-6">
                      {/* Editor Top Action Bar */}
                      <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4 pb-4 border-b border-zinc-100">
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3 min-w-0">
                          <button
                            type="button"
                            onClick={closeSectionEditor}
                            className="self-start sm:self-auto shrink-0 whitespace-nowrap px-3.5 py-2 rounded-full bg-[#F4F6FA] hover:bg-zinc-200 text-xs font-extrabold text-[#141519] flex items-center gap-1.5 cursor-pointer"
                          >
                            <ChevronLeft className="w-4 h-4 shrink-0" />
                            <span>Back to Pages</span>
                          </button>
                          <div className="min-w-0">
                            <h2 className="text-base font-extrabold text-[#141519] leading-snug">
                              {SECTION_TYPE_META[editingSection.section_type]?.title ||
                                editingSection.section_type}{' '}
                              Editor
                            </h2>
                            <p className="text-xs text-zinc-400">
                              {SECTION_TYPE_META[editingSection.section_type]?.subtitle}
                            </p>
                          </div>
                        </div>

                        {/* One Clear Save Draft & One Publish Button + Save Status */}
                        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                          <span
                            className={`text-xs font-bold flex items-center gap-1.5 ${
                              saveState === 'dirty'
                                ? 'text-amber-600'
                                : saveState === 'saving'
                                ? 'text-blue-600'
                                : 'text-emerald-600'
                            }`}
                          >
                            <Clock className="w-3.5 h-3.5" />
                            {activeUploads > 0
                              ? `Uploading (${activeUploads})...`
                              : saveState === 'dirty'
                              ? 'Unsaved changes'
                              : saveState === 'saving'
                              ? 'Saving...'
                              : saveState === 'draft'
                              ? 'Draft saved'
                              : 'All changes saved'}
                          </span>

                          <button
                            type="button"
                            disabled={activeUploads > 0 || saveState === 'saving'}
                            onClick={() => handleSaveSectionEditor(false)}
                            className="px-4 py-2 rounded-full bg-[#F4F6FA] hover:bg-zinc-200 text-xs font-extrabold text-[#141519] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            Save Draft
                          </button>

                          <button
                            type="button"
                            disabled={activeUploads > 0 || saveState === 'saving'}
                            onClick={() => handleSaveSectionEditor(true)}
                            className="px-5 py-2 rounded-full bg-[#141519] hover:bg-zinc-800 text-white text-xs font-extrabold cursor-pointer shadow-xs disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            {activeUploads > 0 ? 'Uploading...' : 'Publish'}
                          </button>
                        </div>
                      </div>

                      {/* Two-Panel Responsive Grid: Left = Editable Fields, Right = Live Preview */}
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
                        {/* LEFT PANEL: ESSENTIAL EDITABLE FIELDS */}
                        <div className="lg:col-span-6 space-y-5 bg-[#F8FAFC] p-4 sm:p-6 rounded-3xl border border-zinc-200/70 min-w-0">
                          {/* Section Visibility Switch (for standard page sections) */}
                          {editingSection.section_type !== 'header' &&
                            editingSection.section_type !== 'footer' && (
                              <div className="flex items-center justify-between p-3.5 rounded-2xl bg-white border border-zinc-200/70">
                                <div>
                                  <div className="text-xs font-extrabold text-[#141519]">
                                    Section Visibility
                                  </div>
                                  <div className="text-[11px] text-zinc-500">
                                    Hide this section without deleting its content
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSectionDraftEnabled((v) => !v);
                                    setSaveState('dirty');
                                  }}
                                  className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold cursor-pointer transition-colors ${
                                    sectionDraftEnabled
                                      ? 'bg-emerald-600 text-white'
                                      : 'bg-zinc-200 text-zinc-700'
                                  }`}
                                >
                                  {sectionDraftEnabled ? 'Visible' : 'Hidden'}
                                </button>
                              </div>
                            )}

                          {/* 0A. HEADER & NAVIGATION BAR EDITOR */}
                          {editingSection.section_type === 'header' && (
                            <div className="space-y-4">
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                  <label className="block text-xs font-extrabold text-[#141519] mb-1.5">
                                    Brand Wordmark
                                  </label>
                                  <input
                                    type="text"
                                    value={sectionDraftSettings.brand_name}
                                    onChange={(e) => {
                                      setSectionDraftSettings({
                                        ...sectionDraftSettings,
                                        brand_name: e.target.value,
                                      });
                                      setSaveState('dirty');
                                    }}
                                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                                  />
                                </div>
                                <div>
                                  <label className="block text-xs font-extrabold text-[#141519] mb-1.5">
                                    Primary CTA Button Label
                                  </label>
                                  <input
                                    type="text"
                                    value={
                                      sectionDraftSettings.navbar_cta_label ??
                                      sectionDraftSettings.hero_primary_cta_text ??
                                      'Request a Quote'
                                    }
                                    onChange={(e) => {
                                      setSectionDraftSettings({
                                        ...sectionDraftSettings,
                                        navbar_cta_label: e.target.value,
                                      });
                                      setSaveState('dirty');
                                    }}
                                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                                  />
                                </div>
                              </div>

                              {/* Header Logo Upload / URL */}
                              <div className="p-3.5 rounded-2xl bg-white border border-zinc-200 space-y-2.5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div>
                                    <div className="text-xs font-extrabold text-[#141519]">
                                      Header Site Logo
                                    </div>
                                    <div className="text-[11px] text-zinc-500">
                                      Upload a PNG/SVG logo or paste a URL. Leave blank to display the text wordmark.
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-1.5">
                                    <label className="px-3 py-1.5 rounded-full bg-[#141519] hover:bg-zinc-800 text-white text-[11px] font-extrabold cursor-pointer inline-flex items-center gap-1.5">
                                      <Upload className="w-3.5 h-3.5" />
                                      <span>Upload Logo</span>
                                      <input
                                        type="file"
                                        accept="image/png,image/svg+xml,image/webp,image/jpeg"
                                        className="hidden"
                                        onChange={(e) => {
                                          const file = e.target.files?.[0];
                                          if (!file) return;
                                          handleFileUploadToCallback(file, (url) => {
                                            setSectionDraftSettings((prev) =>
                                              prev
                                                ? {
                                                    ...prev,
                                                    logo_url: url,
                                                    logo_dark_url: url,
                                                  }
                                                : prev
                                            );
                                            setSaveState('dirty');
                                            notify('Header logo uploaded — click Save Section to publish');
                                          });
                                          e.target.value = '';
                                        }}
                                      />
                                    </label>
                                    {resolveBrandVisuals(sectionDraftSettings).headerLogoUrl && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setSectionDraftSettings({
                                            ...sectionDraftSettings,
                                            logo_url: '',
                                            logo_dark_url: '',
                                            logo_light_url: '',
                                          });
                                          setSaveState('dirty');
                                        }}
                                        className="px-2.5 py-1.5 rounded-full bg-zinc-100 hover:bg-red-50 hover:text-red-600 text-zinc-600 text-[11px] font-bold cursor-pointer"
                                      >
                                        Use Text
                                      </button>
                                    )}
                                  </div>
                                </div>
                                <div className="flex items-center gap-2.5">
                                  {resolveBrandVisuals(sectionDraftSettings).headerLogoUrl && (
                                    <div className="h-10 px-3 rounded-xl bg-[#090A08] border border-zinc-800 flex items-center justify-center shrink-0">
                                      <img
                                        src={resolveBrandVisuals(sectionDraftSettings).headerLogoUrl}
                                        alt="Header logo preview"
                                        className="h-6 w-auto max-w-[110px] object-contain"
                                      />
                                    </div>
                                  )}
                                  <input
                                    type="text"
                                    data-testid="cms-header-logo-input"
                                    value={resolveBrandVisuals(sectionDraftSettings).headerLogoUrl}
                                    onChange={(e) => {
                                      setSectionDraftSettings({
                                        ...sectionDraftSettings,
                                        logo_url: e.target.value,
                                        logo_dark_url: e.target.value,
                                      });
                                      setSaveState('dirty');
                                    }}
                                    placeholder="https://... or upload PNG / SVG logo"
                                    className="w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs font-mono"
                                  />
                                </div>
                              </div>

                              {/* Availability Badge Toggle + Text (Removed by default per Focus Mode) */}
                              <div className="p-3.5 rounded-2xl bg-white border border-zinc-200 space-y-3">
                                <div className="flex items-center justify-between">
                                  <div>
                                    <div className="text-xs font-extrabold text-[#141519]">
                                      Availability Status Badge
                                    </div>
                                    <div className="text-[11px] text-zinc-500">
                                      Optional status pill in the top navigation bar (Hidden by default)
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSectionDraftSettings({
                                        ...sectionDraftSettings,
                                        navbar_show_availability:
                                          sectionDraftSettings.navbar_show_availability === true
                                            ? false
                                            : true,
                                      });
                                      setSaveState('dirty');
                                    }}
                                    className={`px-3 py-1 rounded-full text-xs font-extrabold cursor-pointer ${
                                      sectionDraftSettings.navbar_show_availability === true
                                        ? 'bg-emerald-600 text-white'
                                        : 'bg-zinc-200 text-zinc-700'
                                    }`}
                                  >
                                    {sectionDraftSettings.navbar_show_availability === true
                                      ? 'Shown'
                                      : 'Hidden'}
                                  </button>
                                </div>
                                {sectionDraftSettings.navbar_show_availability === true && (
                                  <input
                                    type="text"
                                    value={sectionDraftSettings.availability_status || ''}
                                    onChange={(e) => {
                                      setSectionDraftSettings({
                                        ...sectionDraftSettings,
                                        availability_status: e.target.value,
                                      });
                                      setSaveState('dirty');
                                    }}
                                    placeholder="BOOKINGS OPEN · DEC"
                                    className="w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs font-semibold"
                                  />
                                )}
                              </div>

                              {/* Pricing Guide Button Toggle + Label (Removed by default per Focus Mode) */}
                              <div className="p-3.5 rounded-2xl bg-white border border-zinc-200 space-y-3">
                                <div className="flex items-center justify-between">
                                  <div>
                                    <div className="text-xs font-extrabold text-[#141519]">
                                      Pricing Guide Button
                                    </div>
                                    <div className="text-[11px] text-zinc-500">
                                      Optional secondary button in header (Hidden by default)
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSectionDraftSettings({
                                        ...sectionDraftSettings,
                                        navbar_show_guide_button:
                                          sectionDraftSettings.navbar_show_guide_button === true
                                            ? false
                                            : true,
                                      });
                                      setSaveState('dirty');
                                    }}
                                    className={`px-3 py-1 rounded-full text-xs font-extrabold cursor-pointer ${
                                      sectionDraftSettings.navbar_show_guide_button === true
                                        ? 'bg-emerald-600 text-white'
                                        : 'bg-zinc-200 text-zinc-700'
                                    }`}
                                  >
                                    {sectionDraftSettings.navbar_show_guide_button === true
                                      ? 'Shown'
                                      : 'Hidden'}
                                  </button>
                                </div>
                                {sectionDraftSettings.navbar_show_guide_button === true && (
                                  <input
                                    type="text"
                                    value={sectionDraftSettings.navbar_guide_label ?? 'Pricing Guide'}
                                    onChange={(e) => {
                                      setSectionDraftSettings({
                                        ...sectionDraftSettings,
                                        navbar_guide_label: e.target.value,
                                      });
                                      setSaveState('dirty');
                                    }}
                                    placeholder="Pricing Guide"
                                    className="w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs font-semibold"
                                  />
                                )}
                              </div>

                              {/* Top Announcement Bar */}
                              <div className="p-3.5 rounded-2xl bg-white border border-zinc-200 space-y-3">
                                <div className="flex items-center justify-between">
                                  <div>
                                    <div className="text-xs font-extrabold text-[#141519]">
                                      Top Announcement Bar
                                    </div>
                                    <div className="text-[11px] text-zinc-500">
                                      Optional lime banner above the header
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSectionDraftSettings({
                                        ...sectionDraftSettings,
                                        announcement_enabled: !sectionDraftSettings.announcement_enabled,
                                      });
                                      setSaveState('dirty');
                                    }}
                                    className={`px-3 py-1 rounded-full text-xs font-extrabold cursor-pointer ${
                                      sectionDraftSettings.announcement_enabled
                                        ? 'bg-emerald-600 text-white'
                                        : 'bg-zinc-200 text-zinc-700'
                                    }`}
                                  >
                                    {sectionDraftSettings.announcement_enabled ? 'Enabled' : 'Disabled'}
                                  </button>
                                </div>
                                <input
                                  type="text"
                                  value={sectionDraftSettings.announcement_text || ''}
                                  onChange={(e) => {
                                    setSectionDraftSettings({
                                      ...sectionDraftSettings,
                                      announcement_text: e.target.value,
                                    });
                                    setSaveState('dirty');
                                  }}
                                  placeholder="Announcement text..."
                                  className="w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs font-semibold"
                                />
                              </div>

                              {/* Navigation Links List */}
                              <div className="p-3.5 rounded-2xl bg-white border border-zinc-200 space-y-2.5">
                                <div className="text-xs font-extrabold text-[#141519]">
                                  Header Navigation Links
                                </div>
                                {content.navigation
                                  .slice()
                                  .sort((a, b) => a.position - b.position)
                                  .map((nav) => {
                                    const draftNav = navDrafts[nav.id];
                                    return (
                                      <div
                                        key={nav.id}
                                        className="flex flex-col sm:flex-row sm:items-center gap-2 p-2.5 sm:p-0 rounded-xl bg-zinc-50/70 sm:bg-transparent border border-zinc-200/70 sm:border-0"
                                      >
                                        <input
                                          type="text"
                                          value={draftNav ? draftNav.label : nav.label}
                                          onChange={(e) =>
                                            handleNavDraftChange(nav, 'label', e.target.value)
                                          }
                                          onBlur={() => void handleNavDraftFlush(nav)}
                                          aria-label="Navigation link label"
                                          className="w-full sm:w-36 min-w-0 px-3 py-2 sm:py-1.5 rounded-xl bg-white sm:bg-zinc-50 border border-zinc-200 text-xs font-bold"
                                        />
                                        <div className="flex items-center gap-2 min-w-0 flex-1">
                                          <input
                                            type="text"
                                            value={draftNav ? draftNav.url : nav.url}
                                            onChange={(e) =>
                                              handleNavDraftChange(nav, 'url', e.target.value)
                                            }
                                            onBlur={() => void handleNavDraftFlush(nav)}
                                            aria-label="Navigation link URL"
                                            className="flex-1 min-w-0 px-3 py-2 sm:py-1.5 rounded-xl bg-white sm:bg-zinc-50 border border-zinc-200 text-xs font-mono"
                                          />
                                          <button
                                            type="button"
                                            onClick={async () => {
                                              const ok = await upsertNavigationItem({
                                                ...nav,
                                                label: (draftNav?.label ?? nav.label).trim() || nav.label,
                                                url: (draftNav?.url ?? nav.url).trim() || nav.url,
                                                visibility: nav.visibility === false ? true : false,
                                              });
                                              if (!ok) {
                                                notify(
                                                  getLastError() || 'Could not update navigation visibility',
                                                  'error'
                                                );
                                              }
                                            }}
                                            className={`shrink-0 px-3 py-2 sm:py-1.5 rounded-xl text-[11px] font-bold cursor-pointer ${
                                              nav.visibility !== false
                                                ? 'bg-emerald-50 text-emerald-700'
                                                : 'bg-zinc-100 text-zinc-500'
                                            }`}
                                          >
                                            {nav.visibility !== false ? 'Visible' : 'Hidden'}
                                          </button>
                                        </div>
                                      </div>
                                    );
                                  })}
                              </div>
                            </div>
                          )}

                          {/* 0B. WEBSITE FOOTER EDITOR */}
                          {editingSection.section_type === 'footer' && (
                            <div className="space-y-4">
                              <div>
                                <label className="block text-xs font-extrabold text-[#141519] mb-1.5">
                                  Footer Brand Name
                                </label>
                                <input
                                  type="text"
                                  value={sectionDraftSettings.brand_name}
                                  onChange={(e) => {
                                    setSectionDraftSettings({
                                      ...sectionDraftSettings,
                                      brand_name: e.target.value,
                                    });
                                    setSaveState('dirty');
                                  }}
                                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                                />
                              </div>

                              {/* Footer Logo Upload / URL */}
                              <div className="p-3.5 rounded-2xl bg-white border border-zinc-200 space-y-2.5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div>
                                    <div className="text-xs font-extrabold text-[#141519]">
                                      Footer Logo
                                    </div>
                                    <div className="text-[11px] text-zinc-500">
                                      Upload a custom footer logo (falls back to Header Logo or Brand Name when empty).
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-1.5">
                                    <label className="px-3 py-1.5 rounded-full bg-[#141519] hover:bg-zinc-800 text-white text-[11px] font-extrabold cursor-pointer inline-flex items-center gap-1.5">
                                      <Upload className="w-3.5 h-3.5" />
                                      <span>Upload Logo</span>
                                      <input
                                        type="file"
                                        accept="image/png,image/svg+xml,image/webp,image/jpeg"
                                        className="hidden"
                                        onChange={(e) => {
                                          const file = e.target.files?.[0];
                                          if (!file) return;
                                          handleFileUploadToCallback(file, (url) => {
                                            setSectionDraftSettings((prev) =>
                                              prev
                                                ? {
                                                    ...prev,
                                                    footer_logo_url: url,
                                                  }
                                                : prev
                                            );
                                            setSaveState('dirty');
                                            notify('Footer logo uploaded — click Save Section to publish');
                                          });
                                          e.target.value = '';
                                        }}
                                      />
                                    </label>
                                    {sectionDraftSettings.footer_logo_url && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setSectionDraftSettings({
                                            ...sectionDraftSettings,
                                            footer_logo_url: '',
                                          });
                                          setSaveState('dirty');
                                        }}
                                        className="px-2.5 py-1.5 rounded-full bg-zinc-100 hover:bg-red-50 hover:text-red-600 text-zinc-600 text-[11px] font-bold cursor-pointer"
                                      >
                                        Clear
                                      </button>
                                    )}
                                  </div>
                                </div>
                                <div className="flex items-center gap-2.5">
                                  {resolveBrandVisuals(sectionDraftSettings).footerLogoUrl && (
                                    <div className="h-10 px-3 rounded-xl bg-[#090A08] border border-zinc-800 flex items-center justify-center shrink-0">
                                      <img
                                        src={resolveBrandVisuals(sectionDraftSettings).footerLogoUrl}
                                        alt="Footer logo preview"
                                        className="h-6 w-auto max-w-[110px] object-contain"
                                      />
                                    </div>
                                  )}
                                  <input
                                    type="text"
                                    data-testid="cms-footer-logo-input"
                                    value={sectionDraftSettings.footer_logo_url ?? ''}
                                    onChange={(e) => {
                                      setSectionDraftSettings({
                                        ...sectionDraftSettings,
                                        footer_logo_url: e.target.value,
                                      });
                                      setSaveState('dirty');
                                    }}
                                    placeholder="Leave blank to inherit Header Logo"
                                    className="w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs font-mono"
                                  />
                                </div>
                              </div>

                              {/* Footer Opaced Background Name Below */}
                              <div>
                                <label className="block text-xs font-extrabold text-[#141519] mb-1">
                                  Footer Opaced Name Below (Background Watermark)
                                </label>
                                <p className="text-[11px] text-zinc-500 mb-1.5">
                                  Large low-opacity brand name displayed at the very bottom of the footer. Leave blank to use Brand Name.
                                </p>
                                <input
                                  type="text"
                                  data-testid="cms-footer-watermark-input"
                                  value={sectionDraftSettings.footer_watermark_text ?? ''}
                                  onChange={(e) => {
                                    setSectionDraftSettings({
                                      ...sectionDraftSettings,
                                      footer_watermark_text: e.target.value,
                                    });
                                    setSaveState('dirty');
                                  }}
                                  placeholder={sectionDraftSettings.brand_name || 'MIDECOYS PHOTOGRAPHY'}
                                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-zinc-200 text-xs font-semibold uppercase tracking-wide"
                                />
                              </div>

                              <div>
                                <label className="block text-xs font-extrabold text-[#141519] mb-1.5">
                                  Footer Tagline / Studio Description
                                </label>
                                <textarea
                                  rows={3}
                                  value={
                                    sectionDraftSettings.footer_tagline ??
                                    sectionDraftSettings.tagline ??
                                    sectionDraftSettings.hero_subtitle ??
                                    ''
                                  }
                                  onChange={(e) => {
                                    setSectionDraftSettings({
                                      ...sectionDraftSettings,
                                      footer_tagline: e.target.value,
                                      tagline: e.target.value,
                                    });
                                    setSaveState('dirty');
                                  }}
                                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                                />
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                  <label className="block text-xs font-extrabold text-[#141519] mb-1.5">
                                    Copyright Label
                                  </label>
                                  <input
                                    type="text"
                                    value={
                                      sectionDraftSettings.footer_copyright_text ??
                                      'Studio Production'
                                    }
                                    onChange={(e) => {
                                      setSectionDraftSettings({
                                        ...sectionDraftSettings,
                                        footer_copyright_text: e.target.value,
                                      });
                                      setSaveState('dirty');
                                    }}
                                    placeholder="Studio Production"
                                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                                  />
                                </div>
                                <div>
                                  <label className="block text-xs font-extrabold text-[#141519] mb-1.5">
                                    Right-Side Credit Text
                                  </label>
                                  <input
                                    type="text"
                                    value={
                                      sectionDraftSettings.footer_credit_text ??
                                      'All rights reserved'
                                    }
                                    onChange={(e) => {
                                      setSectionDraftSettings({
                                        ...sectionDraftSettings,
                                        footer_credit_text: e.target.value,
                                      });
                                      setSaveState('dirty');
                                    }}
                                    placeholder="All rights reserved"
                                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                                  />
                                </div>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                  <label className="block text-xs font-extrabold text-[#141519] mb-1.5">
                                    Contact Email
                                  </label>
                                  <input
                                    type="email"
                                    value={sectionDraftSettings.contact_email}
                                    onChange={(e) => {
                                      setSectionDraftSettings({
                                        ...sectionDraftSettings,
                                        contact_email: e.target.value,
                                      });
                                      setSaveState('dirty');
                                    }}
                                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                                  />
                                </div>
                                <div>
                                  <label className="block text-xs font-extrabold text-[#141519] mb-1.5">
                                    WhatsApp / Phone
                                  </label>
                                  <input
                                    type="text"
                                    value={sectionDraftSettings.contact_whatsapp}
                                    onChange={(e) => {
                                      setSectionDraftSettings({
                                        ...sectionDraftSettings,
                                        contact_whatsapp: e.target.value,
                                        whatsapp_number: e.target.value,
                                        chat_owner_whatsapp: e.target.value,
                                        contact_phone: e.target.value,
                                      });
                                      setSaveState('dirty');
                                    }}
                                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                                  />
                                </div>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                  <label className="block text-xs font-extrabold text-[#141519] mb-1.5">
                                    Instagram Handle
                                  </label>
                                  <input
                                    type="text"
                                    value={sectionDraftSettings.contact_instagram}
                                    onChange={(e) => {
                                      setSectionDraftSettings({
                                        ...sectionDraftSettings,
                                        contact_instagram: e.target.value,
                                      });
                                      setSaveState('dirty');
                                    }}
                                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                                  />
                                </div>
                                <div>
                                  <label className="block text-xs font-extrabold text-[#141519] mb-1.5">
                                    Footer Location Text
                                  </label>
                                  <input
                                    type="text"
                                    value={sectionDraftSettings.contact_location_text}
                                    onChange={(e) => {
                                      setSectionDraftSettings({
                                        ...sectionDraftSettings,
                                        contact_location_text: e.target.value,
                                        location: e.target.value,
                                      });
                                      setSaveState('dirty');
                                    }}
                                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                                  />
                                </div>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSectionDraftSettings({
                                      ...sectionDraftSettings,
                                      footer_show_watermark:
                                        sectionDraftSettings.footer_show_watermark === false
                                          ? true
                                          : false,
                                    });
                                    setSaveState('dirty');
                                  }}
                                  className={`p-3 rounded-2xl border text-left cursor-pointer ${
                                    sectionDraftSettings.footer_show_watermark !== false
                                      ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                                      : 'bg-white border-zinc-200 text-zinc-700'
                                  }`}
                                >
                                  <div className="text-xs font-extrabold">
                                    Watermark Wordmark:{' '}
                                    {sectionDraftSettings.footer_show_watermark !== false
                                      ? 'Visible'
                                      : 'Hidden'}
                                  </div>
                                  <div className="text-[11px] opacity-75">
                                    Giant bottom display wordmark
                                  </div>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    setSectionDraftSettings({
                                      ...sectionDraftSettings,
                                      footer_show_guide_button:
                                        sectionDraftSettings.footer_show_guide_button === false
                                          ? true
                                          : false,
                                    });
                                    setSaveState('dirty');
                                  }}
                                  className={`p-3 rounded-2xl border text-left cursor-pointer ${
                                    sectionDraftSettings.footer_show_guide_button !== false
                                      ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                                      : 'bg-white border-zinc-200 text-zinc-700'
                                  }`}
                                >
                                  <div className="text-xs font-extrabold">
                                    Guide Button:{' '}
                                    {sectionDraftSettings.footer_show_guide_button !== false
                                      ? 'Visible'
                                      : 'Hidden'}
                                  </div>
                                  <div className="text-[11px] opacity-75">
                                    Studio guide button in footer
                                  </div>
                                </button>
                              </div>
                            </div>
                          )}

                          {/* 1. HERO SECTION FIELDS (Headline, Image, Buttons + Picture Overlay Cards & Stamp) */}
                          {editingSection.section_type === 'hero' && (
                            <div className="space-y-4">
                              <div>
                                <label className="block text-xs font-extrabold text-[#141519] mb-1.5">
                                  Headline
                                </label>
                                <input
                                  type="text"
                                  value={sectionDraftSettings.hero_headline_prefix}
                                  onChange={(e) => {
                                    setSectionDraftSettings({
                                      ...sectionDraftSettings,
                                      hero_headline_prefix: e.target.value,
                                    });
                                    setSaveState('dirty');
                                  }}
                                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                                />
                              </div>

                              <div>
                                <label className="block text-xs font-extrabold text-[#141519] mb-1.5">
                                  Highlighted Accent Phrase
                                </label>
                                <input
                                  type="text"
                                  value={sectionDraftSettings.hero_headline_highlight}
                                  onChange={(e) => {
                                    setSectionDraftSettings({
                                      ...sectionDraftSettings,
                                      hero_headline_highlight: e.target.value,
                                    });
                                    setSaveState('dirty');
                                  }}
                                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                                />
                              </div>

                              <div>
                                <label className="block text-xs font-extrabold text-[#141519] mb-1.5">
                                  Supporting Description
                                </label>
                                <textarea
                                  rows={3}
                                  value={sectionDraftSettings.hero_subtitle}
                                  onChange={(e) => {
                                    setSectionDraftSettings({
                                      ...sectionDraftSettings,
                                      hero_subtitle: e.target.value,
                                    });
                                    setSaveState('dirty');
                                  }}
                                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                                />
                              </div>

                              <div className="space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                  <label className="block text-xs font-extrabold text-[#141519]">
                                    Hero Photograph
                                  </label>
                                  {sectionDraftSettings.hero_image_url && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSectionDraftSettings({
                                          ...sectionDraftSettings,
                                          hero_image_url: '',
                                        });
                                        setSaveState('dirty');
                                      }}
                                      className="text-[11px] font-bold text-rose-600 hover:text-rose-700 cursor-pointer"
                                    >
                                      Remove Photo
                                    </button>
                                  )}
                                </div>
                                <div className="flex items-center gap-2.5">
                                  {sectionDraftSettings.hero_image_url && (
                                    <img
                                      src={sectionDraftSettings.hero_image_url}
                                      alt="Hero preview"
                                      className="w-11 h-11 rounded-xl object-cover border border-zinc-200 shrink-0 bg-zinc-900"
                                    />
                                  )}
                                  <input
                                    type="text"
                                    value={sectionDraftSettings.hero_image_url || ''}
                                    onChange={(e) => {
                                      setSectionDraftSettings({
                                        ...sectionDraftSettings,
                                        hero_image_url: e.target.value,
                                      });
                                      setSaveState('dirty');
                                    }}
                                    placeholder="Image URL or upload..."
                                    className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                                  />
                                  <label className="px-3.5 py-2.5 rounded-xl bg-[#141519] text-white text-xs font-extrabold cursor-pointer shrink-0 flex items-center gap-1.5">
                                    <Upload className="w-3.5 h-3.5" />
                                    <span>Upload</span>
                                    <input
                                      type="file"
                                      accept="image/*"
                                      className="hidden"
                                      onChange={(e) => {
                                        const file = e.target.files?.[0];
                                        if (file) {
                                          handleFileUploadToCallback(file, (url) => {
                                            setSectionDraftSettings((prev) =>
                                              prev ? { ...prev, hero_image_url: url } : prev
                                            );
                                            setSaveState('dirty');
                                            notify('Hero photograph uploaded — click Publish to save');
                                          });
                                        }
                                        e.target.value = '';
                                      }}
                                    />
                                  </label>
                                </div>
                              </div>

                              {/* HERO PICTURE OVERLAY CARDS & SPINNING STAMP (Orderly Format) */}
                              <div className="p-4 rounded-2xl bg-white border border-zinc-200 space-y-3.5">
                                <div className="flex items-center justify-between">
                                  <div>
                                    <div className="text-xs font-extrabold text-[#141519]">
                                      Picture Overlay Cards & Stamp
                                    </div>
                                    <div className="text-[11px] text-zinc-500">
                                      Manage badges and floating cards overlaid on the Hero portrait
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSectionDraftSettings({
                                        ...sectionDraftSettings,
                                        hero_show_floating_cards:
                                          sectionDraftSettings.hero_show_floating_cards === false
                                            ? true
                                            : false,
                                      });
                                      setSaveState('dirty');
                                    }}
                                    className={`px-3 py-1 rounded-full text-xs font-extrabold cursor-pointer ${
                                      sectionDraftSettings.hero_show_floating_cards !== false
                                        ? 'bg-emerald-600 text-white'
                                        : 'bg-zinc-200 text-zinc-700'
                                    }`}
                                  >
                                    {sectionDraftSettings.hero_show_floating_cards !== false
                                      ? 'Cards Visible'
                                      : 'Cards Hidden'}
                                  </button>
                                </div>

                                {/* Top-Right Spinning Stamp */}
                                <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200/80 space-y-2">
                                  <div className="flex items-center justify-between">
                                    <label className="text-[11px] font-extrabold text-[#141519]">
                                      Top-Right Spinning Stamp Text
                                    </label>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSectionDraftSettings({
                                          ...sectionDraftSettings,
                                          hero_show_stamp:
                                            sectionDraftSettings.hero_show_stamp === false
                                              ? true
                                              : false,
                                        });
                                        setSaveState('dirty');
                                      }}
                                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold cursor-pointer ${
                                        sectionDraftSettings.hero_show_stamp !== false
                                          ? 'bg-emerald-100 text-emerald-800'
                                          : 'bg-zinc-200 text-zinc-600'
                                      }`}
                                    >
                                      {sectionDraftSettings.hero_show_stamp !== false
                                        ? 'Stamp On'
                                        : 'Stamp Off'}
                                    </button>
                                  </div>
                                  <input
                                    type="text"
                                    value={
                                      sectionDraftSettings.hero_stamp_text ??
                                      '• AVAILABLE FOR PROJECTS • 2026'
                                    }
                                    onChange={(e) => {
                                      setSectionDraftSettings({
                                        ...sectionDraftSettings,
                                        hero_stamp_text: e.target.value,
                                      });
                                      setSaveState('dirty');
                                    }}
                                    className="w-full px-3 py-1.5 rounded-lg bg-white border border-zinc-200 text-xs font-mono"
                                  />
                                </div>

                                {/* Floating Card 2 (Right) */}
                                <div className="grid grid-cols-2 gap-2.5">
                                  <div>
                                    <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                                      Right Card Title
                                    </label>
                                    <input
                                      type="text"
                                      value={
                                        sectionDraftSettings.hero_card_2_title ??
                                        `+${sectionDraftSettings.about_completed_projects} brands`
                                      }
                                      onChange={(e) => {
                                        setSectionDraftSettings({
                                          ...sectionDraftSettings,
                                          hero_card_2_title: e.target.value,
                                        });
                                        setSaveState('dirty');
                                      }}
                                      className="w-full px-3 py-1.5 rounded-lg bg-zinc-50 border border-zinc-200 text-xs font-bold"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                                      Right Card Subtitle
                                    </label>
                                    <input
                                      type="text"
                                      value={
                                        sectionDraftSettings.hero_card_2_subtitle ??
                                        'delivered since 2018'
                                      }
                                      onChange={(e) => {
                                        setSectionDraftSettings({
                                          ...sectionDraftSettings,
                                          hero_card_2_subtitle: e.target.value,
                                        });
                                        setSaveState('dirty');
                                      }}
                                      className="w-full px-3 py-1.5 rounded-lg bg-zinc-50 border border-zinc-200 text-xs"
                                    />
                                  </div>
                                </div>

                                {/* Floating Card 3 (Bottom-Left) */}
                                <div className="grid grid-cols-2 gap-2.5">
                                  <div>
                                    <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                                      Bottom-Left Card Title
                                    </label>
                                    <input
                                      type="text"
                                      value={sectionDraftSettings.hero_card_3_title ?? '5.0 · 62'}
                                      onChange={(e) => {
                                        setSectionDraftSettings({
                                          ...sectionDraftSettings,
                                          hero_card_3_title: e.target.value,
                                        });
                                        setSaveState('dirty');
                                      }}
                                      className="w-full px-3 py-1.5 rounded-lg bg-zinc-50 border border-zinc-200 text-xs font-bold"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                                      Bottom-Left Card Subtitle
                                    </label>
                                    <input
                                      type="text"
                                      value={
                                        sectionDraftSettings.hero_card_3_subtitle ??
                                        'client reviews'
                                      }
                                      onChange={(e) => {
                                        setSectionDraftSettings({
                                          ...sectionDraftSettings,
                                          hero_card_3_subtitle: e.target.value,
                                        });
                                        setSaveState('dirty');
                                      }}
                                      className="w-full px-3 py-1.5 rounded-lg bg-zinc-50 border border-zinc-200 text-xs"
                                    />
                                  </div>
                                </div>

                                {/* Optional Upper-Left Card 1 & Featured Case Study Row (Hidden by default per Focus Mode) */}
                                <div className="pt-2 border-t border-zinc-100 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSectionDraftSettings({
                                        ...sectionDraftSettings,
                                        hero_show_card_1:
                                          sectionDraftSettings.hero_show_card_1 === true
                                            ? false
                                            : true,
                                      });
                                      setSaveState('dirty');
                                    }}
                                    className={`p-2.5 rounded-xl border text-left cursor-pointer ${
                                      sectionDraftSettings.hero_show_card_1 === true
                                        ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                                        : 'bg-zinc-50 border-zinc-200 text-zinc-600'
                                    }`}
                                  >
                                    <div className="text-[11px] font-extrabold">
                                      Upper-Left Experience Card:{' '}
                                      {sectionDraftSettings.hero_show_card_1 === true
                                        ? 'Shown'
                                        : 'Hidden'}
                                    </div>
                                    <div className="text-[11px] opacity-75">
                                      {sectionDraftSettings.hero_card_1_title || '8 years'} ·{' '}
                                      {sectionDraftSettings.hero_card_1_subtitle || 'of craft'}
                                    </div>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSectionDraftSettings({
                                        ...sectionDraftSettings,
                                        hero_show_featured_case:
                                          sectionDraftSettings.hero_show_featured_case === true
                                            ? false
                                            : true,
                                      });
                                      setSaveState('dirty');
                                    }}
                                    className={`p-2.5 rounded-xl border text-left cursor-pointer ${
                                      sectionDraftSettings.hero_show_featured_case === true
                                        ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                                        : 'bg-zinc-50 border-zinc-200 text-zinc-600'
                                    }`}
                                  >
                                    <div className="text-[11px] font-extrabold">
                                      Featured Case Mini-Pill:{' '}
                                      {sectionDraftSettings.hero_show_featured_case === true
                                        ? 'Shown'
                                        : 'Hidden'}
                                    </div>
                                    <div className="text-[11px] opacity-75">
                                      Quick case study link below Hero buttons
                                    </div>
                                  </button>
                                </div>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                  <label className="block text-xs font-extrabold text-[#141519] mb-1.5">
                                    Primary Button Label
                                  </label>
                                  <input
                                    type="text"
                                    value={
                                      sectionDraftSettings.hero_primary_cta_text ||
                                      sectionDraftSettings.hero_cta_primary_label ||
                                      ''
                                    }
                                    onChange={(e) => {
                                      setSectionDraftSettings({
                                        ...sectionDraftSettings,
                                        hero_primary_cta_text: e.target.value,
                                        hero_cta_primary_label: e.target.value,
                                      });
                                      setSaveState('dirty');
                                    }}
                                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                                  />
                                </div>
                                <div>
                                  <label className="block text-xs font-extrabold text-[#141519] mb-1.5">
                                    Primary Button Destination
                                  </label>
                                  <input
                                    type="text"
                                    value={sectionDraftSettings.hero_primary_cta_url || '/contact'}
                                    onChange={(e) => {
                                      setSectionDraftSettings({
                                        ...sectionDraftSettings,
                                        hero_primary_cta_url: e.target.value,
                                      });
                                      setSaveState('dirty');
                                    }}
                                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                                  />
                                </div>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                  <label className="block text-xs font-extrabold text-[#141519] mb-1.5">
                                    Secondary Button Label
                                  </label>
                                  <input
                                    type="text"
                                    value={
                                      sectionDraftSettings.hero_secondary_cta_text ||
                                      sectionDraftSettings.hero_cta_secondary_label ||
                                      ''
                                    }
                                    onChange={(e) => {
                                      setSectionDraftSettings({
                                        ...sectionDraftSettings,
                                        hero_secondary_cta_text: e.target.value,
                                        hero_cta_secondary_label: e.target.value,
                                      });
                                      setSaveState('dirty');
                                    }}
                                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                                  />
                                </div>
                                <div>
                                  <label className="block text-xs font-extrabold text-[#141519] mb-1.5">
                                    Secondary Button Destination
                                  </label>
                                  <input
                                    type="text"
                                    value={
                                      sectionDraftSettings.hero_secondary_cta_url || '#portfolio'
                                    }
                                    onChange={(e) => {
                                      setSectionDraftSettings({
                                        ...sectionDraftSettings,
                                        hero_secondary_cta_url: e.target.value,
                                      });
                                      setSaveState('dirty');
                                    }}
                                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                                  />
                                </div>
                              </div>
                            </div>
                          )}

                          {/* 2. ABOUT SECTION FIELDS (Bio, Photograph & Picture Overlay Cards) */}
                          {editingSection.section_type === 'about' && (
                            <div className="space-y-4">
                              <div>
                                <label className="block text-xs font-extrabold text-[#141519] mb-1.5">
                                  About Headline
                                </label>
                                <input
                                  type="text"
                                  value={sectionDraftSettings.about_headline}
                                  onChange={(e) => {
                                    setSectionDraftSettings({
                                      ...sectionDraftSettings,
                                      about_headline: e.target.value,
                                    });
                                    setSaveState('dirty');
                                  }}
                                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                                />
                              </div>

                              <div>
                                <label className="block text-xs font-extrabold text-[#141519] mb-1.5">
                                  Photographer Biography & Story
                                </label>
                                <textarea
                                  rows={4}
                                  value={sectionDraftSettings.about_bio}
                                  onChange={(e) => {
                                    setSectionDraftSettings({
                                      ...sectionDraftSettings,
                                      about_bio: e.target.value,
                                    });
                                    setSaveState('dirty');
                                  }}
                                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                                />
                              </div>

                              <div className="space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                  <label className="block text-xs font-extrabold text-[#141519]">
                                    Studio / Portrait Photograph
                                  </label>
                                  {(sectionDraftSettings.studio_image_url || sectionDraftSettings.about_image_url) && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSectionDraftSettings({
                                          ...sectionDraftSettings,
                                          studio_image_url: '',
                                          about_image_url: '',
                                        });
                                        setSaveState('dirty');
                                      }}
                                      className="text-[11px] font-bold text-rose-600 hover:text-rose-700 cursor-pointer"
                                    >
                                      Remove Photo
                                    </button>
                                  )}
                                </div>
                                <div className="flex items-center gap-2.5">
                                  {(sectionDraftSettings.studio_image_url || sectionDraftSettings.about_image_url) && (
                                    <img
                                      src={sectionDraftSettings.studio_image_url || sectionDraftSettings.about_image_url}
                                      alt="Studio portrait preview"
                                      className="w-11 h-11 rounded-xl object-cover border border-zinc-200 shrink-0 bg-zinc-900"
                                    />
                                  )}
                                  <input
                                    type="text"
                                    value={sectionDraftSettings.studio_image_url || ''}
                                    onChange={(e) => {
                                      setSectionDraftSettings({
                                        ...sectionDraftSettings,
                                        studio_image_url: e.target.value,
                                        about_image_url: e.target.value,
                                      });
                                      setSaveState('dirty');
                                    }}
                                    placeholder="Image URL or upload..."
                                    className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                                  />
                                  <label className="px-3.5 py-2.5 rounded-xl bg-[#141519] text-white text-xs font-extrabold cursor-pointer shrink-0 flex items-center gap-1.5">
                                    <Upload className="w-3.5 h-3.5" />
                                    <span>Upload</span>
                                    <input
                                      type="file"
                                      accept="image/*"
                                      className="hidden"
                                      onChange={(e) => {
                                        const file = e.target.files?.[0];
                                        if (file) {
                                          handleFileUploadToCallback(file, (url) => {
                                            setSectionDraftSettings((prev) =>
                                              prev
                                                ? {
                                                    ...prev,
                                                    studio_image_url: url,
                                                    about_image_url: url,
                                                  }
                                                : prev
                                            );
                                            setSaveState('dirty');
                                            notify('Studio photograph uploaded — click Publish to save');
                                          });
                                        }
                                        e.target.value = '';
                                      }}
                                    />
                                  </label>
                                </div>
                              </div>

                              {/* ABOUT PICTURE OVERLAY CARDS & BADGES */}
                              <div className="p-4 rounded-2xl bg-white border border-zinc-200 space-y-3">
                                <div className="flex items-center justify-between">
                                  <div>
                                    <div className="text-xs font-extrabold text-[#141519]">
                                      Studio Picture Overlay Cards
                                    </div>
                                    <div className="text-[11px] text-zinc-500">
                                      Top-left location pill & bottom-right experience card on the studio photo
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSectionDraftSettings({
                                        ...sectionDraftSettings,
                                        about_show_image_cards:
                                          sectionDraftSettings.about_show_image_cards === false
                                            ? true
                                            : false,
                                      });
                                      setSaveState('dirty');
                                    }}
                                    className={`px-3 py-1 rounded-full text-xs font-extrabold cursor-pointer ${
                                      sectionDraftSettings.about_show_image_cards !== false
                                        ? 'bg-emerald-600 text-white'
                                        : 'bg-zinc-200 text-zinc-700'
                                    }`}
                                  >
                                    {sectionDraftSettings.about_show_image_cards !== false
                                      ? 'Visible'
                                      : 'Hidden'}
                                  </button>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                  <div>
                                    <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                                      Top-Left Picture Badge
                                    </label>
                                    <input
                                      type="text"
                                      value={
                                        sectionDraftSettings.about_image_badge_text ??
                                        'STUDIO · RECIFE'
                                      }
                                      onChange={(e) => {
                                        setSectionDraftSettings({
                                          ...sectionDraftSettings,
                                          about_image_badge_text: e.target.value,
                                        });
                                        setSaveState('dirty');
                                      }}
                                      className="w-full px-3 py-1.5 rounded-lg bg-zinc-50 border border-zinc-200 text-xs font-bold"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                                      Signature Role Subtitle
                                    </label>
                                    <input
                                      type="text"
                                      value={
                                        sectionDraftSettings.about_signature_role ??
                                        'Photographer & Creative Director since 2018'
                                      }
                                      onChange={(e) => {
                                        setSectionDraftSettings({
                                          ...sectionDraftSettings,
                                          about_signature_role: e.target.value,
                                        });
                                        setSaveState('dirty');
                                      }}
                                      className="w-full px-3 py-1.5 rounded-lg bg-zinc-50 border border-zinc-200 text-xs"
                                    />
                                  </div>
                                </div>

                                <div>
                                  <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                                    Bottom-Right Experience Card Text
                                  </label>
                                  <input
                                    type="text"
                                    value={
                                      sectionDraftSettings.about_card_subtitle ??
                                      'years crafting visual stories for brands and clients'
                                    }
                                    onChange={(e) => {
                                      setSectionDraftSettings({
                                        ...sectionDraftSettings,
                                        about_card_subtitle: e.target.value,
                                      });
                                      setSaveState('dirty');
                                    }}
                                    className="w-full px-3 py-1.5 rounded-lg bg-zinc-50 border border-zinc-200 text-xs"
                                  />
                                </div>
                              </div>

                              <div className="p-4 rounded-2xl bg-white border border-zinc-200 space-y-3">
                                <div className="flex items-center justify-between">
                                  <div>
                                    <div className="text-xs font-extrabold text-[#141519]">
                                      Bottom 4-Stat KPI Counter Row
                                    </div>
                                    <div className="text-[11px] text-zinc-500">
                                      Optional bottom statistics strip (Hidden by default)
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSectionDraftSettings({
                                        ...sectionDraftSettings,
                                        about_show_stats:
                                          sectionDraftSettings.about_show_stats === true
                                            ? false
                                            : true,
                                      });
                                      setSaveState('dirty');
                                    }}
                                    className={`px-3 py-1 rounded-full text-xs font-extrabold cursor-pointer ${
                                      sectionDraftSettings.about_show_stats === true
                                        ? 'bg-emerald-600 text-white'
                                        : 'bg-zinc-200 text-zinc-700'
                                    }`}
                                  >
                                    {sectionDraftSettings.about_show_stats === true
                                      ? 'Shown'
                                      : 'Hidden'}
                                  </button>
                                </div>

                                <div className="grid grid-cols-2 gap-3">
                                  <div>
                                    <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                                      Years Experience
                                    </label>
                                    <input
                                      type="number"
                                      value={sectionDraftSettings.about_experience_years}
                                      onChange={(e) => {
                                        setSectionDraftSettings({
                                          ...sectionDraftSettings,
                                          about_experience_years: Number(e.target.value) || 0,
                                        });
                                        setSaveState('dirty');
                                      }}
                                      className="w-full px-3 py-1.5 rounded-xl bg-zinc-50 border border-zinc-200 text-xs font-semibold"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                                      Projects Completed
                                    </label>
                                    <input
                                      type="number"
                                      value={sectionDraftSettings.about_completed_projects}
                                      onChange={(e) => {
                                        setSectionDraftSettings({
                                          ...sectionDraftSettings,
                                          about_completed_projects: Number(e.target.value) || 0,
                                        });
                                        setSaveState('dirty');
                                      }}
                                      className="w-full px-3 py-1.5 rounded-xl bg-zinc-50 border border-zinc-200 text-xs font-semibold"
                                    />
                                  </div>
                                </div>
                              </div>
                            </div>
                          )}

                          {/* 3. SERVICES SECTION FIELDS */}
                          {editingSection.section_type === 'services' && (
                            <div className="space-y-4">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-extrabold text-[#141519]">
                                  Photography Services ({content.services.length})
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditingService({
                                      number_code: `0${content.services.length + 1}`,
                                      title: '',
                                      description: '',
                                      deliverables_summary: 'High-Resolution Editorial Gallery',
                                      tags: ['Commercial', 'Studio'],
                                      turnaround_weeks: '1-2 Weeks',
                                      starting_price: 2500,
                                      order_index: content.services.length + 1,
                                      published: true,
                                    })
                                  }
                                  className="px-3 py-1.5 rounded-full bg-[#141519] text-white text-xs font-bold cursor-pointer"
                                >
                                  + Add Service
                                </button>
                              </div>

                              <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
                                {content.services.map((srv) => (
                                  <div
                                    key={srv.id}
                                    className="p-3.5 rounded-2xl bg-white border border-zinc-200/80 flex items-center justify-between gap-3"
                                  >
                                    <div className="min-w-0">
                                      <div className="text-xs font-extrabold text-[#141519] truncate">
                                        {srv.title}
                                      </div>
                                      <div className="text-[11px] text-zinc-500 line-clamp-1">
                                        {srv.description}
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-1.5 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() => setEditingService({ ...srv })}
                                        className="px-3 py-1 rounded-full bg-[#F4F6FA] text-xs font-bold text-[#141519] cursor-pointer"
                                      >
                                        Edit
                                      </button>
                                      <button
                                        type="button"
                                        aria-label={`Delete service ${srv.title}`}
                                        onClick={async () => {
                                          const ok = await deleteService(srv.id);
                                          if (!ok) {
                                            notify(getLastError() || 'Could not remove service', 'error');
                                            return;
                                          }
                                          notify('Service removed');
                                        }}
                                        className="p-1.5 rounded-full text-rose-500 hover:bg-rose-50 cursor-pointer"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* 4. FEATURED PORTFOLIO SECTION FIELDS */}
                          {(editingSection.section_type === 'cases' ||
                            editingSection.section_type === 'portfolio') && (
                            <div className="space-y-4">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-extrabold text-[#141519]">
                                  Featured Homepage Projects
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingSection(null);
                                    setActiveTab('portfolio');
                                  }}
                                  className="text-xs font-extrabold text-blue-600 hover:underline cursor-pointer"
                                >
                                  Open Full Portfolio Manager →
                                </button>
                              </div>

                              <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
                                {content.portfolio.map((p) => (
                                  <div
                                    key={p.id}
                                    className="p-3 rounded-2xl bg-white border border-zinc-200/80 flex items-center justify-between gap-3"
                                  >
                                    <div className="flex items-center gap-3 min-w-0">
                                      <img
                                        src={p.cover_image}
                                        alt={p.title}
                                        className="w-9 h-9 rounded-xl object-cover shrink-0"
                                      />
                                      <div className="min-w-0">
                                        <div className="text-xs font-extrabold text-[#141519] truncate">
                                          {p.title}
                                        </div>
                                        <div className="text-[11px] text-zinc-400">{p.category}</div>
                                      </div>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        const ok = await updatePortfolioItem(p.id, { featured: !p.featured });
                                        if (!ok) {
                                          notify(getLastError() || 'Could not update featured status', 'error');
                                          return;
                                        }
                                        notify(
                                          `${p.title} ${
                                            !p.featured ? 'marked as Featured' : 'removed from Featured'
                                          }`
                                        );
                                      }}
                                      className={`px-3 py-1 rounded-full text-xs font-bold cursor-pointer ${
                                        p.featured
                                          ? 'bg-amber-100 text-amber-800'
                                          : 'bg-zinc-100 text-zinc-600'
                                      }`}
                                    >
                                      {p.featured ? '★ Featured' : 'Feature'}
                                    </button>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* 5. PROCESS SECTION FIELDS */}
                          {(editingSection.section_type === 'process' ||
                            editingSection.section_type === 'workflow') && (
                            <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
                              {sectionDraftProcess.map((step, idx) => (
                                <div
                                  key={step.id}
                                  className="p-3.5 rounded-2xl bg-white border border-zinc-200 space-y-2"
                                >
                                  <div className="flex items-center justify-between">
                                    <span className="text-[11px] font-extrabold text-zinc-400">
                                      STEP {step.step_number || `0${idx + 1}`}
                                    </span>
                                    <input
                                      type="text"
                                      value={step.timeframe}
                                      onChange={(e) => {
                                        const next = [...sectionDraftProcess];
                                        next[idx] = { ...step, timeframe: e.target.value };
                                        setSectionDraftProcess(next);
                                        setSaveState('dirty');
                                      }}
                                      className="px-2.5 py-1 rounded-lg bg-zinc-50 border border-zinc-200 text-[11px] font-bold"
                                    />
                                  </div>
                                  <input
                                    type="text"
                                    value={step.title}
                                    onChange={(e) => {
                                      const next = [...sectionDraftProcess];
                                      next[idx] = { ...step, title: e.target.value };
                                      setSectionDraftProcess(next);
                                      setSaveState('dirty');
                                    }}
                                    className="w-full px-3 py-1.5 rounded-xl bg-zinc-50 border border-zinc-200 text-xs font-bold"
                                  />
                                  <textarea
                                    rows={2}
                                    value={step.description}
                                    onChange={(e) => {
                                      const next = [...sectionDraftProcess];
                                      next[idx] = { ...step, description: e.target.value };
                                      setSectionDraftProcess(next);
                                      setSaveState('dirty');
                                    }}
                                    className="w-full px-3 py-1.5 rounded-xl bg-zinc-50 border border-zinc-200 text-xs"
                                  />
                                </div>
                              ))}
                            </div>
                          )}

                          {/* 6. TESTIMONIALS SECTION FIELDS */}
                          {editingSection.section_type === 'testimonials' && (
                            <div className="space-y-4">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-extrabold text-[#141519]">
                                  Client Testimonials ({content.testimonials.length})
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditingTestimonial({
                                      client_name: '',
                                      client_role: 'Creative Director',
                                      client_company: '',
                                      quote: '',
                                      rating: 5,
                                      category_tag: 'Commercial',
                                      avatar_initials: 'CD',
                                      order_index: content.testimonials.length + 1,
                                      published: true,
                                    })
                                  }
                                  className="px-3 py-1.5 rounded-full bg-[#141519] text-white text-xs font-bold cursor-pointer"
                                >
                                  + Add Testimonial
                                </button>
                              </div>

                              <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
                                {content.testimonials.map((t) => (
                                  <div
                                    key={t.id}
                                    className="p-3.5 rounded-2xl bg-white border border-zinc-200 flex items-center justify-between gap-3"
                                  >
                                    <div className="flex items-center gap-3 min-w-0">
                                      {t.photo_url ? (
                                        <img
                                          src={t.photo_url}
                                          alt={t.client_name}
                                          className="w-9 h-9 rounded-full object-cover border border-zinc-200 shrink-0"
                                        />
                                      ) : (
                                        <div className="w-9 h-9 rounded-full bg-zinc-100 border border-zinc-200 flex items-center justify-center text-[11px] font-extrabold text-zinc-600 shrink-0">
                                          {t.avatar_initials}
                                        </div>
                                      )}
                                      <div className="min-w-0">
                                        <div className="text-xs font-extrabold text-[#141519] truncate">
                                          {t.client_name}{' '}
                                          <span className="font-medium text-zinc-400">
                                            · {t.client_company || t.client_role}
                                          </span>
                                        </div>
                                        <div className="text-[11px] text-zinc-500 line-clamp-1 mt-0.5">
                                          “{t.quote}”
                                        </div>
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-1.5 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() => setEditingTestimonial({ ...t })}
                                        className="px-3 py-1 rounded-full bg-[#F4F6FA] text-xs font-bold cursor-pointer"
                                      >
                                        Edit
                                      </button>
                                      <button
                                        type="button"
                                        aria-label={`Delete testimonial by ${t.client_name}`}
                                        onClick={async () => {
                                          const ok = await deleteTestimonial(t.id);
                                          if (!ok) {
                                            notify(getLastError() || 'Could not delete testimonial', 'error');
                                            return;
                                          }
                                          notify('Testimonial deleted');
                                        }}
                                        className="p-1.5 rounded-full text-rose-500 hover:bg-rose-50 cursor-pointer"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* 7. PACKAGES SECTION FIELDS (Organized by Category) */}
                          {editingSection.section_type === 'packages' && (
                            <div className="space-y-4">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-extrabold text-[#141519]">
                                  Category-Specific Pricing Packages ({content.packages.length})
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingSection(null);
                                    setActiveTab('packages');
                                  }}
                                  className="text-xs font-extrabold text-blue-600 hover:underline cursor-pointer"
                                >
                                  Open Full Packages Manager →
                                </button>
                              </div>

                              {/* Category Pill Selector */}
                              <div className="flex flex-wrap items-center gap-1.5">
                                {packageCategoriesList.map((catName) => {
                                  const isSelected =
                                    packageCategoryFilter.toLowerCase() === catName.toLowerCase();
                                  return (
                                    <button
                                      key={catName}
                                      type="button"
                                      onClick={() => setPackageCategoryFilter(catName)}
                                      className={`px-3 py-1 rounded-full text-[11px] font-extrabold cursor-pointer transition-colors ${
                                        isSelected
                                          ? 'bg-[#141519] text-white'
                                          : 'bg-white border border-zinc-200 text-zinc-600 hover:bg-zinc-100'
                                      }`}
                                    >
                                      {catName} ({packageCountByCategory[catName.toLowerCase()] || 0})
                                    </button>
                                  );
                                })}
                              </div>

                              <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
                                {content.packages
                                  .filter(
                                    (pkg) =>
                                      packageCategoryFilter === 'ALL' ||
                                      (pkg.category || 'Commercial').toLowerCase() ===
                                        packageCategoryFilter.toLowerCase()
                                  )
                                  .sort((a, b) => a.order_index - b.order_index)
                                  .map((pkg) => (
                                    <div
                                      key={pkg.id}
                                      className="p-3.5 rounded-2xl bg-white border border-zinc-200 flex items-center justify-between gap-3"
                                    >
                                      <div>
                                        <div className="flex items-center gap-2">
                                          <span className="px-2 py-0.5 rounded-md bg-zinc-100 text-[11px] font-extrabold text-zinc-700">
                                            {pkg.category || 'Commercial'}
                                          </span>
                                          <span className="text-xs font-extrabold text-[#141519]">
                                            {pkg.name} — {content.settings.currency_symbol} {pkg.price}
                                          </span>
                                        </div>
                                        <div className="text-[11px] text-zinc-500 mt-0.5">
                                          {pkg.timeframe_label}
                                        </div>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingSection(null);
                                          setActiveTab('packages');
                                          setEditingPackage({ ...pkg });
                                          setPackageFeaturesText((pkg.features || []).join('\n'));
                                        }}
                                        className="px-3 py-1.5 rounded-full bg-[#F4F6FA] text-xs font-bold cursor-pointer shrink-0"
                                      >
                                        Edit Package
                                      </button>
                                    </div>
                                  ))}
                              </div>
                            </div>
                          )}

                          {/* 8. FAQ SECTION FIELDS (Headline + Questions) */}
                          {editingSection.section_type === 'faq' && (
                            <div className="space-y-4">
                              <div className="p-3.5 rounded-2xl bg-white border border-zinc-200 space-y-3">
                                <div className="text-xs font-extrabold text-[#141519]">
                                  FAQ Section Heading (Displays Immediately on Page Load)
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                  <div>
                                    <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                                      Headline Prefix
                                    </label>
                                    <input
                                      type="text"
                                      value={sectionDraftSettings.faq_headline_prefix ?? 'Have any'}
                                      onChange={(e) => {
                                        setSectionDraftSettings({
                                          ...sectionDraftSettings,
                                          faq_headline_prefix: e.target.value,
                                        });
                                        setSaveState('dirty');
                                      }}
                                      className="w-full px-3 py-1.5 rounded-xl bg-zinc-50 border border-zinc-200 text-xs font-bold"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                                      Highlighted Word
                                    </label>
                                    <input
                                      type="text"
                                      value={
                                        sectionDraftSettings.faq_headline_highlight ?? 'questions?'
                                      }
                                      onChange={(e) => {
                                        setSectionDraftSettings({
                                          ...sectionDraftSettings,
                                          faq_headline_highlight: e.target.value,
                                        });
                                        setSaveState('dirty');
                                      }}
                                      className="w-full px-3 py-1.5 rounded-xl bg-zinc-50 border border-zinc-200 text-xs font-bold"
                                    />
                                  </div>
                                </div>
                                <div>
                                  <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                                    Supporting Description
                                  </label>
                                  <input
                                    type="text"
                                    value={
                                      sectionDraftSettings.faq_subtitle ??
                                      'Direct answers on booking logistics, licensing rights, turnaround timelines, and how our production studio operates.'
                                    }
                                    onChange={(e) => {
                                      setSectionDraftSettings({
                                        ...sectionDraftSettings,
                                        faq_subtitle: e.target.value,
                                      });
                                      setSaveState('dirty');
                                    }}
                                    className="w-full px-3 py-1.5 rounded-xl bg-zinc-50 border border-zinc-200 text-xs"
                                  />
                                </div>
                              </div>

                              <div className="flex items-center justify-between">
                                <span className="text-xs font-extrabold text-[#141519]">
                                  Frequently Asked Questions ({content.faqs.length})
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditingFAQ({
                                      question: '',
                                      answer: '',
                                      order_index: content.faqs.length + 1,
                                      published: true,
                                    })
                                  }
                                  className="px-3 py-1.5 rounded-full bg-[#141519] text-white text-xs font-bold cursor-pointer"
                                >
                                  + Add Question
                                </button>
                              </div>
                              <div className="space-y-2.5 max-h-[280px] overflow-y-auto pr-1">
                                {content.faqs.map((faq) => (
                                  <div
                                    key={faq.id}
                                    className="p-3.5 rounded-2xl bg-white border border-zinc-200 flex items-center justify-between gap-3"
                                  >
                                    <div className="min-w-0">
                                      <div className="text-xs font-extrabold text-[#141519] truncate">
                                        {faq.question}
                                      </div>
                                      <div className="text-[11px] text-zinc-500 line-clamp-1">
                                        {faq.answer}
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-1.5 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() => setEditingFAQ({ ...faq })}
                                        className="px-3 py-1 rounded-full bg-[#F4F6FA] text-xs font-bold cursor-pointer"
                                      >
                                        Edit
                                      </button>
                                      <button
                                        type="button"
                                        aria-label={`Delete FAQ ${faq.question}`}
                                        onClick={async () => {
                                          const ok = await deleteFaq(faq.id);
                                          if (!ok) {
                                            notify(getLastError() || 'Could not delete FAQ', 'error');
                                            return;
                                          }
                                          notify('FAQ deleted');
                                        }}
                                        className="p-1.5 rounded-full text-rose-500 hover:bg-rose-50 cursor-pointer"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* 9. CONTACT CTA SECTION FIELDS */}
                          {(editingSection.section_type === 'contact' ||
                            editingSection.section_type === 'cta_banner') && (
                            <div className="space-y-4">
                              <div>
                                <label className="block text-xs font-extrabold text-[#141519] mb-1">
                                  CTA Headline
                                </label>
                                <input
                                  type="text"
                                  value={sectionDraftSettings.cta_banner_headline || ''}
                                  onChange={(e) => {
                                    setSectionDraftSettings({
                                      ...sectionDraftSettings,
                                      cta_banner_headline: e.target.value,
                                    });
                                    setSaveState('dirty');
                                  }}
                                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                                />
                              </div>

                              <div>
                                <label className="block text-xs font-extrabold text-[#141519] mb-1">
                                  Supporting Description
                                </label>
                                <textarea
                                  rows={2}
                                  value={
                                    sectionDraftSettings.cta_banner_subtext ||
                                    sectionDraftSettings.cta_banner_subheadline ||
                                    ''
                                  }
                                  onChange={(e) => {
                                    setSectionDraftSettings({
                                      ...sectionDraftSettings,
                                      cta_banner_subtext: e.target.value,
                                      cta_banner_subheadline: e.target.value,
                                    });
                                    setSaveState('dirty');
                                  }}
                                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                                />
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                  <label className="block text-xs font-extrabold text-[#141519] mb-1">
                                    Studio Email
                                  </label>
                                  <input
                                    type="email"
                                    value={sectionDraftSettings.contact_email}
                                    onChange={(e) => {
                                      setSectionDraftSettings({
                                        ...sectionDraftSettings,
                                        contact_email: e.target.value,
                                      });
                                      setSaveState('dirty');
                                    }}
                                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                                  />
                                </div>
                                <div>
                                  <label className="block text-xs font-extrabold text-[#141519] mb-1">
                                    Studio WhatsApp / Phone
                                  </label>
                                  <input
                                    type="text"
                                    value={sectionDraftSettings.contact_whatsapp}
                                    onChange={(e) => {
                                      setSectionDraftSettings({
                                        ...sectionDraftSettings,
                                        contact_whatsapp: e.target.value,
                                        whatsapp_number: e.target.value,
                                        chat_owner_whatsapp: e.target.value,
                                        contact_phone: e.target.value,
                                      });
                                      setSaveState('dirty');
                                    }}
                                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                                  />
                                </div>
                              </div>

                              <div>
                                <label className="block text-xs font-extrabold text-[#141519] mb-1">
                                  Studio Location / Address
                                </label>
                                <input
                                  type="text"
                                  value={sectionDraftSettings.contact_location_text}
                                  onChange={(e) => {
                                    setSectionDraftSettings({
                                      ...sectionDraftSettings,
                                      contact_location_text: e.target.value,
                                      location: e.target.value,
                                    });
                                    setSaveState('dirty');
                                  }}
                                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                                />
                              </div>
                            </div>
                          )}
                        </div>

                        {/* RIGHT PANEL: LIVE PREVIEW */}
                        <div className="lg:col-span-6 space-y-3 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-extrabold uppercase tracking-wider text-zinc-400">
                              Live Section Preview
                            </span>
                            <span className="text-[11px] font-bold text-zinc-400">
                              Updates as you type
                            </span>
                          </div>

                          <div className="rounded-3xl bg-[#090A08] text-white p-4 sm:p-6 lg:p-8 shadow-xl border border-zinc-900 overflow-hidden">
                            {!sectionDraftEnabled &&
                              editingSection.section_type !== 'header' &&
                              editingSection.section_type !== 'footer' && (
                                <div className="mb-4 px-3 py-1.5 rounded-xl bg-amber-500/20 border border-amber-400/30 text-amber-300 text-xs font-bold">
                                  Currently Hidden on Public Website
                                </div>
                              )}

                            {/* HEADER LIVE PREVIEW */}
                            {editingSection.section_type === 'header' && (
                              <div className="space-y-4">
                                {sectionDraftSettings.announcement_enabled &&
                                  sectionDraftSettings.announcement_text && (
                                    <div className="w-full rounded-xl bg-[#C5FF3D] text-[#090A08] px-3 py-1.5 text-center text-[11px] font-extrabold">
                                      {sectionDraftSettings.announcement_text}
                                    </div>
                                  )}
                                <div className="w-full p-4 rounded-2xl bg-[#151813] border border-white/10 space-y-3">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    {resolveBrandVisuals(sectionDraftSettings).headerLogoUrl ? (
                                      <img
                                        src={resolveBrandVisuals(sectionDraftSettings).headerLogoUrl}
                                        alt={sectionDraftSettings.brand_name}
                                        className="h-6 w-auto max-w-[120px] object-contain"
                                      />
                                    ) : (
                                      <span className="text-sm font-black tracking-tight text-white">
                                        {sectionDraftSettings.brand_name}
                                      </span>
                                    )}
                                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-400">
                                      {content.navigation
                                        .filter((n) => n.visibility !== false)
                                        .sort((a, b) => a.position - b.position)
                                        .map((n) => (
                                          <span
                                            key={n.id}
                                            className="px-2 py-0.5 rounded-full bg-white/5 text-zinc-300"
                                          >
                                            {n.label}
                                          </span>
                                        ))}
                                    </div>
                                  </div>
                                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-white/10">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      {sectionDraftSettings.navbar_show_availability === true &&
                                        sectionDraftSettings.availability_status && (
                                          <span className="px-2.5 py-1 rounded-full bg-[#20231E] border border-white/10 text-[11px] font-bold text-white uppercase inline-flex items-center gap-1.5">
                                            <span className="w-1.5 h-1.5 rounded-full bg-[#C5FF3D]" />
                                            {sectionDraftSettings.availability_status}
                                          </span>
                                        )}
                                      {sectionDraftSettings.navbar_show_guide_button === true && (
                                        <span className="px-2.5 py-1 rounded-full bg-[#20231E] border border-white/15 text-[11px] font-bold text-white">
                                          {sectionDraftSettings.navbar_guide_label || 'Pricing Guide'}
                                        </span>
                                      )}
                                    </div>
                                    <span className="px-3.5 py-1 rounded-full bg-[#C5FF3D] text-[#090A08] text-[11px] font-extrabold">
                                      {sectionDraftSettings.navbar_cta_label || 'Request a Quote'}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            )}

                            {/* FOOTER LIVE PREVIEW */}
                            {editingSection.section_type === 'footer' && (
                              <div className="space-y-5">
                                <div className="space-y-2 border-b border-white/10 pb-4">
                                  {resolveBrandVisuals(sectionDraftSettings).footerLogoUrl ? (
                                    <img
                                      src={resolveBrandVisuals(sectionDraftSettings).footerLogoUrl}
                                      alt={sectionDraftSettings.brand_name}
                                      className="h-7 w-auto max-w-[140px] object-contain"
                                    />
                                  ) : (
                                    <div className="text-lg font-black text-white">
                                      {sectionDraftSettings.brand_name}
                                    </div>
                                  )}
                                  <p className="text-xs text-zinc-400 max-w-md">
                                    {sectionDraftSettings.footer_tagline ||
                                      sectionDraftSettings.tagline ||
                                      sectionDraftSettings.hero_subtitle}
                                  </p>
                                  <div className="text-[11px] text-zinc-300 space-y-0.5 pt-1">
                                    <div>{sectionDraftSettings.contact_email}</div>
                                    <div>
                                      {sectionDraftSettings.contact_whatsapp} ·{' '}
                                      {sectionDraftSettings.contact_instagram}
                                    </div>
                                    <div className="text-zinc-500">
                                      {sectionDraftSettings.contact_location_text}
                                    </div>
                                  </div>
                                </div>
                                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-400">
                                  <span>
                                    © {new Date().getFullYear()} {sectionDraftSettings.brand_name}
                                    {sectionDraftSettings.footer_copyright_text
                                      ? ` · ${sectionDraftSettings.footer_copyright_text}`
                                      : ''}
                                  </span>
                                  <span>
                                    {sectionDraftSettings.footer_credit_text ||
                                      'All rights reserved'}
                                  </span>
                                </div>
                                {sectionDraftSettings.footer_show_watermark !== false && (
                                  <div className="text-3xl font-black uppercase tracking-tighter text-white/10 select-none">
                                    {(
                                      sectionDraftSettings.footer_watermark_text?.trim() ||
                                      sectionDraftSettings.brand_name
                                    ).toUpperCase()}
                                  </div>
                                )}
                              </div>
                            )}

                            {/* HERO LIVE PREVIEW WITH ARRANGED PICTURE CARDS & STAMP */}
                            {editingSection.section_type === 'hero' && (
                              <div className="space-y-5">
                                <h3 className="text-2xl sm:text-3xl font-black tracking-tight leading-tight">
                                  {sectionDraftSettings.hero_headline_prefix}{' '}
                                  <span className="text-[#C5FF3D]">
                                    {sectionDraftSettings.hero_headline_highlight}
                                  </span>
                                </h3>
                                <p className="text-xs text-zinc-300 leading-relaxed">
                                  {sectionDraftSettings.hero_subtitle}
                                </p>

                                {/* Portrait with Overlaid Stamp & Floating Cards */}
                                <div className="relative rounded-2xl overflow-hidden aspect-4/3 bg-zinc-900 border border-white/10">
                                  <img
                                    src={sectionDraftSettings.hero_image_url}
                                    alt="Hero Preview"
                                    className="w-full h-full object-cover object-top"
                                  />
                                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />

                                  {sectionDraftSettings.hero_show_stamp !== false && (
                                    <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-black/90 border border-white/15 text-[#C5FF3D] text-[11px] tracking-wider font-semibold uppercase">
                                      {sectionDraftSettings.hero_stamp_text ||
                                        'AVAILABLE FOR PROJECTS · 2026'}
                                    </div>
                                  )}

                                  {sectionDraftSettings.hero_show_floating_cards !== false && (
                                    <>
                                      {sectionDraftSettings.hero_show_card_1 === true && (
                                        <div className="absolute top-3 left-3 px-3 py-1.5 rounded-xl bg-[#151813]/95 border border-white/15 shadow-lg">
                                          <div className="text-[11px] font-extrabold text-white leading-none">
                                            {sectionDraftSettings.hero_card_1_title ??
                                              `${sectionDraftSettings.about_experience_years} years`}
                                          </div>
                                          <div className="text-[11px] text-zinc-400 mt-0.5">
                                            {sectionDraftSettings.hero_card_1_subtitle ?? 'of craft'}
                                          </div>
                                        </div>
                                      )}

                                      <div className="absolute bottom-12 right-3 px-3 py-1.5 rounded-xl bg-[#151813]/95 border border-white/15 shadow-lg">
                                        <div className="text-[11px] font-extrabold text-white leading-none">
                                          {sectionDraftSettings.hero_card_2_title ??
                                            `+${sectionDraftSettings.about_completed_projects} brands`}
                                        </div>
                                        <div className="text-[11px] text-zinc-400 mt-0.5">
                                          {sectionDraftSettings.hero_card_2_subtitle ??
                                            'delivered since 2018'}
                                        </div>
                                      </div>

                                      <div className="absolute bottom-3 left-3 px-3 py-1.5 rounded-xl bg-[#151813]/95 border border-white/15 shadow-lg">
                                        <div className="text-[11px] font-extrabold text-white leading-none">
                                          {sectionDraftSettings.hero_card_3_title ?? '5.0 · 62'}
                                        </div>
                                        <div className="text-[11px] text-zinc-400 mt-0.5">
                                          {sectionDraftSettings.hero_card_3_subtitle ??
                                            'client reviews'}
                                        </div>
                                      </div>
                                    </>
                                  )}
                                </div>

                                <div className="flex flex-wrap gap-3 pt-1">
                                  <span className="px-4 py-2 rounded-full bg-[#C5FF3D] text-[#090A08] text-xs font-extrabold">
                                    {sectionDraftSettings.hero_secondary_cta_text ||
                                      sectionDraftSettings.hero_cta_secondary_label ||
                                      'Explore Portfolio'}
                                  </span>
                                  <span className="px-4 py-2 rounded-full border border-white/25 text-white text-xs font-bold">
                                    {sectionDraftSettings.hero_primary_cta_text ||
                                      sectionDraftSettings.hero_cta_primary_label ||
                                      'Request a Quote'}
                                  </span>
                                </div>
                              </div>
                            )}

                            {/* ABOUT LIVE PREVIEW WITH PICTURE OVERLAY CARDS */}
                            {editingSection.section_type === 'about' && (
                              <div className="space-y-4">
                                <h3 className="text-xl font-bold font-display">
                                  {sectionDraftSettings.about_headline}
                                </h3>
                                <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                                  <div className="sm:col-span-5 relative">
                                    <img
                                      src={sectionDraftSettings.studio_image_url}
                                      alt="Portrait"
                                      className="w-full aspect-4/5 object-cover rounded-2xl bg-zinc-800"
                                    />
                                    {sectionDraftSettings.about_show_image_cards !== false && (
                                      <>
                                        <span className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full bg-black/85 text-white text-[11px] tracking-wider font-semibold uppercase">
                                          {sectionDraftSettings.about_image_badge_text ||
                                            'STUDIO'}
                                        </span>
                                        <div className="absolute bottom-2.5 right-2.5 p-2.5 rounded-xl bg-[#151813]/95 border border-white/15 shadow-xl max-w-[140px]">
                                          <div className="text-lg font-bold font-display text-[#C5FF3D] leading-none">
                                            0{sectionDraftSettings.about_experience_years}
                                          </div>
                                          <div className="text-[11px] text-zinc-400 leading-tight mt-1">
                                            {sectionDraftSettings.about_card_subtitle ||
                                              'years crafting visual stories for brands and clients'}
                                          </div>
                                        </div>
                                      </>
                                    )}
                                  </div>
                                  <div className="sm:col-span-7 space-y-3">
                                    <p className="text-xs text-zinc-300 leading-relaxed">
                                      {sectionDraftSettings.about_bio}
                                    </p>
                                    <div className="text-[11px] text-zinc-400">
                                      <strong className="text-white">
                                        {sectionDraftSettings.creator_name}
                                      </strong>{' '}
                                      —{' '}
                                      {sectionDraftSettings.about_signature_role ||
                                        'Photographer & Creative Director since 2018'}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            )}

                            {/* PROCESS LIVE PREVIEW (4-Step Aligned Row) */}
                            {(editingSection.section_type === 'process' ||
                              editingSection.section_type === 'workflow') && (
                              <div className="space-y-4">
                                <div className="text-sm font-black text-white">
                                  4-Step Production Process (Aligned Grid)
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                  {sectionDraftProcess.map((step, idx) => (
                                    <div
                                      key={step.id}
                                      className="p-4 rounded-2xl bg-[#151813] border border-white/10 flex flex-col justify-start"
                                    >
                                      <div className="flex items-center justify-between mb-2">
                                        <span className="text-xs font-extrabold text-[#C5FF3D]">
                                          {step.step_number || `0${idx + 1}`}
                                        </span>
                                        <span className="text-[11px] font-medium text-zinc-400">
                                          {step.timeframe}
                                        </span>
                                      </div>
                                      <div className="text-xs font-extrabold text-white min-h-[20px] flex items-center mb-1">
                                        {step.title}
                                      </div>
                                      <p className="text-[11px] text-zinc-400 leading-relaxed">
                                        {step.description}
                                      </p>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* PACKAGES LIVE PREVIEW (Category Selector + Packages) */}
                            {editingSection.section_type === 'packages' && (
                              <div className="space-y-4">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {packageCategoriesList.map((catName) => (
                                    <button
                                      key={catName}
                                      type="button"
                                      onClick={() => setPackageCategoryFilter(catName)}
                                      className={`px-3 py-1 rounded-full text-[11px] font-extrabold cursor-pointer ${
                                        packageCategoryFilter.toLowerCase() ===
                                        catName.toLowerCase()
                                          ? 'bg-[#C5FF3D] text-[#090A08]'
                                          : 'bg-white/10 text-zinc-300'
                                      }`}
                                    >
                                      {catName}
                                    </button>
                                  ))}
                                </div>
                                <div className="space-y-2.5">
                                  {content.packages
                                    .filter(
                                      (p) =>
                                        (p.category || 'Commercial').toLowerCase() ===
                                        (packageCategoryFilter === 'ALL'
                                          ? 'commercial'
                                          : packageCategoryFilter.toLowerCase())
                                    )
                                    .map((pkg) => (
                                      <div
                                        key={pkg.id}
                                        className="p-3.5 rounded-2xl bg-[#151813] border border-white/10 flex items-center justify-between"
                                      >
                                        <div>
                                          <div className="text-xs font-extrabold text-white">
                                            {pkg.name}
                                          </div>
                                        </div>
                                        <div className="text-sm font-black text-[#C5FF3D]">
                                          {content.settings.currency_symbol}
                                          {pkg.price.toLocaleString()}
                                        </div>
                                      </div>
                                    ))}
                                </div>
                              </div>
                            )}

                            {/* FAQ LIVE PREVIEW */}
                            {editingSection.section_type === 'faq' && (
                              <div className="space-y-4">
                                <h3 className="text-2xl font-black tracking-tight">
                                  {sectionDraftSettings.faq_headline_prefix || 'Have any'}{' '}
                                  <span className="text-[#C5FF3D]">
                                    {sectionDraftSettings.faq_headline_highlight || 'questions?'}
                                  </span>
                                </h3>
                                <p className="text-xs text-zinc-400">
                                  {sectionDraftSettings.faq_subtitle ||
                                    'Direct answers on booking logistics, licensing rights, turnaround timelines, and how our production studio operates.'}
                                </p>
                                <div className="space-y-2 pt-1">
                                  {content.faqs.slice(0, 4).map((faq, idx) => (
                                    <div
                                      key={faq.id}
                                      className="p-3 rounded-xl bg-[#151813] border border-white/10 text-xs font-bold text-white flex items-center justify-between"
                                    >
                                      <span>
                                        0{idx + 1} · {faq.question}
                                      </span>
                                      <span className="text-[#C5FF3D]">+</span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                            {(editingSection.section_type === 'contact' ||
                              editingSection.section_type === 'cta_banner') && (
                              <div className="space-y-4">
                                <h3 className="text-2xl font-black">
                                  {sectionDraftSettings.cta_banner_headline ||
                                    'Ready to create something extraordinary?'}
                                </h3>
                                <p className="text-xs text-zinc-300">
                                  {sectionDraftSettings.cta_banner_subtext ||
                                    sectionDraftSettings.cta_banner_subheadline}
                                </p>
                                <div className="p-4 rounded-2xl bg-white/5 space-y-1 text-xs">
                                  <div>Email: {sectionDraftSettings.contact_email}</div>
                                  <div>WhatsApp: {sectionDraftSettings.contact_whatsapp}</div>
                                  <div>Location: {sectionDraftSettings.contact_location_text}</div>
                                </div>
                              </div>
                            )}

                            {editingSection.section_type !== 'header' &&
                              editingSection.section_type !== 'footer' &&
                              editingSection.section_type !== 'hero' &&
                              editingSection.section_type !== 'about' &&
                              editingSection.section_type !== 'process' &&
                              editingSection.section_type !== 'workflow' &&
                              editingSection.section_type !== 'packages' &&
                              editingSection.section_type !== 'faq' &&
                              editingSection.section_type !== 'contact' &&
                              editingSection.section_type !== 'cta_banner' && (
                                <div className="space-y-3">
                                  <h3 className="text-xl font-black">
                                    {SECTION_TYPE_META[editingSection.section_type]?.title}
                                  </h3>
                                  <p className="text-xs text-zinc-400">
                                    {SECTION_TYPE_META[editingSection.section_type]?.subtitle}
                                  </p>
                                  <div className="p-4 rounded-2xl bg-white/5 text-xs text-zinc-300">
                                    Live section preview active. Click <strong>Publish</strong> to
                                    push updates to the public website.
                                  </div>
                                </div>
                              )}
                          </div>
                        </div>
                      </div>
                    </div>
                  )
                )}
              </div>
            )}

            {/* =========================================================
                3. PORTFOLIO SCREEN (PHASE 6: SIMPLIFIED PORTFOLIO + TWO-PANEL EDITOR)
               ========================================================= */}
            {activeTab === 'portfolio' && (
              <div className={editingProject ? '' : 'lg:h-full'}>
                {!editingProject ? (
                  <div className="lg:h-full flex flex-col lg:justify-between gap-3">
                    <div className="space-y-3">
                      {/* Compact Filter & View Bar (Single-row horizontal swipe on mobile) */}
                      <div className="flex items-center justify-between gap-3 pb-2.5 border-b border-zinc-100">
                        <div className="flex flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap items-center gap-1.5 min-w-0 flex-1 pr-1 sm:pr-0">
                          <button
                            type="button"
                            onClick={() => {
                              setPortfolioCategoryFilter('ALL');
                              setPortfolioPage(1);
                            }}
                            className={`shrink-0 whitespace-nowrap px-3 py-1.5 rounded-full text-[11px] font-extrabold cursor-pointer transition-colors ${
                              portfolioCategoryFilter === 'ALL'
                                ? 'bg-[#141519] text-white'
                                : 'bg-[#F4F6FA] text-zinc-600 hover:bg-zinc-200'
                            }`}
                          >
                            All ({content.portfolio.length})
                          </button>
                          {sortedCategories.map((cat) => (
                            <button
                              key={cat.id}
                              type="button"
                              onClick={() => {
                                setPortfolioCategoryFilter(cat.name);
                                setPortfolioPage(1);
                              }}
                              className={`shrink-0 whitespace-nowrap px-3 py-1.5 rounded-full text-[11px] font-extrabold cursor-pointer transition-colors ${
                                portfolioCategoryFilter.toLowerCase() === cat.name.toLowerCase()
                                  ? 'bg-[#141519] text-white'
                                  : 'bg-[#F4F6FA] text-zinc-600 hover:bg-zinc-200'
                              }`}
                            >
                              {cat.name} ({projectCountByCategory[cat.name.toLowerCase()] || 0})
                            </button>
                          ))}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setPortfolioViewMode('cards')}
                            className={`p-1.5 rounded-lg cursor-pointer ${
                              portfolioViewMode === 'cards'
                                ? 'bg-[#141519] text-white'
                                : 'bg-[#F4F6FA] text-zinc-600'
                            }`}
                            title="Card view"
                          >
                            <LayoutGrid className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPortfolioViewMode('table')}
                            className={`p-1.5 rounded-lg cursor-pointer ${
                              portfolioViewMode === 'table'
                                ? 'bg-[#141519] text-white'
                                : 'bg-[#F4F6FA] text-zinc-600'
                            }`}
                            title="Table view"
                          >
                            <ListIcon className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {paginatedPortfolioProjects.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-zinc-200 bg-[#F8FAFC] p-8 text-center space-y-3">
                          <p className="text-sm font-extrabold text-[#141519]">
                            No portfolio projects match this view
                          </p>
                          <p className="text-xs text-zinc-500">
                            Clear the active filter or add a new photography project.
                          </p>
                          <div className="flex items-center justify-center gap-2">
                            {portfolioCategoryFilter !== 'ALL' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setPortfolioCategoryFilter('ALL');
                                  setPortfolioPage(1);
                                }}
                                className="px-4 py-2 rounded-full bg-white border border-zinc-200 text-xs font-bold text-[#141519] cursor-pointer"
                              >
                                Show All Categories
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={openNewProjectEditor}
                              className="px-4 py-2 rounded-full bg-[#141519] text-white text-xs font-extrabold cursor-pointer"
                            >
                              New Project
                            </button>
                          </div>
                        </div>
                      ) : portfolioViewMode === 'cards' ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                          {paginatedPortfolioProjects.map((project: PortfolioItem) => (
                            <div
                              key={project.id}
                              className="rounded-2xl border border-zinc-200/80 bg-white overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col"
                            >
                              <div className="relative h-24 sm:h-28 bg-zinc-900 overflow-hidden shrink-0">
                                <img
                                  src={project.cover_image}
                                  alt={project.title}
                                  className="w-full h-full object-cover"
                                />
                                <div className="absolute top-2 left-2 flex items-center gap-1">
                                  <span className="px-2 py-0.5 rounded-full bg-black/75 backdrop-blur-md text-white text-[11px] font-extrabold">
                                    {project.category}
                                  </span>
                                  {project.featured && (
                                    <span className="px-2 py-0.5 rounded-full bg-[#C5FF3D] text-[#090A08] text-[11px] font-extrabold">
                                      Featured
                                    </span>
                                  )}
                                </div>
                                <div className="absolute top-2 right-2">
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
                                      project.published
                                        ? 'bg-emerald-500 text-white'
                                        : 'bg-zinc-800 text-zinc-300'
                                    }`}
                                  >
                                    {project.published ? 'Published' : 'Draft'}
                                  </span>
                                </div>
                              </div>

                              <div className="p-3 flex-1 flex flex-col justify-between gap-2.5">
                                <div className="min-w-0">
                                  <h3 className="text-xs sm:text-sm font-extrabold text-[#141519] truncate">
                                    {project.title}
                                  </h3>
                                  <p className="text-[11px] text-zinc-500 line-clamp-1 mt-0.5">
                                    {project.description || project.summary}
                                  </p>
                                </div>

                                <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-100">
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => openEditProjectEditor(project)}
                                      className="px-3 py-1 rounded-full bg-[#141519] text-white text-[11px] font-extrabold cursor-pointer"
                                    >
                                      Edit
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setPreviewProject(project)}
                                      className="px-2.5 py-1 rounded-full bg-[#F4F6FA] hover:bg-zinc-200 text-[11px] font-bold text-[#141519] cursor-pointer"
                                    >
                                      Preview
                                    </button>
                                  </div>

                                  {/* More Actions Dropdown */}
                                  <div className="relative">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setOpenProjectMenuId(
                                          openProjectMenuId === project.id ? null : project.id
                                        )
                                      }
                                      className="p-1 rounded-full hover:bg-zinc-100 text-zinc-500 cursor-pointer"
                                      aria-label="More project actions"
                                    >
                                      <MoreVertical className="w-4 h-4" />
                                    </button>

                                    {openProjectMenuId === project.id && (
                                      <div className="absolute right-0 bottom-full mb-1 w-44 bg-white rounded-2xl shadow-xl border border-zinc-200 p-1.5 z-30 text-xs font-bold">
                                        <button
                                          type="button"
                                          onClick={async () => {
                                            setOpenProjectMenuId(null);
                                            const ok = await updatePortfolioItem(project.id, {
                                              featured: !project.featured,
                                            });
                                            if (!ok) {
                                              notify(getLastError() || 'Could not update project', 'error');
                                              return;
                                            }
                                            notify(
                                              project.featured
                                                ? 'Removed from Featured'
                                                : 'Marked as Featured'
                                            );
                                          }}
                                          className="w-full text-left px-3 py-2 rounded-xl hover:bg-zinc-100 cursor-pointer"
                                        >
                                          {project.featured
                                            ? 'Remove Featured Badge'
                                            : 'Mark as Featured'}
                                        </button>
                                        <button
                                          type="button"
                                          onClick={async () => {
                                            setOpenProjectMenuId(null);
                                            const nextPub = !project.published;
                                            const ok = await updatePortfolioItem(project.id, {
                                              published: nextPub,
                                              status: nextPub ? 'published' : 'draft',
                                            });
                                            if (!ok) {
                                              notify(getLastError() || 'Could not update project status', 'error');
                                              return;
                                            }
                                            notify(
                                              nextPub ? 'Project published' : 'Project moved to draft'
                                            );
                                          }}
                                          className="w-full text-left px-3 py-2 rounded-xl hover:bg-zinc-100 cursor-pointer"
                                        >
                                          {project.published ? 'Unpublish to Draft' : 'Publish Live'}
                                        </button>
                                        <button
                                          type="button"
                                          onClick={async () => {
                                            setOpenProjectMenuId(null);
                                            const ok = await deletePortfolioItem(project.id);
                                            if (!ok) {
                                              notify(getLastError() || 'Could not delete project', 'error');
                                              return;
                                            }
                                            notify(`Deleted "${project.title}"`);
                                          }}
                                          className="w-full text-left px-3 py-2 rounded-xl hover:bg-rose-50 text-rose-600 cursor-pointer"
                                        >
                                          Delete Project
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        /* Compact Readable Table View */
                        <div className="overflow-x-auto">
                          <table className="w-full text-left border-collapse text-xs">
                            <thead>
                              <tr className="border-b border-zinc-200 text-zinc-400 font-bold">
                                <th className="py-2">Project</th>
                                <th className="py-2 hidden sm:table-cell">Category</th>
                                <th className="py-2 hidden sm:table-cell">Status</th>
                                <th className="py-2 text-right">Actions</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-zinc-100">
                              {paginatedPortfolioProjects.map((project: PortfolioItem) => (
                                <tr key={project.id} className="hover:bg-zinc-50">
                                  <td className="py-2 pr-2 sm:pr-4 max-w-0 sm:max-w-none w-full sm:w-auto">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                      <img
                                        src={project.cover_image}
                                        alt={project.title}
                                        className="w-9 h-9 rounded-xl object-cover shrink-0"
                                      />
                                      <div className="min-w-0 flex-1">
                                        <div className="font-extrabold text-[#141519] leading-tight truncate">
                                          {project.title}
                                        </div>
                                        <div className="text-[11px] text-zinc-400 truncate">
                                          {(project.gallery_images || []).length} gallery photos
                                          <span className="sm:hidden"> · {project.category}</span>
                                        </div>
                                      </div>
                                    </div>
                                  </td>
                                  <td className="py-2 pr-4 font-bold hidden sm:table-cell whitespace-nowrap">
                                    {project.category}
                                  </td>
                                  <td className="py-2 pr-4 hidden sm:table-cell whitespace-nowrap">
                                    <span
                                      className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
                                        project.published
                                          ? 'bg-emerald-50 text-emerald-700'
                                          : 'bg-zinc-100 text-zinc-500'
                                      }`}
                                    >
                                      {project.published ? 'Published' : 'Draft'}
                                    </span>
                                  </td>
                                  <td className="py-2 text-right whitespace-nowrap">
                                    <div className="inline-flex items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() => openEditProjectEditor(project)}
                                        className="px-2.5 py-1 rounded-full bg-[#141519] text-white font-bold text-[11px] cursor-pointer"
                                      >
                                        Edit
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setPreviewProject(project)}
                                        className="hidden sm:inline-block px-2.5 py-1 rounded-full bg-[#F4F6FA] text-[#141519] font-bold text-[11px] cursor-pointer"
                                      >
                                        Preview
                                      </button>
                                      <button
                                        type="button"
                                        onClick={async () => {
                                          const ok = await deletePortfolioItem(project.id);
                                          if (!ok) {
                                            notify(getLastError() || 'Could not delete project', 'error');
                                            return;
                                          }
                                          notify(`Deleted "${project.title}"`);
                                        }}
                                        className="px-2 py-1 rounded-full bg-rose-50 text-rose-600 font-bold text-[11px] cursor-pointer"
                                        title="Delete project"
                                      >
                                        <span className="hidden sm:inline">Delete</span>
                                        <Trash2 className="w-3.5 h-3.5 sm:hidden" />
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>

                    {/* Pagination Controls */}
                    {totalPortfolioPages > 1 && (
                      <div className="flex items-center justify-between pt-2.5 border-t border-zinc-100 shrink-0">
                        <span className="text-xs font-bold text-zinc-400">
                          Showing page {portfolioPagination.page} of {totalPortfolioPages}
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setPortfolioPage((p) => Math.max(1, p - 1))}
                            disabled={portfolioPagination.page <= 1}
                            className="px-3.5 py-1.5 rounded-full bg-[#F4F6FA] text-xs font-extrabold disabled:opacity-40 cursor-pointer"
                          >
                            Previous
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setPortfolioPage((p) => Math.min(totalPortfolioPages, p + 1))
                            }
                            disabled={portfolioPagination.page >= totalPortfolioPages}
                            className="px-3.5 py-1.5 rounded-full bg-[#141519] text-white text-xs font-extrabold disabled:opacity-40 cursor-pointer"
                          >
                            Next
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  /* =========================================================
                     PHASE 6: TWO-PANEL PROJECT EDITOR WITH DRAG-AND-DROP GALLERY
                     ========================================================= */
                  <div className="space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-zinc-100">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            if (projectDirty) {
                              setConfirmDiscardModal({
                                title: 'Discard Unsaved Project Changes?',
                                message: 'You have unsaved edits to this portfolio project. Close without saving?',
                                onConfirm: () => {
                                  setProjectDirty(false);
                                  setEditingProject(null);
                                  setConfirmDiscardModal(null);
                                },
                              });
                              return;
                            }
                            setEditingProject(null);
                          }}
                          className="shrink-0 whitespace-nowrap px-3.5 py-2 rounded-full bg-[#F4F6FA] hover:bg-zinc-200 text-xs font-extrabold text-[#141519] flex items-center gap-1.5 cursor-pointer"
                        >
                          <ChevronLeft className="w-4 h-4 shrink-0" />
                          <span>Back to Portfolio</span>
                        </button>
                        <h2 className="text-base font-extrabold text-[#141519] truncate">
                          {editingProject.id ? `Edit: ${editingProject.title}` : 'New Project'}
                        </h2>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                        {projectDirty && (
                          <span className="text-xs font-bold text-amber-600">Unsaved changes</span>
                        )}
                        <button
                          type="button"
                          onClick={() => handleSaveProject('draft')}
                          className="px-4 py-2 rounded-full bg-[#F4F6FA] hover:bg-zinc-200 text-xs font-extrabold text-[#141519] cursor-pointer"
                        >
                          Save Draft
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSaveProject('published')}
                          className="px-5 py-2 rounded-full bg-[#141519] hover:bg-zinc-800 text-white text-xs font-extrabold cursor-pointer"
                        >
                          Publish
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
                      {/* Left: Essential Project Fields */}
                      <div className="lg:col-span-7 space-y-4 bg-[#F8FAFC] p-4 sm:p-6 rounded-3xl border border-zinc-200/70 min-w-0">
                        <div>
                          <label className="block text-xs font-extrabold text-[#141519] mb-1.5">
                            Project Title
                          </label>
                          <input
                            type="text"
                            value={editingProject.title || ''}
                            onChange={(e) => {
                              setEditingProject({ ...editingProject, title: e.target.value });
                              setProjectDirty(true);
                            }}
                            placeholder="e.g. Vogue Autumn Campaign"
                            className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                          />
                        </div>

                        {/* Category Selector with Immediate Inline New Category Creation */}
                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <label className="text-xs font-extrabold text-[#141519]">
                              Category
                            </label>
                            <button
                              type="button"
                              onClick={() => setShowQuickNewCategory((s) => !s)}
                              className="text-[11px] font-extrabold text-blue-600 hover:underline cursor-pointer"
                            >
                              + New Category
                            </button>
                          </div>

                          {showQuickNewCategory && (
                            <div className="flex items-center gap-2 mb-2 p-2.5 rounded-xl bg-white border border-blue-200">
                              <input
                                type="text"
                                value={quickNewCategoryName}
                                onChange={(e) => setQuickNewCategoryName(e.target.value)}
                                placeholder="Category name (e.g. Bridal)"
                                className="flex-1 px-3 py-1.5 rounded-lg border border-zinc-200 text-xs"
                              />
                              <button
                                type="button"
                                onClick={async () => {
                                  const name = quickNewCategoryName.trim();
                                  if (!name) return;
                                  const res = await createCategory({ name, slug: slugify(name) });
                                  if (!res.ok) {
                                    notify(res.error || 'Could not create category', 'error');
                                    return;
                                  }
                                  setEditingProject({ ...editingProject, category: name });
                                  setQuickNewCategoryName('');
                                  setShowQuickNewCategory(false);
                                  setProjectDirty(true);
                                  notify(`Category "${name}" added and selected`);
                                }}
                                className="px-3 py-1.5 rounded-lg bg-[#141519] text-white text-xs font-bold cursor-pointer"
                              >
                                Add
                              </button>
                            </div>
                          )}

                          <select
                            value={editingProject.category || ''}
                            onChange={(e) => {
                              setEditingProject({ ...editingProject, category: e.target.value });
                              setProjectDirty(true);
                            }}
                            className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                          >
                            {sortedCategories.map((c) => (
                              <option key={c.id} value={c.name}>
                                {c.name}
                              </option>
                            ))}
                            {editingProject.category &&
                              !sortedCategories.some(
                                (c) =>
                                  c.name.toLowerCase() ===
                                  (editingProject.category || '').toLowerCase()
                              ) && (
                                <option value={editingProject.category}>
                                  {editingProject.category}
                                </option>
                              )}
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-extrabold text-[#141519] mb-1.5">
                            Description
                          </label>
                          <textarea
                            rows={3}
                            value={editingProject.description || ''}
                            onChange={(e) => {
                              setEditingProject({
                                ...editingProject,
                                description: e.target.value,
                                summary: e.target.value,
                              });
                              setProjectDirty(true);
                            }}
                            className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                          />
                        </div>

                        {/* Cover Image */}
                        <div>
                          <label className="block text-xs font-extrabold text-[#141519] mb-1.5">
                            Cover Image
                          </label>
                          <div className="flex items-center gap-2.5">
                            <input
                              type="text"
                              value={editingProject.cover_image || ''}
                              onChange={(e) => {
                                setEditingProject({
                                  ...editingProject,
                                  cover_image: e.target.value,
                                });
                                setProjectDirty(true);
                              }}
                              className="flex-1 px-3.5 py-2.5 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                            />
                            <label className="px-3.5 py-2.5 rounded-xl bg-[#141519] text-white text-xs font-extrabold cursor-pointer shrink-0 flex items-center gap-1.5">
                              <Upload className="w-3.5 h-3.5" />
                              <span>Upload</span>
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (file) {
                                    handleFileUploadToCallback(file, (url) => {
                                      setEditingProject((prev) =>
                                        prev ? { ...prev, cover_image: url } : prev
                                      );
                                      setProjectDirty(true);
                                      notify('Cover image uploaded');
                                    });
                                  }
                                  e.target.value = '';
                                }}
                              />
                            </label>
                          </div>
                        </div>

                        {/* Picture Overlay Badge / Metric Card (Optional) */}
                        <div>
                          <label className="block text-xs font-extrabold text-[#141519] mb-1.5">
                            Picture Overlay Card / Metric Badge (Optional)
                          </label>
                          <input
                            type="text"
                            value={editingProject.metrics_badge || ''}
                            onChange={(e) => {
                              setEditingProject({
                                ...editingProject,
                                metrics_badge: e.target.value,
                              });
                              setProjectDirty(true);
                            }}
                            placeholder="e.g. +38% online sales on relaunch (leave empty to hide card)"
                            className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                          />
                        </div>

                        {/* Gallery Photographs with Multi-File Batch Upload (50+ Photos) & Drag-and-Drop Reordering */}
                        <div className="space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <label className="text-xs font-extrabold text-[#141519] block">
                                Gallery Photographs ({(editingProject.gallery_images || []).length} /{' '}
                                {MAX_PROJECT_GALLERY_IMAGES}) — Drag to reorder
                              </label>
                              <p className="text-[11px] text-zinc-500">
                                Supports 50+ photographs per Selected Work project (multi-select upload or bulk URL paste).
                              </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <label className="px-3 py-1.5 rounded-full bg-[#141519] hover:bg-zinc-800 text-white text-[11px] font-extrabold cursor-pointer flex items-center gap-1.5 transition-colors">
                                <Upload className="w-3 h-3" />
                                <span>Upload Photos (Multi-Select)</span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  multiple
                                  data-testid="gallery-multi-upload-input"
                                  className="hidden"
                                  onChange={(e) => {
                                    if (e.target.files && e.target.files.length > 0) {
                                      void handleBatchGalleryUpload(e.target.files);
                                      e.target.value = '';
                                    }
                                  }}
                                />
                              </label>
                              <button
                                type="button"
                                onClick={() => setBulkUrlsOpen((prev) => !prev)}
                                className="px-3 py-1.5 rounded-full bg-zinc-200 hover:bg-zinc-300 text-[#141519] text-[11px] font-extrabold cursor-pointer transition-colors"
                              >
                                {bulkUrlsOpen ? 'Hide Bulk URLs' : 'Bulk Paste URLs'}
                              </button>
                              {(editingProject.gallery_images || []).length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingProject((prev) =>
                                      prev ? { ...prev, gallery_images: [] } : prev
                                    );
                                    setProjectDirty(true);
                                  }}
                                  className="px-2.5 py-1.5 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-600 text-[11px] font-extrabold cursor-pointer transition-colors"
                                >
                                  Clear All
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Drag-and-Drop Multi-Photo Upload Zone */}
                          <label
                            onDragOver={(e) => {
                              e.preventDefault();
                              if (!isGalleryDragging) setIsGalleryDragging(true);
                            }}
                            onDragLeave={() => setIsGalleryDragging(false)}
                            onDrop={(e) => {
                              e.preventDefault();
                              setIsGalleryDragging(false);
                              if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                                void handleBatchGalleryUpload(e.dataTransfer.files);
                              }
                            }}
                            className={`flex flex-col items-center justify-center gap-1.5 px-4 py-4 rounded-2xl border-2 border-dashed cursor-pointer transition-colors text-center ${
                              isGalleryDragging
                                ? 'border-[#141519] bg-[#C5FF3D]/15'
                                : 'border-zinc-300 bg-zinc-50 hover:border-zinc-400 hover:bg-zinc-100/70'
                            }`}
                          >
                            <Upload className="w-4 h-4 text-zinc-600" />
                            <span className="text-xs font-bold text-[#141519]">
                              Drop 1 to 50+ photographs here, or click to select multiple files at once
                            </span>
                            <span className="text-[11px] text-zinc-500">
                              JPG, PNG, WebP, AVIF · Automatically optimized for fast gallery loading
                            </span>
                            <input
                              type="file"
                              accept="image/*"
                              multiple
                              className="hidden"
                              onChange={(e) => {
                                if (e.target.files && e.target.files.length > 0) {
                                  void handleBatchGalleryUpload(e.target.files);
                                  e.target.value = '';
                                }
                              }}
                            />
                          </label>

                          {galleryUploadProgress && (
                            <div className="p-3 rounded-xl bg-zinc-900 text-white space-y-2">
                              <div className="flex items-center justify-between text-xs font-bold">
                                <span>
                                  Uploading photographs ({galleryUploadProgress.completed} /{' '}
                                  {galleryUploadProgress.total})...
                                </span>
                                <span className="text-[#C5FF3D] tabular-nums">
                                  {Math.round(
                                    (galleryUploadProgress.completed /
                                      Math.max(1, galleryUploadProgress.total)) *
                                      100
                                  )}
                                  %
                                </span>
                              </div>
                              <div className="h-1.5 rounded-full bg-white/15 overflow-hidden">
                                <div
                                  className="h-full bg-[#C5FF3D] transition-all duration-150"
                                  style={{
                                    width: `${Math.round(
                                      (galleryUploadProgress.completed /
                                        Math.max(1, galleryUploadProgress.total)) *
                                        100
                                    )}%`,
                                  }}
                                />
                              </div>
                            </div>
                          )}

                          {/* Single or Comma-Separated URL Quick Input */}
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={newGalleryUrl}
                              onChange={(e) => setNewGalleryUrl(e.target.value)}
                              placeholder="Or paste photograph URL(s)..."
                              className="flex-1 px-3 py-2 rounded-xl bg-white border border-zinc-200 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const parsed = parseBulkImageUrls(newGalleryUrl);
                                if (parsed.length === 0) return;
                                setEditingProject((prev) =>
                                  prev
                                    ? {
                                        ...prev,
                                        gallery_images: mergeGalleryImages(
                                          prev.gallery_images,
                                          parsed
                                        ),
                                      }
                                    : prev
                                );
                                setNewGalleryUrl('');
                                setProjectDirty(true);
                                notify(
                                  `Added ${parsed.length} photo${parsed.length === 1 ? '' : 's'} to gallery`
                                );
                              }}
                              className="px-3.5 py-2 rounded-xl bg-zinc-200 hover:bg-zinc-300 text-xs font-extrabold cursor-pointer"
                            >
                              Add Photo
                            </button>
                          </div>

                          {/* Expandable Bulk Paste 50+ URLs Box */}
                          {bulkUrlsOpen && (
                            <div className="p-3 rounded-2xl bg-zinc-50 border border-zinc-200 space-y-2">
                              <label className="text-[11px] font-bold text-zinc-700 block">
                                Paste multiple image URLs (one per line or comma-separated — add 50+ at once)
                              </label>
                              <textarea
                                rows={4}
                                value={bulkUrlsText}
                                onChange={(e) => setBulkUrlsText(e.target.value)}
                                placeholder={'https://example.com/photo-1.jpg\nhttps://example.com/photo-2.jpg\nhttps://example.com/photo-3.jpg'}
                                data-testid="gallery-bulk-urls-textarea"
                                className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-200 text-xs font-mono"
                              />
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] text-zinc-500">
                                  {parseBulkImageUrls(bulkUrlsText).length} valid URL(s) detected
                                </span>
                                <button
                                  type="button"
                                  data-testid="gallery-bulk-urls-add"
                                  onClick={() => {
                                    const parsed = parseBulkImageUrls(bulkUrlsText);
                                    if (parsed.length === 0) {
                                      notify('No valid image URLs found.', 'error');
                                      return;
                                    }
                                    setEditingProject((prev) =>
                                      prev
                                        ? {
                                            ...prev,
                                            gallery_images: mergeGalleryImages(
                                              prev.gallery_images,
                                              parsed
                                            ),
                                          }
                                        : prev
                                    );
                                    setBulkUrlsText('');
                                    setBulkUrlsOpen(false);
                                    setProjectDirty(true);
                                    notify(`Added ${parsed.length} photographs to gallery`);
                                  }}
                                  className="px-3.5 py-1.5 rounded-xl bg-[#141519] text-white text-xs font-extrabold cursor-pointer"
                                >
                                  Add All URLs
                                </button>
                              </div>
                            </div>
                          )}

                          {/* Scrollable 4-Column Thumbnail Grid for 50-200+ Photos */}
                          <div className="max-h-[420px] overflow-y-auto pr-1">
                            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 pt-1">
                              {(editingProject.gallery_images || []).map(
                                (imgUrl: string, idx: number) => (
                                  <div
                                    key={`${idx}-${imgUrl.slice(-24)}`}
                                    draggable
                                    onDragStart={() => setDraggedPhotoIdx(idx)}
                                    onDragOver={(e) => e.preventDefault()}
                                    onDrop={() => handleProjectPhotoDrop(idx)}
                                    className="group relative rounded-xl overflow-hidden border border-zinc-200 bg-white aspect-4/3 cursor-grab active:cursor-grabbing"
                                  >
                                    <img
                                      src={imgUrl}
                                      alt={`Gallery ${idx + 1}`}
                                      loading="lazy"
                                      decoding="async"
                                      className="w-full h-full object-cover"
                                    />
                                    <div className="absolute inset-x-0 bottom-0 p-1 bg-black/75 flex items-center justify-between text-white">
                                      <span className="text-[10px] font-bold px-1 tabular-nums">
                                        #{idx + 1}
                                      </span>
                                      <div className="flex items-center gap-0.5">
                                        <button
                                          type="button"
                                          onClick={() => handleMoveProjectPhoto(idx, -1)}
                                          disabled={idx === 0}
                                          aria-label={`Move photo ${idx + 1} left`}
                                          className="p-1 hover:bg-white/20 rounded disabled:opacity-30 cursor-pointer"
                                        >
                                          <ChevronLeft className="w-3 h-3" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleMoveProjectPhoto(idx, 1)}
                                          disabled={
                                            idx === (editingProject.gallery_images || []).length - 1
                                          }
                                          aria-label={`Move photo ${idx + 1} right`}
                                          className="p-1 hover:bg-white/20 rounded disabled:opacity-30 cursor-pointer"
                                        >
                                          <ChevronRight className="w-3 h-3" />
                                        </button>
                                        <button
                                          type="button"
                                          aria-label={`Remove photo ${idx + 1}`}
                                          onClick={() => {
                                            setEditingProject((prev) => {
                                              if (!prev) return prev;
                                              const next = (prev.gallery_images || []).filter(
                                                (_: string, i: number) => i !== idx
                                              );
                                              return { ...prev, gallery_images: next };
                                            });
                                            setProjectDirty(true);
                                          }}
                                          className="p-1 hover:bg-rose-500 rounded cursor-pointer"
                                        >
                                          <Trash2 className="w-3 h-3" />
                                        </button>
                                      </div>
                                    </div>
                                  </div>
                                )
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Featured & Publication Status Toggles */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingProject({
                                ...editingProject,
                                featured: !editingProject.featured,
                              });
                              setProjectDirty(true);
                            }}
                            className={`p-3.5 rounded-2xl border text-left cursor-pointer transition-all ${
                              editingProject.featured
                                ? 'bg-amber-50 border-amber-300 text-amber-900'
                                : 'bg-white border-zinc-200 text-zinc-700'
                            }`}
                          >
                            <div className="text-xs font-extrabold">
                              {editingProject.featured ? '★ Featured Project' : 'Standard Project'}
                            </div>
                            <div className="text-[11px] opacity-75">
                              Highlight in Homepage Featured Portfolio
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              const nextPub = !editingProject.published;
                              setEditingProject({
                                ...editingProject,
                                published: nextPub,
                                status: nextPub ? 'published' : 'draft',
                              });
                              setProjectDirty(true);
                            }}
                            className={`p-3.5 rounded-2xl border text-left cursor-pointer transition-all ${
                              editingProject.published
                                ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                                : 'bg-white border-zinc-200 text-zinc-700'
                            }`}
                          >
                            <div className="text-xs font-extrabold">
                              {editingProject.published ? 'Published' : 'Draft Mode'}
                            </div>
                            <div className="text-[11px] opacity-75">
                              {editingProject.published
                                ? 'Visible on public portfolio'
                                : 'Hidden from public visitors'}
                            </div>
                          </button>
                        </div>

                        {/* Progressive Disclosure: Advanced Settings */}
                        <div className="pt-3 border-t border-zinc-200">
                          <button
                            type="button"
                            onClick={() => setProjectAdvancedOpen((o) => !o)}
                            className="w-full flex items-center justify-between py-1.5 text-xs font-extrabold text-zinc-500 hover:text-[#141519] cursor-pointer"
                          >
                            <span>Advanced Settings (SEO, Client, Year, Slug)</span>
                            <ChevronDown
                              className={`w-4 h-4 transition-transform ${
                                projectAdvancedOpen ? 'rotate-180' : ''
                              }`}
                            />
                          </button>

                          {projectAdvancedOpen && (
                            <div className="pt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div>
                                <label className="block text-[11px] font-bold text-zinc-500 mb-1">
                                  URL Slug
                                </label>
                                <input
                                  type="text"
                                  value={
                                    editingProject.slug || slugify(editingProject.title || '')
                                  }
                                  onChange={(e) => {
                                    setEditingProject({ ...editingProject, slug: e.target.value });
                                    setProjectDirty(true);
                                  }}
                                  className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-200 text-xs"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] font-bold text-zinc-500 mb-1">
                                  Client Name
                                </label>
                                <input
                                  type="text"
                                  value={editingProject.client || ''}
                                  onChange={(e) => {
                                    setEditingProject({
                                      ...editingProject,
                                      client: e.target.value,
                                    });
                                    setProjectDirty(true);
                                  }}
                                  className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-200 text-xs"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] font-bold text-zinc-500 mb-1">
                                  Year
                                </label>
                                <input
                                  type="number"
                                  value={editingProject.year || new Date().getFullYear()}
                                  onChange={(e) => {
                                    setEditingProject({
                                      ...editingProject,
                                      year: Number(e.target.value) || new Date().getFullYear(),
                                    });
                                    setProjectDirty(true);
                                  }}
                                  className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-200 text-xs"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] font-bold text-zinc-500 mb-1">
                                  SEO Title Override
                                </label>
                                <input
                                  type="text"
                                  value={editingProject.seo_title || ''}
                                  onChange={(e) => {
                                    setEditingProject({
                                      ...editingProject,
                                      seo_title: e.target.value,
                                    });
                                    setProjectDirty(true);
                                  }}
                                  className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-200 text-xs"
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Right: Live Project Preview */}
                      <div className="lg:col-span-5 space-y-3">
                        <span className="text-xs font-extrabold uppercase tracking-wider text-zinc-400">
                          Live Project Card Preview
                        </span>
                        <div className="rounded-3xl bg-[#090A08] text-white p-6 space-y-4 shadow-xl">
                          <div className="relative aspect-4/3 rounded-2xl overflow-hidden bg-zinc-900">
                            <img
                              src={
                                editingProject.cover_image || '/assets/studio/case-marete.svg'
                              }
                              alt={editingProject.title || 'Preview'}
                              className="w-full h-full object-cover"
                            />
                            <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-black/80 text-[#C5FF3D] text-[11px] font-extrabold uppercase">
                              {editingProject.category || 'Category'}
                            </span>
                            {editingProject.metrics_badge && (
                              <span className="absolute bottom-3 left-3 px-3 py-1 rounded-full bg-black/85 border border-white/15 text-[#C5FF3D] text-[11px] font-extrabold">
                                {editingProject.metrics_badge}
                              </span>
                            )}
                          </div>
                          <div>
                            <h3 className="text-lg font-black">
                              {editingProject.title || 'Untitled Photography Project'}
                            </h3>
                            <p className="text-xs text-zinc-400 mt-1">
                              {editingProject.description ||
                                'Add a description to tell the story behind this shoot.'}
                            </p>
                          </div>
                          {(editingProject.gallery_images || []).length > 0 && (
                            <div className="space-y-2 pt-2">
                              <div className="flex items-center justify-between text-[11px] text-zinc-400">
                                <span>Gallery Preview</span>
                                <span className="text-[#C5FF3D] font-bold tabular-nums">
                                  {(editingProject.gallery_images || []).length} photos
                                </span>
                              </div>
                              <div className="grid grid-cols-4 gap-2">
                                {(editingProject.gallery_images || [])
                                  .slice(0, 7)
                                  .map((img: string, i: number) => (
                                    <img
                                      key={i}
                                      src={img}
                                      alt=""
                                      loading="lazy"
                                      className="w-full aspect-square object-cover rounded-xl"
                                    />
                                  ))}
                                {(editingProject.gallery_images || []).length > 7 && (
                                  <div className="w-full aspect-square rounded-xl bg-white/10 border border-white/15 flex items-center justify-center text-xs font-extrabold text-[#C5FF3D] tabular-nums">
                                    +{(editingProject.gallery_images || []).length - 7}
                                  </div>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* =========================================================
                4. CATEGORIES SCREEN (PHASE 5: COMPLETE CATEGORY MANAGEMENT)
               ========================================================= */}
            {activeTab === 'categories' && (
              <div className="lg:h-full flex flex-col lg:justify-between gap-3">
                <div className="grid grid-cols-1 gap-2.5">
                  {categoriesPagination.items.map((cat, localIdx) => {
                    const idx = categoriesPagination.startIndex + localIdx;
                    const count = projectCountByCategory[cat.name.toLowerCase()] || 0;
                    return (
                      <div
                        key={cat.id}
                        className="px-4 py-2.5 rounded-2xl border border-zinc-200/90 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleMoveCategory(idx, -1)}
                              disabled={idx === 0}
                              className="p-1 rounded hover:bg-zinc-100 text-zinc-400 hover:text-zinc-800 disabled:opacity-25 cursor-pointer"
                              title="Move category up"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-6 h-6 rounded-lg bg-[#F4F6FA] text-[11px] font-extrabold flex items-center justify-center">
                              {idx + 1}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleMoveCategory(idx, 1)}
                              disabled={idx === sortedCategories.length - 1}
                              className="p-1 rounded hover:bg-zinc-100 text-zinc-400 hover:text-zinc-800 disabled:opacity-25 cursor-pointer"
                              title="Move category down"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {cat.cover_image ? (
                            <img
                              src={cat.cover_image}
                              alt={cat.name}
                              className="w-10 h-10 rounded-xl object-cover border border-zinc-200 shrink-0"
                            />
                          ) : null}

                          <div className="min-w-0">
                            <div className="flex items-center gap-2.5 flex-wrap">
                              <h3 className="text-xs sm:text-sm font-extrabold text-[#141519]">
                                {cat.name}
                              </h3>
                              <span
                                className={`inline-flex items-center gap-1.5 text-[11px] font-bold ${
                                  cat.visibility ? 'text-emerald-700' : 'text-zinc-400'
                                }`}
                              >
                                <span
                                  className={`w-1.5 h-1.5 rounded-full ${
                                    cat.visibility ? 'bg-emerald-500' : 'bg-zinc-400'
                                  }`}
                                />
                                {cat.visibility ? 'Active' : 'Paused'}
                              </span>
                            </div>
                            <p className="text-[11px] font-mono text-zinc-500 mt-0.5 truncate">
                              /{cat.slug} · {count} {count === 1 ? 'project' : 'projects'}
                            </p>
                            {cat.description && (
                              <p className="text-[11px] text-zinc-500 mt-0.5 line-clamp-1">
                                {cat.description}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center flex-wrap gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setAssigningCategoryProjects(cat)}
                            className="px-2.5 py-1.5 rounded-full bg-[#F4F6FA] hover:bg-zinc-200 text-[11px] font-bold text-[#141519] cursor-pointer"
                          >
                            Assign Projects
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              const res = await updateCategory(cat.id, { visibility: !cat.visibility });
                              if (!res.ok) {
                                notify(res.error || 'Could not update category visibility', 'error');
                                return;
                              }
                              notify(
                                `Category "${cat.name}" ${
                                  !cat.visibility ? 'enabled' : 'disabled'
                                }`
                              );
                            }}
                            className="px-2.5 py-1.5 rounded-full bg-[#F4F6FA] hover:bg-zinc-200 text-[11px] font-bold text-zinc-700 cursor-pointer"
                          >
                            {cat.visibility ? 'Disable' : 'Enable'}
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditCategory(cat)}
                            className="px-3 py-1.5 rounded-full bg-[#141519] text-white text-[11px] font-extrabold cursor-pointer"
                          >
                            Edit / Rename
                          </button>
                          <button
                            type="button"
                            onClick={() => initiateDeleteCategory(cat)}
                            className="p-1.5 rounded-full text-rose-600 hover:bg-rose-50 cursor-pointer"
                            title="Delete category"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {categoriesPagination.totalPages > 1 && (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2.5 border-t border-zinc-100 shrink-0">
                    <span className="text-xs font-bold text-zinc-400">
                      Showing categories {categoriesPagination.startIndex + 1}–
                      {categoriesPagination.endIndex} of {categoriesPagination.totalItems}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setCategoriesPage((p) => Math.max(1, p - 1))}
                        disabled={categoriesPagination.page <= 1}
                        className="px-3.5 py-1.5 rounded-full bg-[#F4F6FA] text-xs font-extrabold disabled:opacity-40 cursor-pointer"
                      >
                        Previous
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setCategoriesPage((p) =>
                            Math.min(categoriesPagination.totalPages, p + 1)
                          )
                        }
                        disabled={categoriesPagination.page >= categoriesPagination.totalPages}
                        className="px-3.5 py-1.5 rounded-full bg-[#141519] text-white text-xs font-extrabold disabled:opacity-40 cursor-pointer"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* =========================================================
                5. PACKAGES SCREEN (Category-Specific Pricing & Two-Panel Editor)
               ========================================================= */}
            {activeTab === 'packages' && (
              <div className={editingPackage ? '' : 'lg:h-full'}>
                {!editingPackage ? (
                  <div className="lg:h-full flex flex-col lg:justify-between gap-3">
                    <div className="space-y-3">
                      {/* Category Filter Bar (Swipeable single row on mobile) */}
                      <div className="pb-2.5 border-b border-zinc-100">
                        <div className="flex flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap items-center gap-1.5 -mx-1 px-1 sm:mx-0 sm:px-0">
                          {packageCategoriesList.map((catName) => {
                            const isSelected =
                              packageCategoryFilter.toLowerCase() === catName.toLowerCase();
                            return (
                              <button
                                key={catName}
                                type="button"
                                onClick={() => {
                                  setPackageCategoryFilter(catName);
                                  setPackagesPage(1);
                                }}
                                className={`shrink-0 whitespace-nowrap px-3 py-1.5 rounded-full text-[11px] font-extrabold cursor-pointer transition-colors ${
                                  isSelected
                                    ? 'bg-[#141519] text-white shadow-xs'
                                    : 'bg-[#F4F6FA] text-zinc-600 hover:bg-zinc-200'
                                }`}
                              >
                                {catName} ({packageCountByCategory[catName.toLowerCase()] || 0})
                              </button>
                            );
                          })}
                          <button
                            type="button"
                            onClick={() => {
                              setPackageCategoryFilter('ALL');
                              setPackagesPage(1);
                            }}
                            className={`shrink-0 whitespace-nowrap px-3 py-1.5 rounded-full text-[11px] font-extrabold cursor-pointer transition-colors ${
                              packageCategoryFilter === 'ALL'
                                ? 'bg-[#141519] text-white shadow-xs'
                                : 'bg-[#F4F6FA] text-zinc-600 hover:bg-zinc-200'
                            }`}
                          >
                            All ({content.packages.length})
                          </button>
                        </div>
                      </div>

                      {packagesPagination.items.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-zinc-200 bg-[#F8FAFC] p-8 text-center space-y-2.5">
                          <p className="text-sm font-extrabold text-[#141519]">
                            No packages configured in this category
                          </p>
                          <p className="text-xs text-zinc-500">
                            Switch to another category or create a new pricing tier.
                          </p>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          {packagesPagination.items.map((pkg) => (
                            <div
                              key={pkg.id}
                              className="rounded-2xl border border-zinc-200 p-4 sm:p-5 flex flex-col justify-between bg-white shadow-xs"
                            >
                              <div className="space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 truncate">
                                    {pkg.category || 'Commercial'}
                                  </span>
                                  {pkg.is_popular && (
                                    <span className="px-2 py-0.5 rounded-full bg-[#C5FF3D]/30 text-[#141519] text-[11px] font-extrabold shrink-0">
                                      Popular
                                    </span>
                                  )}
                                </div>
                                <h3 className="text-base font-extrabold text-[#141519] leading-tight">
                                  {pkg.name}
                                </h3>
                                <div className="text-xl font-black text-[#141519] tabular-nums">
                                  {content.settings.currency_symbol}
                                  {pkg.price.toLocaleString()}
                                </div>
                                <p className="text-[11px] text-zinc-500 line-clamp-2">{pkg.subtitle}</p>
                                <ul className="space-y-1 pt-1.5">
                                  {(pkg.features || []).slice(0, 5).map((f, i) => (
                                    <li
                                      key={i}
                                      className="text-[11px] text-zinc-600 flex items-start gap-1.5"
                                    >
                                      <Check className="w-3 h-3 text-emerald-600 shrink-0 mt-0.5" />
                                      <span className="line-clamp-1">{f}</span>
                                    </li>
                                  ))}
                                  {(pkg.features || []).length > 5 && (
                                    <li className="text-[11px] font-bold text-zinc-400 pl-4">
                                      +{(pkg.features || []).length - 5} more deliverables
                                    </li>
                                  )}
                                </ul>
                              </div>

                            <div className="flex items-center justify-between pt-3.5 mt-3.5 border-t border-zinc-100">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingPackage({
                                    ...pkg,
                                    category: pkg.category || 'Commercial',
                                  });
                                  setPackageFeaturesText((pkg.features || []).join('\n'));
                                  setPackageDirty(false);
                                }}
                                className="px-3.5 py-1.5 rounded-full bg-[#141519] text-white text-[11px] font-extrabold cursor-pointer"
                              >
                                Edit Package
                              </button>
                              <button
                                type="button"
                                aria-label={`Delete package ${pkg.name}`}
                                onClick={async () => {
                                  const ok = await deletePackage(pkg.id);
                                  if (!ok) {
                                    notify(getLastError() || 'Could not delete package', 'error');
                                    return;
                                  }
                                  notify(`Package "${pkg.name}" deleted`);
                                }}
                                className="p-1.5 rounded-full text-rose-500 hover:bg-rose-50 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                        </div>
                      )}
                    </div>

                    {packagesPagination.totalPages > 1 && (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2.5 border-t border-zinc-100 shrink-0">
                        <span className="text-xs font-bold text-zinc-400">
                          Showing packages {packagesPagination.startIndex + 1}–
                          {packagesPagination.endIndex} of {packagesPagination.totalItems} (Page{' '}
                          {packagesPagination.page} of {packagesPagination.totalPages})
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setPackagesPage((p) => Math.max(1, p - 1))}
                            disabled={packagesPagination.page <= 1}
                            className="px-3.5 py-1.5 rounded-full bg-[#F4F6FA] text-xs font-extrabold disabled:opacity-40 cursor-pointer"
                          >
                            Previous
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setPackagesPage((p) =>
                                Math.min(packagesPagination.totalPages, p + 1)
                              )
                            }
                            disabled={packagesPagination.page >= packagesPagination.totalPages}
                            className="px-3.5 py-1.5 rounded-full bg-[#141519] text-white text-xs font-extrabold disabled:opacity-40 cursor-pointer"
                          >
                            Next
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  /* Two-Panel Package Editor */
                  <div className="space-y-6">
                    <div className="flex items-center justify-between pb-4 border-b border-zinc-100">
                      <button
                        type="button"
                        onClick={() => {
                          if (packageDirty) {
                            setConfirmDiscardModal({
                              title: 'Discard Unsaved Package Changes?',
                              message: 'You have unsaved edits to this photography package. Close without saving?',
                              onConfirm: () => {
                                setPackageDirty(false);
                                setEditingPackage(null);
                                setConfirmDiscardModal(null);
                              },
                            });
                            return;
                          }
                          setEditingPackage(null);
                        }}
                        className="shrink-0 whitespace-nowrap px-3.5 py-2 rounded-full bg-[#F4F6FA] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                      >
                        <ChevronLeft className="w-4 h-4 shrink-0" />
                        <span>Back to Packages</span>
                      </button>
                      <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                        {packageDirty && (
                          <span className="text-xs font-bold text-amber-600">Unsaved changes</span>
                        )}
                        <button
                          type="button"
                          onClick={async () => {
                            if (!editingPackage.name?.trim()) {
                              notify('Package name is required', 'error');
                              return;
                            }
                            const features = packageFeaturesText
                              .split('\n')
                              .map((s) => s.trim())
                              .filter(Boolean);
                            const payload = {
                              ...editingPackage,
                              name: editingPackage.name.trim(),
                              category: editingPackage.category || 'Commercial',
                              features,
                            };
                            const ok = editingPackage.id
                              ? await updatePackage(editingPackage.id, payload)
                              : await createPackage(payload);
                            if (!ok) {
                              notify(getLastError() || 'Could not save package', 'error');
                              return;
                            }
                            setPackageDirty(false);
                            setEditingPackage(null);
                            notify('Photography package published');
                          }}
                          className="px-5 py-2 rounded-full bg-[#141519] text-white text-xs font-extrabold cursor-pointer"
                        >
                          Publish Package
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">
                      <div className="lg:col-span-7 space-y-4 bg-[#F8FAFC] p-4 sm:p-6 rounded-3xl border border-zinc-200/70 min-w-0">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label className="block text-xs font-extrabold mb-1">
                              Photography Category
                            </label>
                            <select
                              value={editingPackage.category || 'Commercial'}
                              onChange={(e) => {
                                setEditingPackage({
                                  ...editingPackage,
                                  category: e.target.value,
                                });
                                setPackageDirty(true);
                              }}
                              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                            >
                              {packageCategoriesList.map((catName) => (
                                <option key={catName} value={catName}>
                                  {catName}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs font-extrabold mb-1">
                              Package Name
                            </label>
                            <input
                              type="text"
                              value={editingPackage.name || ''}
                              onChange={(e) => {
                                setEditingPackage({ ...editingPackage, name: e.target.value });
                                setPackageDirty(true);
                              }}
                              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-extrabold mb-1">
                              Price ({content.settings.currency_symbol})
                            </label>
                            <input
                              type="number"
                              value={editingPackage.price || 0}
                              onChange={(e) => {
                                setEditingPackage({
                                  ...editingPackage,
                                  price: Number(e.target.value) || 0,
                                });
                                setPackageDirty(true);
                              }}
                              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-extrabold mb-1">
                              Session Duration / Timeframe
                            </label>
                            <input
                              type="text"
                              value={editingPackage.timeframe_label || ''}
                              onChange={(e) => {
                                setEditingPackage({
                                  ...editingPackage,
                                  timeframe_label: e.target.value,
                                });
                                setPackageDirty(true);
                              }}
                              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-extrabold mb-1">
                              Installments / Payment Note
                            </label>
                            <input
                              type="text"
                              value={editingPackage.installments_label || ''}
                              onChange={(e) => {
                                setEditingPackage({
                                  ...editingPackage,
                                  installments_label: e.target.value,
                                });
                                setPackageDirty(true);
                              }}
                              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                            />
                          </div>
                        </div>

                        <div className="flex items-center justify-between p-3.5 rounded-2xl bg-white border border-zinc-200">
                          <div>
                            <div className="text-xs font-extrabold text-[#141519]">
                              Highlight as Most Popular Tier
                            </div>
                            <div className="text-[11px] text-zinc-500">
                              Displays the lime "Most Popular" badge on this category's card
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingPackage({
                                ...editingPackage,
                                is_popular: !editingPackage.is_popular,
                              });
                              setPackageDirty(true);
                            }}
                            className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold cursor-pointer ${
                              editingPackage.is_popular
                                ? 'bg-emerald-600 text-white'
                                : 'bg-zinc-200 text-zinc-700'
                            }`}
                          >
                            {editingPackage.is_popular ? 'Popular Tier' : 'Standard Tier'}
                          </button>
                        </div>

                        <div>
                          <label className="block text-xs font-extrabold mb-1">Subtitle</label>
                          <input
                            type="text"
                            value={editingPackage.subtitle || ''}
                            onChange={(e) => {
                              setEditingPackage({
                                ...editingPackage,
                                subtitle: e.target.value,
                              });
                              setPackageDirty(true);
                            }}
                            className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-extrabold mb-1">
                            Included Deliverables (One per line)
                          </label>
                          <textarea
                            rows={5}
                            value={packageFeaturesText}
                            onChange={(e) => {
                              setPackageFeaturesText(e.target.value);
                              setPackageDirty(true);
                            }}
                            className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                          />
                        </div>
                      </div>

                      <div className="lg:col-span-5">
                        <div className="rounded-3xl bg-[#090A08] text-white p-7 space-y-4">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider">
                              {editingPackage.category || 'Commercial'}
                            </span>
                            {editingPackage.is_popular && (
                              <span className="px-2.5 py-0.5 rounded-full bg-[#C5FF3D] text-[#090A08] text-[11px] font-extrabold uppercase">
                                Most Popular
                              </span>
                            )}
                          </div>
                          <h3 className="text-xl font-bold font-display">{editingPackage.name || 'Package'}</h3>
                          <div className="text-3xl font-bold font-display tabular-nums">
                            {content.settings.currency_symbol}
                            {Number(editingPackage.price || 0).toLocaleString()}
                          </div>
                          <p className="text-xs text-zinc-400">{editingPackage.subtitle}</p>
                          <ul className="space-y-2 pt-2">
                            {packageFeaturesText
                              .split('\n')
                              .filter(Boolean)
                              .map((line, i) => (
                                <li key={i} className="text-xs flex items-center gap-2">
                                  <Check className="w-3.5 h-3.5 text-[#C5FF3D]" />
                                  <span>{line}</span>
                                </li>
                              ))}
                          </ul>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* =========================================================
                6. MEDIA LIBRARY SCREEN
               ========================================================= */}
            {activeTab === 'media' && (
              <div className="lg:h-full flex flex-col lg:justify-between gap-3">
                <div className="space-y-3">
                  <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-zinc-200/80 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2 flex-1 min-w-0">
                      <input
                        type="text"
                        value={mediaNameInput}
                        onChange={(e) => setMediaNameInput(e.target.value)}
                        placeholder="Photo title / alt text"
                        className="w-full sm:w-44 px-3 py-2 sm:py-1.5 rounded-xl bg-white border border-zinc-200 text-xs"
                      />
                      <input
                        type="text"
                        value={mediaUrlInput}
                        onChange={(e) => setMediaUrlInput(e.target.value)}
                        placeholder="Paste image URL..."
                        className="w-full sm:flex-1 min-w-0 px-3 py-2 sm:py-1.5 rounded-xl bg-white border border-zinc-200 text-xs"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          if (!mediaUrlInput.trim()) return;
                          const asset = await registerMediaAsset({
                            storage_path: `uploads/${Date.now()}.jpg`,
                            url: mediaUrlInput.trim(),
                            alt_text: mediaNameInput.trim() || 'Studio Photograph',
                            width: 1600,
                            height: 1200,
                            file_size_bytes: 120000,
                            tags: ['studio'],
                            folder: 'portfolio',
                          });
                          if (!asset) {
                            notify(getLastError() || 'Could not add image URL to Media Library', 'error');
                            return;
                          }
                          setMediaUrlInput('');
                          setMediaNameInput('');
                          notify('Photograph added to Media Library');
                        }}
                        className="px-3.5 py-1.5 rounded-full bg-[#141519] text-white text-xs font-extrabold cursor-pointer"
                      >
                        Add URL
                      </button>
                    </div>

                    <label className="px-3.5 py-1.5 rounded-full bg-[#141519] text-white text-xs font-extrabold cursor-pointer flex items-center gap-1.5">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{activeUploads > 0 ? `Uploading (${activeUploads})...` : 'Upload from Device'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        className="hidden"
                        onChange={async (e) => {
                          const files = Array.from(e.target.files || []).filter(isSupportedImageFile);
                          e.target.value = '';
                          if (files.length === 0) return;
                          let uploaded = 0;
                          for (const file of files) {
                            try {
                              await uploadSingleImageFile(file);
                              uploaded += 1;
                            } catch (err: any) {
                              notify(err?.message || `Could not upload ${file.name}`, 'error');
                            }
                          }
                          if (uploaded > 0) {
                            notify(
                              uploaded === 1
                                ? `Uploaded "${files[0].name}"`
                                : `Uploaded ${uploaded} images to Media Library`
                            );
                          }
                        }}
                      />
                    </label>
                  </div>

                  {mediaPagination.items.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-zinc-200 bg-[#F8FAFC] p-10 text-center space-y-2">
                      <p className="text-sm font-extrabold text-[#141519]">
                        Media library is empty
                      </p>
                      <p className="text-xs text-zinc-500">
                        Paste an image URL above or upload photographs from your device.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {mediaPagination.items.map((item) => (
                        <div
                          key={item.id}
                          className="rounded-2xl border border-zinc-200 overflow-hidden bg-white group"
                        >
                          <div className="h-28 sm:h-32 bg-zinc-900 overflow-hidden">
                            <img
                              src={item.url}
                              alt={item.alt_text}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="px-2.5 py-2 flex items-center justify-between gap-1.5">
                            <div className="min-w-0">
                              <div className="text-[11px] font-bold truncate">
                                {item.alt_text || item.storage_path}
                              </div>
                            </div>
                            <button
                              type="button"
                              aria-label={`Delete media ${item.alt_text || item.storage_path}`}
                              onClick={async () => {
                                const ok = await deleteMediaAsset(item.id);
                                if (!ok) {
                                  notify(getLastError() || 'Could not delete media item', 'error');
                                  return;
                                }
                                notify('Media item deleted');
                              }}
                              className="p-1 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {mediaPagination.totalPages > 1 && (
                  <div className="flex items-center justify-between pt-2.5 border-t border-zinc-100 shrink-0">
                    <span className="text-xs font-bold text-zinc-400">
                      Showing page {mediaPagination.page} of {mediaPagination.totalPages}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setMediaPage((p) => Math.max(1, p - 1))}
                        disabled={mediaPagination.page <= 1}
                        className="px-3.5 py-1.5 rounded-full bg-[#F4F6FA] text-xs font-extrabold disabled:opacity-40 cursor-pointer"
                      >
                        Previous
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setMediaPage((p) => Math.min(mediaPagination.totalPages, p + 1))
                        }
                        disabled={mediaPagination.page >= mediaPagination.totalPages}
                        className="px-3.5 py-1.5 rounded-full bg-[#141519] text-white text-xs font-extrabold disabled:opacity-40 cursor-pointer"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* =========================================================
                7. CUSTOMERS SCREEN (CONSOLIDATED INQUIRIES, BOOKINGS, CRM, SUBSCRIBERS)
               ========================================================= */}
            {activeTab === 'customers' && (
              <div className="lg:h-full flex flex-col lg:justify-between gap-3">
                <div className="space-y-3">
                  <div className="flex flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap items-center gap-1.5 border-b border-zinc-100 pb-2.5 -mx-1 px-1 sm:mx-0 sm:px-0">
                    {(
                      [
                        { id: 'enquiries', label: `Inquiries (${content.enquiries.length})` },
                        { id: 'bookings', label: `Bookings (${content.bookings.length})` },
                        { id: 'crm', label: `CRM Leads (${content.crmLeads.length})` },
                        {
                          id: 'subscribers',
                          label: `Subscribers (${(content.subscribers || []).length})`,
                        },
                      ] as { id: CustomersSubTab; label: string }[]
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          setCustomersSubTab(t.id);
                          setCustomersPage(1);
                        }}
                        className={`shrink-0 whitespace-nowrap px-3.5 py-1.5 rounded-full text-xs font-extrabold cursor-pointer ${
                          customersSubTab === t.id
                            ? 'bg-[#141519] text-white'
                            : 'bg-[#F4F6FA] text-zinc-600'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>

                  {customersSubTab === 'enquiries' && (
                    <div className="space-y-2">
                      {enquiriesPagination.items.length === 0 ? (
                        <EmptyState
                          darkTheme={false}
                          compact
                          icon={<Layers className="w-4 h-4" />}
                          title="No client inquiries yet"
                          description="Project quotes submitted from your public Booking or Contact flows will appear here for status tracking."
                        />
                      ) : (
                        enquiriesPagination.items.map((enq) => (
                          <div
                            key={enq.id}
                            className="px-4 py-2.5 rounded-2xl border border-zinc-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="text-xs sm:text-sm font-extrabold text-[#141519] truncate">
                                {enq.client_name} ·{' '}
                                <span className="text-zinc-500">{enq.client_email}</span>
                              </div>
                              <div className="text-[11px] text-zinc-500 truncate mt-0.5">
                                {enq.message}
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <select
                                value={enq.status}
                                onChange={async (e) => {
                                  const ok = await updateEnquiryStatus(enq.id, e.target.value as any);
                                  if (!ok) {
                                    notify(getLastError() || 'Could not update inquiry status', 'error');
                                  } else {
                                    notify('Inquiry status updated');
                                  }
                                }}
                                className="px-3 py-1 rounded-full bg-[#F4F6FA] text-[11px] font-bold"
                              >
                                <option value="new">New</option>
                                <option value="contacted">Contacted</option>
                                <option value="booked">Booked</option>
                                <option value="archived">Archived</option>
                              </select>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {customersSubTab === 'bookings' && (
                    <div className="space-y-2">
                      {bookingsPagination.items.length === 0 ? (
                        <EmptyState
                          darkTheme={false}
                          compact
                          icon={<Clock className="w-4 h-4" />}
                          title="No session bookings yet"
                          description="Confirmed shoot dates and package reservations appear here once submitted."
                        />
                      ) : (
                        bookingsPagination.items.map((bk) => (
                          <div
                            key={bk.id}
                            className="px-4 py-2.5 rounded-2xl border border-zinc-200 bg-white flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="text-xs sm:text-sm font-extrabold text-[#141519] truncate">
                                {bk.client_reference} — {bk.service_name}
                              </div>
                              <div className="text-[11px] text-zinc-500 truncate">
                                {bk.requested_date} · {bk.client_email} · {bk.status}
                              </div>
                            </div>
                            <button
                              type="button"
                              aria-label={`Delete booking ${bk.client_reference}`}
                              onClick={async () => {
                                const ok = await deleteBooking(bk.id);
                                if (!ok) {
                                  notify(getLastError() || 'Could not delete booking', 'error');
                                  return;
                                }
                                notify('Booking deleted');
                              }}
                              className="p-1.5 rounded-full text-rose-500 hover:bg-rose-50 cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {customersSubTab === 'crm' && (
                    <div className="space-y-2">
                      {crmPagination.items.length === 0 ? (
                        <EmptyState
                          darkTheme={false}
                          compact
                          icon={<FolderKanban className="w-4 h-4" />}
                          title="No CRM leads yet"
                          description="Prospective photography clients captured via inquiries or guide requests appear here."
                        />
                      ) : (
                        crmPagination.items.map((lead) => (
                          <div
                            key={lead.id}
                            className="px-4 py-2.5 rounded-2xl border border-zinc-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3"
                          >
                            <div className="min-w-0">
                              <div className="text-xs sm:text-sm font-extrabold text-[#141519] truncate">
                                {lead.full_name} ({lead.photography_interest})
                              </div>
                              <div className="text-[11px] text-zinc-500 truncate">
                                Status: {lead.status} · {lead.email}
                              </div>
                            </div>
                            <div className="flex items-center justify-between sm:justify-end gap-1.5 shrink-0">
                              <select
                                value={lead.status}
                                onChange={async (e) => {
                                  const ok = await updateCRMLeadStatus(lead.id, e.target.value as any);
                                  if (!ok) {
                                    notify(getLastError() || 'Could not update lead status', 'error');
                                  } else {
                                    notify('CRM lead status updated');
                                  }
                                }}
                                className="px-3 py-1 rounded-full bg-[#F4F6FA] text-[11px] font-bold"
                              >
                                <option value="New">New</option>
                                <option value="Contacted">Contacted</option>
                                <option value="Quoted">Quoted</option>
                                <option value="Booked">Booked</option>
                                <option value="Completed">Completed</option>
                              </select>
                              <button
                                type="button"
                                aria-label={`Delete CRM lead ${lead.full_name}`}
                                onClick={async () => {
                                  const ok = await deleteCRMLead(lead.id);
                                  if (!ok) {
                                    notify(getLastError() || 'Could not delete CRM lead', 'error');
                                    return;
                                  }
                                  notify('CRM lead deleted');
                                }}
                                className="p-1.5 rounded-full text-rose-500 hover:bg-rose-50 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {customersSubTab === 'subscribers' && (
                    <div className="space-y-2">
                      {subscribersPagination.items.length === 0 ? (
                        <EmptyState
                          darkTheme={false}
                          compact
                          icon={<Package className="w-4 h-4" />}
                          title="No guide subscribers yet"
                          description="Visitors who download your Pricing Guide or join the studio list appear here."
                        />
                      ) : (
                        subscribersPagination.items.map((sub) => (
                          <div
                            key={sub.id}
                            className="px-4 py-2.5 rounded-2xl border border-zinc-200 bg-white flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-extrabold truncate">{sub.email}</div>
                              <div className="text-[11px] text-zinc-400 truncate">
                                {sub.full_name || 'Subscriber'} · {sub.photography_interest}
                              </div>
                            </div>
                            <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold shrink-0">
                              {sub.welcome_email_status}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>

                {(() => {
                  const activeCustomerPage =
                    customersSubTab === 'enquiries'
                      ? enquiriesPagination
                      : customersSubTab === 'bookings'
                      ? bookingsPagination
                      : customersSubTab === 'crm'
                      ? crmPagination
                      : subscribersPagination;
                  if (activeCustomerPage.totalPages <= 1) return null;
                  return (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2.5 border-t border-zinc-100 shrink-0">
                      <span className="text-xs font-bold text-zinc-400">
                        Showing page {activeCustomerPage.page} of {activeCustomerPage.totalPages}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setCustomersPage((p) => Math.max(1, p - 1))}
                          disabled={activeCustomerPage.page <= 1}
                          className="px-3.5 py-1.5 rounded-full bg-[#F4F6FA] text-xs font-extrabold disabled:opacity-40 cursor-pointer"
                        >
                          Previous
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setCustomersPage((p) =>
                              Math.min(activeCustomerPage.totalPages, p + 1)
                            )
                          }
                          disabled={activeCustomerPage.page >= activeCustomerPage.totalPages}
                          className="px-3.5 py-1.5 rounded-full bg-[#141519] text-white text-xs font-extrabold disabled:opacity-40 cursor-pointer"
                        >
                          Next
                        </button>
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* =========================================================
                8. SETTINGS SCREEN (CONSOLIDATED SUBPAGES)
               ========================================================= */}
            {activeTab === 'settings' && (
              <div className="space-y-4">
                <div className="flex flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap items-center gap-1.5 border-b border-zinc-100 pb-2.5 -mx-1 px-1 sm:mx-0 sm:px-0">
                  {(
                    [
                      { id: 'brand', label: 'Brand & Contact' },
                      { id: 'header_footer', label: 'Header & Footer' },
                      { id: 'whatsapp', label: 'WhatsApp & Email' },
                      { id: 'seo', label: 'SEO & Metadata' },
                      { id: 'theme', label: 'Theme & Appearance' },
                      { id: 'characters', label: 'Character Animations' },
                    ] as { id: SettingsSubTab; label: string }[]
                  ).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => {
                        setSettingsSubTab(st.id);
                        setSettingsDraft({ ...content.settings });
                        setThemeDraft({ ...content.theme });
                      }}
                      className={`shrink-0 whitespace-nowrap px-3.5 py-1.5 rounded-full text-xs font-extrabold cursor-pointer ${
                        settingsSubTab === st.id
                          ? 'bg-[#141519] text-white'
                          : 'bg-[#F4F6FA] text-zinc-600'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>

                {/* Brand & Contact Subpage */}
                {settingsSubTab === 'brand' && (
                  <div className="max-w-2xl space-y-3 bg-[#F8FAFC] p-4 sm:p-5 rounded-2xl border border-zinc-200/80">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-extrabold mb-1">Brand Name</label>
                        <input
                          type="text"
                          value={(settingsDraft || content.settings).brand_name}
                          onChange={(e) =>
                            setSettingsDraft({
                              ...(settingsDraft || content.settings),
                              brand_name: e.target.value,
                            })
                          }
                          className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-extrabold mb-1">Creator Role</label>
                        <input
                          type="text"
                          value={(settingsDraft || content.settings).creator_role}
                          onChange={(e) =>
                            setSettingsDraft({
                              ...(settingsDraft || content.settings),
                              creator_role: e.target.value,
                            })
                          }
                          className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-extrabold mb-1">Contact Email</label>
                        <input
                          type="email"
                          value={(settingsDraft || content.settings).contact_email}
                          onChange={(e) =>
                            setSettingsDraft({
                              ...(settingsDraft || content.settings),
                              contact_email: e.target.value,
                            })
                          }
                          className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-extrabold mb-1">
                          Contact WhatsApp / Phone
                        </label>
                        <input
                          type="text"
                          value={(settingsDraft || content.settings).contact_whatsapp}
                          onChange={(e) =>
                            setSettingsDraft({
                              ...(settingsDraft || content.settings),
                              contact_whatsapp: e.target.value,
                              whatsapp_number: e.target.value,
                              chat_owner_whatsapp: e.target.value,
                              contact_phone: e.target.value,
                            })
                          }
                          className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-extrabold mb-1">Studio Location</label>
                      <input
                        type="text"
                        value={(settingsDraft || content.settings).contact_location_text}
                        onChange={(e) =>
                          setSettingsDraft({
                            ...(settingsDraft || content.settings),
                            contact_location_text: e.target.value,
                            location: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                      />
                    </div>

                    {/* Logos, Footer Opaced Name & Favicon */}
                    <div className="pt-3 border-t border-zinc-200 space-y-3">
                      <div>
                        <h4 className="text-xs font-extrabold text-[#141519]">
                          Brand Logos, Footer Watermark &amp; Favicon
                        </h4>
                        <p className="text-[11px] text-zinc-500">
                          Upload custom logos for the header and footer, customize the opaced name at the bottom of the footer, or replace the default MC favicon.
                        </p>
                      </div>

                      {/* Main Site Logo */}
                      <div className="p-3 rounded-xl bg-white border border-zinc-200 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <label className="text-xs font-extrabold text-[#141519]">
                            Main Site Logo (Header)
                          </label>
                          <div className="flex items-center gap-1.5">
                            <label className="px-2.5 py-1 rounded-full bg-[#141519] text-white text-[11px] font-bold cursor-pointer inline-flex items-center gap-1">
                              <Upload className="w-3 h-3" />
                              <span>Upload</span>
                              <input
                                type="file"
                                accept="image/png,image/svg+xml,image/webp,image/jpeg"
                                className="hidden"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (!file) return;
                                  handleFileUploadToCallback(file, (url) => {
                                    setSettingsDraft((prev) => ({
                                      ...(prev || content.settings),
                                      logo_url: url,
                                      logo_dark_url: url,
                                    }));
                                    notify('Site logo uploaded — click Save & Publish');
                                  });
                                  e.target.value = '';
                                }}
                              />
                            </label>
                            {resolveBrandVisuals(settingsDraft || content.settings).headerLogoUrl && (
                              <button
                                type="button"
                                onClick={() =>
                                  setSettingsDraft({
                                    ...(settingsDraft || content.settings),
                                    logo_url: '',
                                    logo_dark_url: '',
                                    logo_light_url: '',
                                  })
                                }
                                className="px-2 py-1 rounded-full bg-zinc-100 hover:bg-red-50 hover:text-red-600 text-[11px] font-bold cursor-pointer"
                              >
                                Clear
                              </button>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {resolveBrandVisuals(settingsDraft || content.settings).headerLogoUrl && (
                            <div className="h-9 px-2.5 rounded-lg bg-[#090A08] flex items-center justify-center shrink-0">
                              <img
                                src={resolveBrandVisuals(settingsDraft || content.settings).headerLogoUrl}
                                alt="Main logo preview"
                                className="h-5 w-auto max-w-[100px] object-contain"
                              />
                            </div>
                          )}
                          <input
                            type="text"
                            data-testid="settings-logo-url-input"
                            value={resolveBrandVisuals(settingsDraft || content.settings).headerLogoUrl}
                            onChange={(e) =>
                              setSettingsDraft({
                                ...(settingsDraft || content.settings),
                                logo_url: e.target.value,
                                logo_dark_url: e.target.value,
                              })
                            }
                            placeholder="Logo URL (leave blank to use Brand Name text)"
                            className="w-full px-3 py-1.5 rounded-lg bg-zinc-50 border border-zinc-200 text-xs font-mono"
                          />
                        </div>
                      </div>

                      {/* Footer Logo */}
                      <div className="p-3 rounded-xl bg-white border border-zinc-200 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <label className="text-xs font-extrabold text-[#141519]">
                            Footer Logo
                          </label>
                          <div className="flex items-center gap-1.5">
                            <label className="px-2.5 py-1 rounded-full bg-[#141519] text-white text-[11px] font-bold cursor-pointer inline-flex items-center gap-1">
                              <Upload className="w-3 h-3" />
                              <span>Upload</span>
                              <input
                                type="file"
                                accept="image/png,image/svg+xml,image/webp,image/jpeg"
                                className="hidden"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (!file) return;
                                  handleFileUploadToCallback(file, (url) => {
                                    setSettingsDraft((prev) => ({
                                      ...(prev || content.settings),
                                      footer_logo_url: url,
                                    }));
                                    notify('Footer logo uploaded — click Save & Publish');
                                  });
                                  e.target.value = '';
                                }}
                              />
                            </label>
                            {(settingsDraft || content.settings).footer_logo_url && (
                              <button
                                type="button"
                                onClick={() =>
                                  setSettingsDraft({
                                    ...(settingsDraft || content.settings),
                                    footer_logo_url: '',
                                  })
                                }
                                className="px-2 py-1 rounded-full bg-zinc-100 hover:bg-red-50 hover:text-red-600 text-[11px] font-bold cursor-pointer"
                              >
                                Clear
                              </button>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {resolveBrandVisuals(settingsDraft || content.settings).footerLogoUrl && (
                            <div className="h-9 px-2.5 rounded-lg bg-[#090A08] flex items-center justify-center shrink-0">
                              <img
                                src={resolveBrandVisuals(settingsDraft || content.settings).footerLogoUrl}
                                alt="Footer logo preview"
                                className="h-5 w-auto max-w-[100px] object-contain"
                              />
                            </div>
                          )}
                          <input
                            type="text"
                            data-testid="settings-footer-logo-url-input"
                            value={(settingsDraft || content.settings).footer_logo_url ?? ''}
                            onChange={(e) =>
                              setSettingsDraft({
                                ...(settingsDraft || content.settings),
                                footer_logo_url: e.target.value,
                              })
                            }
                            placeholder="Optional separate footer logo URL (inherits Main Site Logo if blank)"
                            className="w-full px-3 py-1.5 rounded-lg bg-zinc-50 border border-zinc-200 text-xs font-mono"
                          />
                        </div>
                      </div>

                      {/* Footer Opaced Name + Favicon */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-extrabold mb-1">
                            Footer Opaced Name Below
                          </label>
                          <input
                            type="text"
                            data-testid="settings-footer-watermark-input"
                            value={(settingsDraft || content.settings).footer_watermark_text ?? ''}
                            onChange={(e) =>
                              setSettingsDraft({
                                ...(settingsDraft || content.settings),
                                footer_watermark_text: e.target.value,
                              })
                            }
                            placeholder={(settingsDraft || content.settings).brand_name || 'MIDECOYS PHOTOGRAPHY'}
                            className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-200 text-xs font-semibold uppercase"
                          />
                        </div>
                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="text-xs font-extrabold">
                              Browser Favicon (Default: MC)
                            </label>
                            <label className="text-[11px] font-bold text-[#141519] hover:underline cursor-pointer">
                              Upload
                              <input
                                type="file"
                                accept="image/svg+xml,image/png,image/x-icon,image/webp"
                                className="hidden"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (!file) return;
                                  handleFileUploadToCallback(file, (url) => {
                                    setSettingsDraft((prev) => ({
                                      ...(prev || content.settings),
                                      favicon_url: url,
                                    }));
                                    notify('Favicon uploaded — click Save & Publish');
                                  });
                                  e.target.value = '';
                                }}
                              />
                            </label>
                          </div>
                          <div className="flex items-center gap-2">
                            <img
                              src={resolveBrandVisuals(settingsDraft || content.settings).faviconUrl}
                              alt="Favicon preview"
                              className="w-8 h-8 rounded-lg border border-zinc-200 object-contain bg-[#090A08] shrink-0"
                            />
                            <input
                              type="text"
                              value={
                                resolveBrandVisuals(settingsDraft || content.settings).faviconUrl === '/icon.svg'
                                  ? ''
                                  : resolveBrandVisuals(settingsDraft || content.settings).faviconUrl
                              }
                              onChange={(e) =>
                                setSettingsDraft({
                                  ...(settingsDraft || content.settings),
                                  favicon_url: e.target.value,
                                })
                              }
                              placeholder="/icon.svg (MC)"
                              className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-200 text-xs font-mono"
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="pt-1 flex justify-end">
                      <button
                        type="button"
                        data-testid="settings-brand-save-btn"
                        disabled={activeUploads > 0 || savingSettings}
                        onClick={() =>
                          void saveSettingsDraft(
                            [
                              'brand_name',
                              'creator_name',
                              'tagline',
                              'contact_email',
                              'contact_phone',
                              'location',
                              'availability_status',
                              'logo_url',
                              'footer_logo_url',
                              'footer_watermark_text',
                              'favicon_url',
                              'hero_image_url',
                              'about_image_url',
                              'studio_image_url',
                              'currency_symbol',
                              'footer_tagline',
                            ],
                            'Brand & contact information saved',
                            'Could not save brand settings'
                          )
                        }
                        className="px-4 py-2 rounded-full bg-[#141519] text-white text-xs font-extrabold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {activeUploads > 0
                          ? 'Uploading...'
                          : savingSettings
                          ? 'Saving...'
                          : 'Save & Publish'}
                      </button>
                    </div>
                  </div>
                )}

                {/* WhatsApp Click-to-Chat & Email Capture Subpage */}
                {settingsSubTab === 'whatsapp' && (
                  <div className="max-w-2xl space-y-3 bg-[#F8FAFC] p-5 rounded-2xl border border-zinc-200/80">
                    <div className="flex items-center justify-between p-3 rounded-xl bg-white border border-zinc-200">
                      <div>
                        <div className="text-xs font-extrabold">Floating WhatsApp Click-to-Chat</div>
                        <div className="text-[11px] text-zinc-500">
                          Opens official wa.me link with prefilled message & selected package
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const cur = settingsDraft || content.settings;
                          setSettingsDraft({
                            ...cur,
                            whatsapp_button_enabled:
                              cur.whatsapp_button_enabled === false ? true : false,
                          });
                        }}
                        className={`px-3 py-1 rounded-full text-xs font-extrabold cursor-pointer ${
                          (settingsDraft || content.settings).whatsapp_button_enabled !== false
                            ? 'bg-emerald-600 text-white'
                            : 'bg-zinc-200 text-zinc-700'
                        }`}
                      >
                        {(settingsDraft || content.settings).whatsapp_button_enabled !== false
                          ? 'Enabled'
                          : 'Disabled'}
                      </button>
                    </div>

                    <div>
                      <label className="block text-xs font-extrabold mb-1">
                        WhatsApp Phone Number
                      </label>
                      <input
                        type="text"
                        value={
                          (settingsDraft || content.settings).contact_whatsapp ||
                          (settingsDraft || content.settings).whatsapp_number ||
                          ''
                        }
                        onChange={(e) =>
                          setSettingsDraft({
                            ...(settingsDraft || content.settings),
                            contact_whatsapp: e.target.value,
                            whatsapp_number: e.target.value,
                            chat_owner_whatsapp: e.target.value,
                            contact_phone: e.target.value,
                          })
                        }
                        placeholder="+234 803 000 0000"
                        className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-extrabold mb-1">
                        Default WhatsApp Greeting Message
                      </label>
                      <textarea
                        rows={2}
                        value={(settingsDraft || content.settings).whatsapp_default_message || ''}
                        onChange={(e) =>
                          setSettingsDraft({
                            ...(settingsDraft || content.settings),
                            whatsapp_default_message: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                      />
                    </div>

                    <div className="pt-2 border-t border-zinc-200 space-y-3">
                      <div className="flex items-center justify-between p-3 rounded-xl bg-white border border-zinc-200">
                        <div>
                          <div className="text-xs font-extrabold">Email Capture Popup</div>
                          <div className="text-[11px] text-zinc-500">
                            Shows studio guide & pricing rates popup on initial entry (first visit or after 24 hours)
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const cur = settingsDraft || content.settings;
                            setSettingsDraft({
                              ...cur,
                              email_capture_enabled:
                                cur.email_capture_enabled === false ? true : false,
                            });
                          }}
                          className={`px-3 py-1 rounded-full text-xs font-extrabold cursor-pointer ${
                            (settingsDraft || content.settings).email_capture_enabled !== false
                              ? 'bg-emerald-600 text-white'
                              : 'bg-zinc-200 text-zinc-700'
                          }`}
                        >
                          {(settingsDraft || content.settings).email_capture_enabled !== false
                            ? 'Enabled'
                            : 'Disabled'}
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-extrabold mb-1">
                            Email Popup Headline
                          </label>
                          <input
                            type="text"
                            value={(settingsDraft || content.settings).email_capture_headline || ''}
                            onChange={(e) =>
                              setSettingsDraft({
                                ...(settingsDraft || content.settings),
                                email_capture_headline: e.target.value,
                              })
                            }
                            placeholder="Get our Session Guide & seasonal offers."
                            className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-extrabold mb-1">
                            Delay (seconds)
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={120}
                            value={
                              (settingsDraft || content.settings).email_capture_delay_seconds ?? 1
                            }
                            onChange={(e) =>
                              setSettingsDraft({
                                ...(settingsDraft || content.settings),
                                email_capture_delay_seconds: Math.max(
                                  0,
                                  Number(e.target.value) || 0
                                ),
                              })
                            }
                            className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-extrabold mb-1">
                          Email Popup Subtext
                        </label>
                        <textarea
                          rows={2}
                          value={(settingsDraft || content.settings).email_capture_subtext || ''}
                          onChange={(e) =>
                            setSettingsDraft({
                              ...(settingsDraft || content.settings),
                              email_capture_subtext: e.target.value,
                            })
                          }
                          className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                        />
                      </div>
                    </div>

                    <div className="pt-1 flex justify-end">
                      <button
                        type="button"
                        disabled={savingSettings}
                        onClick={() =>
                          void saveSettingsDraft(
                            [
                              'whatsapp_button_enabled',
                              'contact_whatsapp',
                              'whatsapp_number',
                              'chat_owner_whatsapp',
                              'contact_phone',
                              'whatsapp_default_message',
                              'email_capture_enabled',
                              'email_capture_headline',
                              'email_capture_delay_seconds',
                              'email_capture_subtext',
                            ],
                            'WhatsApp & Email settings published',
                            'Could not save WhatsApp & Email settings'
                          )
                        }
                        className="px-4 py-2 rounded-full bg-[#141519] text-white text-xs font-extrabold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {savingSettings ? 'Saving...' : 'Save & Publish'}
                      </button>
                    </div>
                  </div>
                )}

                {/* Header & Footer Subpage */}
                {settingsSubTab === 'header_footer' && (
                  <div className="max-w-3xl space-y-3 bg-[#F8FAFC] p-4 sm:p-5 rounded-2xl border border-zinc-200/80">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-zinc-200">
                      <div>
                        <h3 className="text-xs sm:text-sm font-extrabold text-[#141519]">
                          Website Header, Navigation & Footer
                        </h3>
                        <p className="text-[11px] text-zinc-500">
                          Configure navigation menu links, header buttons, and footer copyright
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab('pages');
                            openSectionByType('header');
                          }}
                          className="px-3 py-1.5 rounded-full bg-white border border-zinc-200 hover:bg-zinc-100 text-[11px] font-extrabold text-[#141519] cursor-pointer"
                        >
                          Full Header Editor
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab('pages');
                            openSectionByType('footer');
                          }}
                          className="px-3 py-1.5 rounded-full bg-white border border-zinc-200 hover:bg-zinc-100 text-[11px] font-extrabold text-[#141519] cursor-pointer"
                        >
                          Full Footer Editor
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-extrabold text-[#141519]">
                        Navigation Menu Links
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {content.navigation.map((nav) => {
                          const draftNav = navDrafts[nav.id];
                          return (
                            <div
                              key={nav.id}
                              className="p-2 rounded-xl bg-white border border-zinc-200 flex flex-col sm:flex-row sm:items-center gap-2"
                            >
                              <input
                                type="text"
                                value={draftNav ? draftNav.label : nav.label}
                                onChange={(e) =>
                                  handleNavDraftChange(nav, 'label', e.target.value)
                                }
                                onBlur={() => void handleNavDraftFlush(nav)}
                                aria-label="Header navigation label"
                                className="w-full sm:w-28 px-2.5 py-1.5 sm:py-1 rounded-lg border border-zinc-200 text-xs font-bold"
                              />
                              <input
                                type="text"
                                value={draftNav ? draftNav.url : nav.url}
                                onChange={(e) =>
                                  handleNavDraftChange(nav, 'url', e.target.value)
                                }
                                onBlur={() => void handleNavDraftFlush(nav)}
                                aria-label="Header navigation URL"
                                className="w-full sm:flex-1 min-w-0 px-2.5 py-1.5 sm:py-1 rounded-lg border border-zinc-200 text-xs font-mono"
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-zinc-200">
                      <div>
                        <label className="block text-xs font-extrabold mb-1">
                          Header Primary CTA Label
                        </label>
                        <input
                          type="text"
                          value={(settingsDraft || content.settings).navbar_cta_label || ''}
                          onChange={(e) =>
                            setSettingsDraft({
                              ...(settingsDraft || content.settings),
                              navbar_cta_label: e.target.value,
                            })
                          }
                          className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-extrabold mb-1">
                          Footer Copyright Text
                        </label>
                        <input
                          type="text"
                          value={(settingsDraft || content.settings).footer_copyright_text || ''}
                          onChange={(e) =>
                            setSettingsDraft({
                              ...(settingsDraft || content.settings),
                              footer_copyright_text: e.target.value,
                            })
                          }
                          className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-extrabold mb-1">
                          Footer Opaced Name Below
                        </label>
                        <input
                          type="text"
                          value={(settingsDraft || content.settings).footer_watermark_text || ''}
                          onChange={(e) =>
                            setSettingsDraft({
                              ...(settingsDraft || content.settings),
                              footer_watermark_text: e.target.value,
                            })
                          }
                          placeholder={(settingsDraft || content.settings).brand_name || 'MIDECOYS PHOTOGRAPHY'}
                          className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-200 text-xs font-semibold uppercase"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-extrabold mb-1">
                          Footer Logo URL
                        </label>
                        <input
                          type="text"
                          value={(settingsDraft || content.settings).footer_logo_url || ''}
                          onChange={(e) =>
                            setSettingsDraft({
                              ...(settingsDraft || content.settings),
                              footer_logo_url: e.target.value,
                            })
                          }
                          placeholder="Optional footer logo URL"
                          className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-200 text-xs font-mono"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={savingSettings}
                        onClick={() =>
                          void saveSettingsDraft(
                            [
                              'navbar_cta_label',
                              'footer_copyright_text',
                              'footer_watermark_text',
                              'footer_logo_url',
                            ],
                            'Header & Footer settings published',
                            'Could not save Header & Footer settings'
                          )
                        }
                        className="px-4 py-2 rounded-full bg-[#141519] text-white text-xs font-extrabold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {savingSettings ? 'Saving...' : 'Save Header & Footer'}
                      </button>
                    </div>
                  </div>
                )}

                {/* SEO Subpage */}
                {settingsSubTab === 'seo' && (
                  <div className="max-w-2xl space-y-3 bg-[#F8FAFC] p-5 rounded-2xl border border-zinc-200/80">
                    <div>
                      <label className="block text-xs font-extrabold mb-1">Meta Title</label>
                      <input
                        type="text"
                        value={(settingsDraft || content.settings).seo_title}
                        onChange={(e) =>
                          setSettingsDraft({
                            ...(settingsDraft || content.settings),
                            seo_title: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-extrabold mb-1">Meta Description</label>
                      <textarea
                        rows={3}
                        value={(settingsDraft || content.settings).seo_description}
                        onChange={(e) =>
                          setSettingsDraft({
                            ...(settingsDraft || content.settings),
                            seo_description: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                      />
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={savingSettings}
                        onClick={() =>
                          void saveSettingsDraft(
                            ['seo_title', 'seo_description'],
                            'SEO metadata published',
                            'Could not save SEO settings'
                          )
                        }
                        className="px-4 py-2 rounded-full bg-[#141519] text-white text-xs font-extrabold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {savingSettings ? 'Saving...' : 'Save SEO Settings'}
                      </button>
                    </div>
                  </div>
                )}

                {/* Theme Subpage */}
                {settingsSubTab === 'theme' && (
                  <div className="max-w-2xl space-y-3 bg-[#F8FAFC] p-5 rounded-2xl border border-zinc-200/80">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-extrabold mb-1">
                          Background Primary
                        </label>
                        <input
                          type="text"
                          value={(themeDraft || content.theme).background_primary}
                          onChange={(e) =>
                            setThemeDraft({
                              ...(themeDraft || content.theme),
                              background_primary: e.target.value,
                              bg_primary: e.target.value,
                            })
                          }
                          className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-extrabold mb-1">Accent Color</label>
                        <input
                          type="text"
                          value={(themeDraft || content.theme).accent_primary}
                          onChange={(e) =>
                            setThemeDraft({
                              ...(themeDraft || content.theme),
                              accent_primary: e.target.value,
                              accent_color: e.target.value,
                            })
                          }
                          className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={async () => {
                          if (!themeDraft) return;
                          const ok = await updateTheme(themeDraft);
                          if (!ok) {
                            notify(getLastError() || 'Could not save theme settings', 'error');
                            return;
                          }
                          notify('Theme settings updated');
                        }}
                        className="px-4 py-2 rounded-full bg-[#141519] text-white text-xs font-extrabold cursor-pointer"
                      >
                        Save Theme
                      </button>
                    </div>
                  </div>
                )}

                {/* Character Animations Subpage */}
                {settingsSubTab === 'characters' && (
                  <CharacterAnimationsPanel
                    value={content.settings.character_animations}
                    onUploadImage={handleFileUploadToCallback}
                    notify={notify}
                    onSave={async (nextConfig) => {
                      const ok = await updateSettings({ character_animations: nextConfig });
                      if (!ok) {
                        notify(
                          getLastError() || 'Could not save character animation settings',
                          'error'
                        );
                        return false;
                      }
                      return true;
                    }}
                  />
                )}
              </div>
            )}
          </main>
        </div>
      </div>

      {/* =========================================================
          MODAL 1: CREATE / EDIT / RENAME CATEGORY MODAL (PHASE 5)
         ========================================================= */}
      {editingCategoryModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleSaveCategoryModal}
            className="bg-white rounded-t-[26px] sm:rounded-3xl p-5 sm:p-7 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-7 max-w-md w-full max-h-[90dvh] overflow-y-auto overscroll-contain shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#141519]">
                {editingCategoryModal.mode === 'create' ? 'Add Category' : 'Edit Category'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingCategoryModal(null)}
                className="p-1.5 rounded-full hover:bg-zinc-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {categoryError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                {categoryError}
              </div>
            )}

            <div>
              <label className="block text-xs font-extrabold text-[#141519] mb-1">
                Category Name
              </label>
              <input
                type="text"
                required
                value={editingCategoryModal.name}
                onChange={(e) => {
                  const name = e.target.value;
                  setEditingCategoryModal({
                    ...editingCategoryModal,
                    name,
                    slug:
                      editingCategoryModal.mode === 'create'
                        ? slugify(name)
                        : editingCategoryModal.slug,
                  });
                }}
                placeholder="e.g. Architecture"
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-xs font-semibold"
              />
            </div>

            <div>
              <label className="block text-xs font-extrabold text-[#141519] mb-1">
                Category Slug
              </label>
              <input
                type="text"
                required
                value={editingCategoryModal.slug}
                onChange={(e) =>
                  setEditingCategoryModal({
                    ...editingCategoryModal,
                    slug: slugify(e.target.value),
                  })
                }
                placeholder="architecture"
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-xs font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-extrabold text-[#141519] mb-1">
                Category Description <span className="text-zinc-400 font-normal">(optional)</span>
              </label>
              <textarea
                rows={2}
                value={editingCategoryModal.description}
                onChange={(e) =>
                  setEditingCategoryModal({
                    ...editingCategoryModal,
                    description: e.target.value,
                  })
                }
                placeholder="Brief editorial summary of this photography discipline..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-xs font-medium resize-none"
              />
            </div>

            <div>
              <label className="block text-xs font-extrabold text-[#141519] mb-1">
                Cover Image <span className="text-zinc-400 font-normal">(optional)</span>
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={editingCategoryModal.cover_image}
                  onChange={(e) =>
                    setEditingCategoryModal({
                      ...editingCategoryModal,
                      cover_image: e.target.value,
                    })
                  }
                  placeholder="https://... or upload image"
                  className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl border border-zinc-200 text-xs font-mono"
                />
                <label className="px-3 py-2.5 rounded-xl bg-[#F4F6FA] hover:bg-zinc-200 text-xs font-bold text-[#141519] inline-flex items-center gap-1.5 shrink-0 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingCategoryCover ? 'Uploading...' : 'Upload'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={uploadingCategoryCover}
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleCategoryCoverUpload(f);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
              {editingCategoryModal.cover_image && (
                <div className="mt-2 flex items-center gap-2.5">
                  <img
                    src={editingCategoryModal.cover_image}
                    alt="Category cover preview"
                    className="w-14 h-10 rounded-lg object-cover border border-zinc-200"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setEditingCategoryModal({
                        ...editingCategoryModal,
                        cover_image: '',
                      })
                    }
                    className="text-[11px] font-bold text-rose-600 hover:underline cursor-pointer"
                  >
                    Remove cover
                  </button>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingCategoryModal(null)}
                className="px-4 py-2 rounded-full bg-zinc-100 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={uploadingCategoryCover}
                className="px-5 py-2 rounded-full bg-[#141519] text-white text-xs font-extrabold disabled:opacity-50 cursor-pointer"
              >
                {editingCategoryModal.mode === 'create' ? 'Create Category' : 'Save Category'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* =========================================================
          MODAL 2: SAFE CATEGORY DELETION WITH PROJECT REASSIGNMENT (PHASE 5)
         ========================================================= */}
      {deletingCategory && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white rounded-t-[26px] sm:rounded-3xl p-5 sm:p-7 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-7 max-w-md w-full max-h-[90dvh] overflow-y-auto overscroll-contain shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-[#141519]">
                  Delete “{deletingCategory.name}”?
                </h3>
                <p className="text-xs text-zinc-500">
                  {projectCountByCategory[deletingCategory.name.toLowerCase()] || 0} portfolio
                  projects and {packageCountByCategory[deletingCategory.name.toLowerCase()] || 0}{' '}
                  packages are currently assigned to this category.
                </p>
              </div>
            </div>

            {((projectCountByCategory[deletingCategory.name.toLowerCase()] || 0) > 0 ||
              (packageCountByCategory[deletingCategory.name.toLowerCase()] || 0) > 0) && (
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-2">
                <label className="block text-xs font-extrabold text-amber-900">
                  Reassign existing projects and packages to another category before deleting:
                </label>
                <select
                  value={reassignTargetCategory}
                  onChange={(e) => setReassignTargetCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-amber-300 text-xs font-bold"
                >
                  {sortedCategories
                    .filter((c) => c.id !== deletingCategory.id)
                    .map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeletingCategory(null)}
                className="px-4 py-2 rounded-full bg-zinc-100 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteCategory}
                className="px-5 py-2 rounded-full bg-rose-600 text-white text-xs font-extrabold cursor-pointer"
              >
                {(projectCountByCategory[deletingCategory.name.toLowerCase()] || 0) > 0 ||
                (packageCountByCategory[deletingCategory.name.toLowerCase()] || 0) > 0
                  ? 'Reassign & Delete'
                  : 'Delete Category'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================
          MODAL 3: ASSIGN PROJECTS TO CATEGORY MODAL (PHASE 5)
         ========================================================= */}
      {assigningCategoryProjects && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white rounded-t-[26px] sm:rounded-3xl p-5 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-6 max-w-lg w-full max-h-[90dvh] overflow-y-auto overscroll-contain shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-[#141519]">
                  Assign Projects to “{assigningCategoryProjects.name}”
                </h3>
                <p className="text-xs text-zinc-500">
                  Select projects to move into this category
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAssigningCategoryProjects(null)}
                className="p-1.5 rounded-full hover:bg-zinc-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto space-y-2 pr-1">
              {content.portfolio.map((proj: PortfolioItem) => {
                const isAssigned =
                  proj.category.toLowerCase() === assigningCategoryProjects.name.toLowerCase();
                return (
                  <div
                    key={proj.id}
                    className="p-3 rounded-2xl border border-zinc-200 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={proj.cover_image}
                        alt={proj.title}
                        className="w-9 h-9 rounded-xl object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold truncate">{proj.title}</div>
                        <div className="text-[11px] text-zinc-400">Current: {proj.category}</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        if (isAssigned) return;
                        const ok = await updatePortfolioItem(proj.id, {
                          category: assigningCategoryProjects.name,
                        });
                        if (!ok) {
                          notify(getLastError() || 'Could not reassign project', 'error');
                          return;
                        }
                        notify(`Assigned "${proj.title}" to ${assigningCategoryProjects.name}`);
                      }}
                      className={`px-3 py-1.5 rounded-full text-xs font-extrabold cursor-pointer ${
                        isAssigned
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-[#141519] text-white'
                      }`}
                    >
                      {isAssigned ? 'Assigned ✓' : 'Assign'}
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setAssigningCategoryProjects(null)}
                className="px-5 py-2 rounded-full bg-[#141519] text-white text-xs font-extrabold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================
          MODAL 4: PROJECT LIVE PREVIEW MODAL (PHASE 6)
         ========================================================= */}
      {previewProject && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-[#090A08] text-white rounded-t-[26px] sm:rounded-3xl p-5 sm:p-8 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-8 max-w-2xl w-full shadow-2xl space-y-5 max-h-[92dvh] overflow-y-auto overscroll-contain">
            <div className="flex items-center justify-between">
              <span className="px-3 py-1 rounded-full bg-white/10 text-[#C5FF3D] text-xs font-extrabold">
                {previewProject.category}
              </span>
              <button
                type="button"
                onClick={() => setPreviewProject(null)}
                aria-label="Close preview"
                className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <img
              src={previewProject.cover_image}
              alt={previewProject.title}
              className="w-full max-h-[360px] object-cover rounded-2xl"
            />

            <div>
              <h3 className="text-xl sm:text-2xl font-black">{previewProject.title}</h3>
              <p className="text-xs text-zinc-300 mt-2 leading-relaxed">
                {previewProject.description || previewProject.summary}
              </p>
            </div>

            {(previewProject.gallery_images || []).length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
                {previewProject.gallery_images.map((img: string, i: number) => (
                  <img
                    key={i}
                    src={img}
                    alt=""
                    className="w-full aspect-4/3 object-cover rounded-xl"
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* =========================================================
          MODAL 5: INLINE SERVICE / TESTIMONIAL / FAQ EDITORS
         ========================================================= */}
      {editingService && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white rounded-t-[26px] sm:rounded-3xl p-5 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-6 max-w-md w-full max-h-[90dvh] overflow-y-auto overscroll-contain shadow-2xl space-y-4">
            <h3 className="text-base font-extrabold">
              {editingService.id ? 'Edit Service' : 'Add Service'}
            </h3>
            <div>
              <label className="block text-xs font-extrabold mb-1">Service Title</label>
              <input
                type="text"
                value={editingService.title || ''}
                onChange={(e) =>
                  setEditingService({ ...editingService, title: e.target.value })
                }
                className="w-full px-3.5 py-2 rounded-xl border border-zinc-200 text-xs font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold mb-1">Description</label>
              <textarea
                rows={3}
                value={editingService.description || ''}
                onChange={(e) =>
                  setEditingService({ ...editingService, description: e.target.value })
                }
                placeholder="Describe this photography service..."
                className="w-full px-3.5 py-2 rounded-xl border border-zinc-200 text-xs font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold mb-1.5">
                Service Cover Photograph (Optional)
              </label>
              <div className="flex items-center gap-3 mb-2">
                {editingService.image_url ? (
                  <img
                    src={editingService.image_url}
                    alt={editingService.title || 'Service'}
                    className="w-14 h-10 rounded-xl object-cover border border-zinc-200 shrink-0 bg-zinc-900"
                  />
                ) : (
                  <div className="w-14 h-10 rounded-xl bg-zinc-100 border border-dashed border-zinc-300 flex items-center justify-center text-[10px] font-bold text-zinc-400 shrink-0">
                    None
                  </div>
                )}
                <div className="flex items-center gap-2 flex-wrap">
                  <label className="px-3.5 py-2 rounded-xl bg-[#141519] text-white text-xs font-extrabold cursor-pointer">
                    {activeUploads > 0 ? 'Uploading...' : 'Upload Photo'}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          handleFileUploadToCallback(file, (url) => {
                            setEditingService((prev) =>
                              prev ? { ...prev, image_url: url } : prev
                            );
                            notify('Service photo uploaded');
                          });
                        }
                        e.target.value = '';
                      }}
                    />
                  </label>
                  {editingService.image_url && (
                    <button
                      type="button"
                      onClick={() =>
                        setEditingService({ ...editingService, image_url: '' })
                      }
                      className="px-3 py-2 rounded-xl bg-zinc-100 text-zinc-600 hover:text-rose-600 text-xs font-bold cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
              <input
                type="text"
                placeholder="Or paste image URL (https://...)"
                value={editingService.image_url || ''}
                onChange={(e) =>
                  setEditingService({ ...editingService, image_url: e.target.value })
                }
                className="w-full px-3.5 py-2 rounded-xl border border-zinc-200 text-xs font-semibold"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingService(null)}
                className="px-4 py-2 rounded-full bg-zinc-100 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={activeUploads > 0}
                onClick={async () => {
                  if (!editingService.title?.trim()) {
                    notify('Service title is required', 'error');
                    return;
                  }
                  const cleanService = {
                    ...editingService,
                    title: editingService.title.trim(),
                    description: (editingService.description ?? '').trim(),
                    image_url: (editingService.image_url ?? '').trim(),
                  };
                  const ok = editingService.id
                    ? await updateService(editingService.id, cleanService)
                    : await createService(cleanService);
                  if (!ok) {
                    notify(getLastError() || 'Could not save service', 'error');
                    return;
                  }
                  setEditingService(null);
                  notify('Service saved');
                }}
                className="px-5 py-2 rounded-full bg-[#141519] text-white text-xs font-extrabold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {activeUploads > 0 ? 'Uploading...' : 'Save Service'}
              </button>
            </div>
          </div>
        </div>
      )}

      {editingTestimonial && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white rounded-t-[26px] sm:rounded-3xl p-5 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-6 max-w-md w-full max-h-[90dvh] overflow-y-auto overscroll-contain shadow-2xl space-y-4">
            <h3 className="text-base font-extrabold">
              {editingTestimonial.id ? 'Edit Testimonial' : 'Add Testimonial'}
            </h3>
            <div>
              <label className="block text-xs font-extrabold mb-1">Client Name</label>
              <input
                type="text"
                value={editingTestimonial.client_name || ''}
                onChange={(e) =>
                  setEditingTestimonial({
                    ...editingTestimonial,
                    client_name: e.target.value,
                  })
                }
                className="w-full px-3.5 py-2 rounded-xl border border-zinc-200 text-xs font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold mb-1">Role / Company</label>
              <input
                type="text"
                value={editingTestimonial.client_company || editingTestimonial.client_role || ''}
                onChange={(e) =>
                  setEditingTestimonial({
                    ...editingTestimonial,
                    client_company: e.target.value,
                    client_role: e.target.value,
                  })
                }
                className="w-full px-3.5 py-2 rounded-xl border border-zinc-200 text-xs font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold mb-1.5">
                Client Profile Picture (Optional)
              </label>
              <div className="flex items-center gap-3 mb-2">
                {editingTestimonial.photo_url ? (
                  <img
                    src={editingTestimonial.photo_url}
                    alt={editingTestimonial.client_name || 'Client'}
                    className="w-11 h-11 rounded-full object-cover border border-zinc-200 shrink-0"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-full bg-zinc-100 border border-zinc-200 flex items-center justify-center text-xs font-extrabold text-zinc-500 shrink-0">
                    {(editingTestimonial.client_name || 'CL')
                      .split(' ')
                      .map((w) => w[0])
                      .join('')
                      .slice(0, 2)
                      .toUpperCase()}
                  </div>
                )}
                <div className="flex items-center gap-2 flex-wrap">
                  <label className="px-3.5 py-2 rounded-xl bg-[#141519] text-white text-xs font-extrabold cursor-pointer">
                    Upload Photo
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          handleFileUploadToCallback(file, (url) => {
                            setEditingTestimonial((prev) =>
                              prev ? { ...prev, photo_url: url } : prev
                            );
                            notify('Client photo uploaded');
                          });
                        }
                        e.target.value = '';
                      }}
                    />
                  </label>
                  {editingTestimonial.photo_url && (
                    <button
                      type="button"
                      onClick={() =>
                        setEditingTestimonial({ ...editingTestimonial, photo_url: '' })
                      }
                      className="px-3 py-2 rounded-xl bg-zinc-100 text-zinc-600 hover:text-rose-600 text-xs font-bold cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
              <input
                type="url"
                placeholder="Or paste image URL (https://...)"
                value={editingTestimonial.photo_url || ''}
                onChange={(e) =>
                  setEditingTestimonial({
                    ...editingTestimonial,
                    photo_url: e.target.value,
                  })
                }
                className="w-full px-3.5 py-2 rounded-xl border border-zinc-200 text-xs font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold mb-1">Client Quote</label>
              <textarea
                rows={3}
                value={editingTestimonial.quote || ''}
                onChange={(e) =>
                  setEditingTestimonial({ ...editingTestimonial, quote: e.target.value })
                }
                className="w-full px-3.5 py-2 rounded-xl border border-zinc-200 text-xs font-semibold"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingTestimonial(null)}
                className="px-4 py-2 rounded-full bg-zinc-100 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (!editingTestimonial.client_name?.trim()) {
                    notify('Client name is required', 'error');
                    return;
                  }
                  if (!editingTestimonial.quote?.trim()) {
                    notify('Client quote is required', 'error');
                    return;
                  }
                  const cleanTestimonial = {
                    ...editingTestimonial,
                    client_name: editingTestimonial.client_name.trim(),
                    quote: editingTestimonial.quote.trim(),
                  };
                  const ok = editingTestimonial.id
                    ? await updateTestimonial(editingTestimonial.id, cleanTestimonial)
                    : await createTestimonial(cleanTestimonial);
                  if (!ok) {
                    notify(getLastError() || 'Could not save testimonial', 'error');
                    return;
                  }
                  setEditingTestimonial(null);
                  notify('Testimonial saved');
                }}
                className="px-5 py-2 rounded-full bg-[#141519] text-white text-xs font-extrabold cursor-pointer"
              >
                Save Testimonial
              </button>
            </div>
          </div>
        </div>
      )}

      {editingFAQ && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white rounded-t-[26px] sm:rounded-3xl p-5 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-6 max-w-md w-full max-h-[90dvh] overflow-y-auto overscroll-contain shadow-2xl space-y-4">
            <h3 className="text-base font-extrabold">
              {editingFAQ.id ? 'Edit FAQ' : 'Add FAQ'}
            </h3>
            <div>
              <label className="block text-xs font-extrabold mb-1">Question</label>
              <input
                type="text"
                value={editingFAQ.question || ''}
                onChange={(e) =>
                  setEditingFAQ({ ...editingFAQ, question: e.target.value })
                }
                className="w-full px-3.5 py-2 rounded-xl border border-zinc-200 text-xs font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold mb-1">Answer</label>
              <textarea
                rows={3}
                value={editingFAQ.answer || ''}
                onChange={(e) =>
                  setEditingFAQ({ ...editingFAQ, answer: e.target.value })
                }
                className="w-full px-3.5 py-2 rounded-xl border border-zinc-200 text-xs font-semibold"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingFAQ(null)}
                className="px-4 py-2 rounded-full bg-zinc-100 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (!editingFAQ.question?.trim()) {
                    notify('FAQ question is required', 'error');
                    return;
                  }
                  if (!editingFAQ.answer?.trim()) {
                    notify('FAQ answer is required', 'error');
                    return;
                  }
                  const cleanFaq = {
                    ...editingFAQ,
                    question: editingFAQ.question.trim(),
                    answer: editingFAQ.answer.trim(),
                  };
                  const ok = editingFAQ.id
                    ? await updateFaq(editingFAQ.id, cleanFaq)
                    : await createFaq(cleanFaq);
                  if (!ok) {
                    notify(getLastError() || 'Could not save FAQ', 'error');
                    return;
                  }
                  setEditingFAQ(null);
                  notify('FAQ saved');
                }}
                className="px-5 py-2 rounded-full bg-[#141519] text-white text-xs font-extrabold cursor-pointer"
              >
                Save FAQ
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmDiscardModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white rounded-t-[26px] sm:rounded-3xl p-5 sm:p-7 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-7 max-w-md w-full max-h-[90dvh] overflow-y-auto overscroll-contain shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-[#141519]">
                  {confirmDiscardModal.title}
                </h3>
                <p className="text-xs text-zinc-500 mt-0.5">
                  {confirmDiscardModal.message}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDiscardModal(null)}
                className="px-4 py-2 rounded-full bg-zinc-100 text-xs font-bold cursor-pointer"
              >
                Keep Editing
              </button>
              <button
                type="button"
                onClick={confirmDiscardModal.onConfirm}
                className="px-5 py-2 rounded-full bg-rose-600 text-white text-xs font-extrabold cursor-pointer"
              >
                Discard Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
