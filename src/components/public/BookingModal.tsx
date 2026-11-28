import React, { useState, useEffect, useMemo } from 'react';
import { Modal } from '../ui/Modal';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import { Textarea } from '../ui/Textarea';
import { Button } from '../ui/Button';
import { CheckCircle2, MessageCircle, ArrowUpRight, Shield } from 'lucide-react';
import { ProjectEnquiry } from '../../types/database';
import { useCMS } from '../../context/CMSContext';
import {
  buildBookingWhatsAppUrl,
  formatCurrency,
  getPackageCategories,
  normalizeNairaSymbol,
  selectPublishedContent,
  validateEnquiry,
  BookingWhatsAppPayload,
} from '../../utils/logic';

export interface BookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialProjectType?: string;
  onSubmitEnquiry: (
    enquiry: Partial<ProjectEnquiry>
  ) => Promise<{ ok: boolean; message?: string; errors?: Record<string, string> }>;
}

interface ResolvedSelection {
  value: string;
  selectionType: 'category' | 'package' | 'project';
  selectedLabel: string;
  categoryName?: string;
  packageName?: string;
  packagePriceFormatted?: string;
  budgetRange?: string;
}

export const BookingModal: React.FC<BookingModalProps> = ({
  isOpen,
  onClose,
  initialProjectType = '',
  onSubmitEnquiry,
}) => {
  const { content } = useCMS();
  const publicContent = useMemo(() => selectPublishedContent(content), [content]);
  const { settings, packages: publishedPackages, categories, portfolio } = publicContent;

  const currencySymbol = normalizeNairaSymbol(settings.currency_symbol);

  // All available categories of work from published CMS categories, packages, and portfolio
  const workCategories = useMemo(() => {
    const base = getPackageCategories(publishedPackages, categories);
    const seen = new Set(base.map((c) => c.toLowerCase()));
    const hiddenNames = new Set(
      (content.categories || [])
        .filter((c) => c.visibility === false)
        .map((c) => c.name.trim().toLowerCase())
    );
    const merged = [...base];
    (portfolio || []).forEach((item) => {
      const cat = (item.category || '').trim();
      if (cat && !hiddenNames.has(cat.toLowerCase()) && !seen.has(cat.toLowerCase())) {
        seen.add(cat.toLowerCase());
        merged.push(cat);
      }
    });
    return merged;
  }, [publishedPackages, categories, content.categories, portfolio]);

  const resolveInitialSelectionValue = (rawTitle?: string): string => {
    const clean = (rawTitle || '').trim();
    if (clean) {
      const matchedPkg = publishedPackages.find(
        (p) => p.name.trim().toLowerCase() === clean.toLowerCase()
      );
      if (matchedPkg) return `package::${matchedPkg.id}`;

      const matchedCat = workCategories.find(
        (c) => c.trim().toLowerCase() === clean.toLowerCase()
      );
      if (matchedCat) return `category::${matchedCat}`;

      return `project::${clean}`;
    }
    return `category::${workCategories[0] || 'Commercial'}`;
  };

  const [formData, setFormData] = useState({
    client_name: '',
    client_email: '',
    selection_value: resolveInitialSelectionValue(initialProjectType),
    preferred_date: '',
    message: '',
  });

  const [loading, setLoading] = useState(false);
  const [submittedState, setSubmittedState] = useState<{
    whatsappUrl: string;
    summary: {
      clientName: string;
      clientEmail: string;
      selectionTitle: string;
      categoryName?: string;
      preferredDate?: string;
      message: string;
    };
  } | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Sync dropdown selection whenever modal opens or initialProjectType changes
  useEffect(() => {
    if (isOpen) {
      setSubmittedState(null);
      setErrors({});
      setFormData((prev) => ({
        ...prev,
        selection_value: resolveInitialSelectionValue(initialProjectType),
      }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialProjectType, workCategories.join('|'), publishedPackages.length]);

  const customReferenceOption = useMemo(() => {
    if (formData.selection_value.startsWith('project::')) {
      return formData.selection_value.slice('project::'.length);
    }
    const cleanInit = (initialProjectType || '').trim();
    if (!cleanInit) return null;
    const isPkg = publishedPackages.some(
      (p) => p.name.trim().toLowerCase() === cleanInit.toLowerCase()
    );
    const isCat = workCategories.some(
      (c) => c.trim().toLowerCase() === cleanInit.toLowerCase()
    );
    return !isPkg && !isCat ? cleanInit : null;
  }, [formData.selection_value, initialProjectType, publishedPackages, workCategories]);

  const resolveCurrentSelection = (val: string): ResolvedSelection => {
    if (val.startsWith('package::')) {
      const pkgId = val.slice('package::'.length);
      const pkg = publishedPackages.find((p) => p.id === pkgId);
      if (pkg) {
        const formattedPrice = formatCurrency(pkg.price, currencySymbol);
        return {
          value: val,
          selectionType: 'package',
          selectedLabel: `${pkg.name} (${formattedPrice})`,
          categoryName: pkg.category || 'Commercial',
          packageName: pkg.name,
          packagePriceFormatted: formattedPrice,
          budgetRange: formattedPrice,
        };
      }
    }

    if (val.startsWith('project::')) {
      const title = val.slice('project::'.length).trim();
      return {
        value: val,
        selectionType: 'project',
        selectedLabel: title || workCategories[0] || 'Commercial',
      };
    }

    const catName = val.startsWith('category::')
      ? val.slice('category::'.length).trim()
      : val.trim() || workCategories[0] || 'Commercial';

    return {
      value: `category::${catName}`,
      selectionType: 'category',
      selectedLabel: catName,
      categoryName: catName,
    };
  };

  const handleCloseModal = () => {
    setSubmittedState(null);
    setErrors({});
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    const validation = validateEnquiry({
      client_name: formData.client_name,
      client_email: formData.client_email,
      message: formData.message,
    });

    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    const resolved = resolveCurrentSelection(formData.selection_value);

    const rawPhone =
      settings.whatsapp_number ||
      settings.chat_owner_whatsapp ||
      settings.contact_whatsapp ||
      '5581900002418';

    const whatsappPayload: BookingWhatsAppPayload = {
      phone: rawPhone,
      brandName: settings.brand_name || 'davi.arraes',
      clientName: formData.client_name.trim(),
      clientEmail: formData.client_email.trim(),
      selectionType: resolved.selectionType,
      selectedLabel: resolved.selectedLabel,
      categoryName: resolved.categoryName,
      packageName: resolved.packageName,
      packagePriceFormatted: resolved.packagePriceFormatted,
      preferredDate: formData.preferred_date.trim() || undefined,
      message: formData.message.trim(),
    };

    const whatsappUrl = buildBookingWhatsAppUrl(whatsappPayload);

    // Trigger WhatsApp forwarding synchronously within the user submit gesture (without window.open)
    try {
      const link = document.createElement('a');
      link.href = whatsappUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch {
      // Fallback button remains visible on the confirmation screen
    }

    setLoading(true);
    const composedMessage = formData.preferred_date
      ? `[Target date: ${formData.preferred_date}] ${formData.message.trim()}`
      : formData.message.trim();

    const enquiryProjectType =
      resolved.selectionType === 'package' && resolved.categoryName
        ? `${resolved.categoryName} · ${resolved.packageName}`
        : resolved.selectedLabel;

    try {
      await onSubmitEnquiry({
        client_name: formData.client_name.trim(),
        client_email: formData.client_email.trim(),
        project_type: enquiryProjectType,
        budget_range: resolved.budgetRange || '',
        date_preference: formData.preferred_date,
        message: composedMessage,
      });
    } finally {
      setLoading(false);
    }

    setSubmittedState({
      whatsappUrl,
      summary: {
        clientName: formData.client_name.trim(),
        clientEmail: formData.client_email.trim(),
        selectionTitle: resolved.selectedLabel,
        categoryName:
          resolved.selectionType === 'package' ? resolved.categoryName : undefined,
        preferredDate: formData.preferred_date.trim() || undefined,
        message: formData.message.trim(),
      },
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleCloseModal}
      title="Request a Production Quote"
      maxWidth="md"
      darkTheme={true}
    >
      {submittedState ? (
        <div className="py-4 text-center space-y-4 animate-fadeIn">
          <div className="w-12 h-12 rounded-full bg-[#C5FF3D]/15 text-[#C5FF3D] flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-6 h-6" />
          </div>

          <div className="space-y-1">
            <h3 className="text-xl font-semibold text-[#F6F7F3] font-display">
              Ready to Send on WhatsApp
            </h3>
            <p className="text-xs sm:text-sm text-[#A9AEA4] max-w-sm mx-auto">
              Your quote request has been saved and pre-filled with your exact selected details for WhatsApp.
            </p>
          </div>

          <div className="rounded-2xl bg-[#090A08] border border-white/10 p-4 text-left space-y-2 text-xs">
            <div className="flex items-start justify-between gap-3">
              <span className="text-[#A0A49B] shrink-0">Selection</span>
              <span className="font-semibold text-[#C5FF3D] text-right min-w-0 break-words">
                {submittedState.summary.categoryName
                  ? `${submittedState.summary.categoryName} · ${submittedState.summary.selectionTitle}`
                  : submittedState.summary.selectionTitle}
              </span>
            </div>
            <div className="flex items-start justify-between gap-3">
              <span className="text-[#A0A49B] shrink-0">Client</span>
              <span className="text-[#F6F7F3] font-medium text-right min-w-0 break-all">
                {submittedState.summary.clientName} ({submittedState.summary.clientEmail})
              </span>
            </div>
            {submittedState.summary.preferredDate && (
              <div className="flex items-start justify-between gap-3">
                <span className="text-[#A0A49B] shrink-0">Target Date</span>
                <span className="text-[#F6F7F3] font-medium text-right">
                  {submittedState.summary.preferredDate}
                </span>
              </div>
            )}
            <div className="pt-2 border-t border-white/8">
              <span className="text-[#A0A49B] block mb-1">Project Scope</span>
              <p className="text-[#F6F7F3]/90 leading-relaxed whitespace-pre-wrap">
                {submittedState.summary.message}
              </p>
            </div>
          </div>

          <div className="space-y-2.5 pt-1">
            <a
              href={submittedState.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="booking-whatsapp-forward-link"
              className="w-full h-12 px-5 rounded-full bg-[#C5FF3D] hover:bg-[#B4F02B] text-[#090A08] font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors shadow-lg"
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span>Open in WhatsApp</span>
              <ArrowUpRight className="w-4 h-4 shrink-0" />
            </a>

            <button
              type="button"
              onClick={handleCloseModal}
              className="w-full min-h-[44px] rounded-full text-xs font-semibold text-[#A9AEA4] hover:text-[#F6F7F3] transition-colors cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Your Name"
              name="name"
              autoComplete="name"
              enterKeyHint="next"
              required
              placeholder="Clara Monteiro"
              value={formData.client_name}
              onChange={(e) => setFormData({ ...formData, client_name: e.target.value })}
              error={errors.client_name}
            />
            <Input
              label="Your Email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              enterKeyHint="next"
              required
              placeholder="clara@company.com"
              value={formData.client_email}
              onChange={(e) => setFormData({ ...formData, client_email: e.target.value })}
              error={errors.client_email}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            <div className="sm:col-span-7">
              <Select
                id="project-or-package"
                name="project_or_package"
                label="Project or Package"
                required
                value={formData.selection_value}
                onChange={(e) =>
                  setFormData({ ...formData, selection_value: e.target.value })
                }
              >
                <optgroup label="Categories of Work" className="bg-[#151813] text-[#F6F7F3]">
                  {workCategories.map((categoryName) => (
                    <option
                      key={`cat-${categoryName}`}
                      value={`category::${categoryName}`}
                      className="bg-[#151813] text-[#F6F7F3]"
                    >
                      {categoryName}
                    </option>
                  ))}
                </optgroup>

                {publishedPackages.length > 0 && (
                  <optgroup label="Packages" className="bg-[#151813] text-[#F6F7F3]">
                    {publishedPackages.map((pkg) => (
                      <option
                        key={`pkg-${pkg.id}`}
                        value={`package::${pkg.id}`}
                        className="bg-[#151813] text-[#F6F7F3]"
                      >
                        {pkg.name} — {pkg.category || 'Commercial'} (
                        {formatCurrency(pkg.price, currencySymbol)})
                      </option>
                    ))}
                  </optgroup>
                )}

                {customReferenceOption && (
                  <optgroup label="Selected Reference" className="bg-[#151813] text-[#F6F7F3]">
                    <option
                      value={`project::${customReferenceOption}`}
                      className="bg-[#151813] text-[#F6F7F3]"
                    >
                      {customReferenceOption}
                    </option>
                  </optgroup>
                )}
              </Select>
            </div>

            <div className="sm:col-span-5">
              <Input
                label="Target Date (optional)"
                type="date"
                value={formData.preferred_date}
                onChange={(e) => setFormData({ ...formData, preferred_date: e.target.value })}
              />
            </div>
          </div>

          <Textarea
            label="Project Scope & Timeline"
            required
            rows={3}
            enterKeyHint="send"
            placeholder="Describe the number of products/looks, location, or target launch date..."
            value={formData.message}
            onChange={(e) => setFormData({ ...formData, message: e.target.value })}
            error={errors.message}
          />

          <div className="pt-2">
            <Button
              type="submit"
              variant="primary"
              size="lg"
              hasArrow
              loading={loading}
              fullWidth
            >
              {loading ? 'Preparing WhatsApp...' : 'Send Request via WhatsApp'}
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-2 justify-center text-[11px] text-[#A0A49B] pt-1 text-center">
            <Shield className="w-3.5 h-3.5 text-[#C5FF3D] shrink-0" />
            <span>Your selected category & details are forwarded directly to WhatsApp.</span>
          </div>
        </form>
      )}
    </Modal>
  );
};
