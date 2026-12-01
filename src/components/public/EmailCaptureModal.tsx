import React, { useState, useEffect, useRef } from 'react';
import { CheckCircle2, Mail, ShieldCheck } from 'lucide-react';
import { useCMS } from '../../context/CMSContext';
import { PhotographyInterest } from '../../types/database';
import { setGlobalSelectedPackage } from './ChatWidget';
import { normalizeNairaSymbol, resolveDisplayCreatorName, shouldShowEntryPopup } from '../../utils/logic';
import { Modal } from '../ui/Modal';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import { Checkbox } from '../ui/Checkbox';
import { Button } from '../ui/Button';
import { Alert } from '../ui/Alert';

const STORAGE_KEY_LAST_SHOWN = 'davi_studio_email_modal_last_shown_v2';
const STORAGE_KEY_DISMISSED = 'davi_studio_email_modal_dismissed_v1';
const STORAGE_KEY_SUBSCRIBED = 'davi_studio_email_subscribed_v1';

interface EmailCaptureModalProps {
  forceOpen?: boolean;
  onCloseForce?: () => void;
}

const INTEREST_OPTIONS: { value: PhotographyInterest; label: string }[] = [
  { value: 'Commercial', label: 'Commercial & Brand' },
  { value: 'Product', label: 'Product & Still Life' },
  { value: 'Fashion', label: 'Fashion Editorial' },
  { value: 'Wedding', label: 'Signature Wedding' },
  { value: 'Portrait', label: 'Executive Portraits' },
  { value: 'Event', label: 'Events & Architecture' },
  { value: 'General', label: 'General Inquiry' },
];

export const EmailCaptureModal: React.FC<EmailCaptureModalProps> = ({
  forceOpen = false,
  onCloseForce,
}) => {
  const { content, subscribeMarketing } = useCMS();
  const { packages, settings } = content;
  const publishedPackages = packages
    .filter((p) => p.published !== false)
    .sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0));

  const [isOpen, setIsOpen] = useState(false);
  const hasAutoTriggeredRef = useRef(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [interest, setInterest] = useState<PhotographyInterest>('Commercial');
  const [packageInterest, setPackageInterest] = useState<string>(
    publishedPackages.find((p) => p.is_popular)?.name || publishedPackages[0]?.name || 'Undecided'
  );
  const [preferredDate, setPreferredDate] = useState('');
  const [consentGranted, setConsentGranted] = useState(true);
  const [honeypot, setHoneypot] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submittedMessage, setSubmittedMessage] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Keep default selected package aligned when CMS packages load or change
  useEffect(() => {
    if (
      publishedPackages.length > 0 &&
      packageInterest !== 'Custom Production Quote' &&
      packageInterest !== 'Undecided' &&
      !publishedPackages.some((p) => p.name === packageInterest)
    ) {
      setPackageInterest(
        publishedPackages.find((p) => p.is_popular)?.name || publishedPackages[0].name
      );
    }
  }, [publishedPackages, packageInterest]);

  const isAutoCaptureEnabled = settings.email_capture_enabled !== false;
  const captureDelayMs =
    settings.email_capture_delay_seconds !== undefined
      ? Math.max(0, settings.email_capture_delay_seconds * 1000)
      : 800;

  useEffect(() => {
    if (forceOpen) {
      setIsOpen(true);
      return;
    }

    if (hasAutoTriggeredRef.current || !isAutoCaptureEnabled) {
      return;
    }

    let subscribed = false;
    let lastShownAt: string | null = null;
    try {
      subscribed = Boolean(localStorage.getItem(STORAGE_KEY_SUBSCRIBED));
      const storedLastShown = localStorage.getItem(STORAGE_KEY_LAST_SHOWN);
      const storedLegacyDismissed = localStorage.getItem(STORAGE_KEY_DISMISSED);
      if (storedLastShown && storedLegacyDismissed) {
        const t1 = Date.parse(storedLastShown);
        const t2 = Date.parse(storedLegacyDismissed);
        lastShownAt =
          Number.isFinite(t1) && Number.isFinite(t2)
            ? t1 >= t2
              ? storedLastShown
              : storedLegacyDismissed
            : storedLastShown;
      } else {
        lastShownAt = storedLastShown || storedLegacyDismissed;
      }
    } catch {
      // Ignore storage access errors
    }

    const eligible = shouldShowEntryPopup({
      enabled: isAutoCaptureEnabled,
      forceOpen: false,
      subscribed,
      lastShownAt,
    });

    if (!eligible) {
      hasAutoTriggeredRef.current = true;
      return;
    }

    let timer: number | undefined;

    const scheduleOpen = () => {
      if (hasAutoTriggeredRef.current) return;
      timer = window.setTimeout(() => {
        if (hasAutoTriggeredRef.current) return;
        hasAutoTriggeredRef.current = true;
        try {
          localStorage.setItem(STORAGE_KEY_LAST_SHOWN, new Date().toISOString());
        } catch {
          // Ignore storage write errors
        }
        setIsOpen(true);
      }, captureDelayMs);
    };

    const isIntroActive =
      Boolean((window as unknown as { __midecoysIntroActive?: boolean }).__midecoysIntroActive) ||
      Boolean(document.getElementById('midecoys-intro'));

    if (isIntroActive) {
      window.addEventListener('midecoys:intro:closed', scheduleOpen, { once: true });
      return () => {
        window.removeEventListener('midecoys:intro:closed', scheduleOpen);
        if (timer !== undefined) window.clearTimeout(timer);
      };
    }

    scheduleOpen();

    return () => {
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [forceOpen, isAutoCaptureEnabled, captureDelayMs]);

  const handleDismiss = () => {
    setIsOpen(false);
    hasAutoTriggeredRef.current = true;
    const nowIso = new Date().toISOString();
    try {
      localStorage.setItem(STORAGE_KEY_LAST_SHOWN, nowIso);
      localStorage.setItem(STORAGE_KEY_DISMISSED, nowIso);
    } catch {
      // Ignore
    }
    if (onCloseForce) onCloseForce();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setSubmitting(true);

    const res = await subscribeMarketing({
      full_name: fullName,
      email,
      phone,
      photography_interest: interest,
      package_interest: packageInterest,
      preferred_session_date: preferredDate,
      consent_granted: consentGranted,
      source: 'first_visit_modal',
      website_honeypot: honeypot,
    });

    setSubmitting(false);

    if (res.ok) {
      setSubmittedMessage(
        res.message ||
          `Welcome to ${resolveDisplayCreatorName(settings)}! Your photography guide and package brochure have been sent to your inbox.`
      );
      try {
        localStorage.setItem(STORAGE_KEY_SUBSCRIBED, email);
      } catch {
        // Ignore
      }
    } else {
      setErrors(res.errors || { form: 'Please verify your details and try again.' });
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleDismiss}
      eyebrow="Studio Guide · Pricing Rates"
      title={
        submittedMessage
          ? 'Guide Dispatched'
          : settings.email_capture_headline ||
            'Receive Our Photography Guide & Instant Package Rates'
      }
      maxWidth="md"
      darkTheme={true}
    >
      {submittedMessage ? (
        <div className="py-4 text-center space-y-5" data-testid="email-capture-success">
          <div className="w-14 h-14 rounded-2xl bg-[#C5FF3D]/15 border border-[#C5FF3D]/40 flex items-center justify-center mx-auto text-[#C5FF3D]">
            <CheckCircle2 className="w-7 h-7" aria-hidden="true" />
          </div>
          <h3 className="font-display text-xl sm:text-2xl font-semibold text-[#F6F7F3]">
            Your Studio Guide Is on the Way!
          </h3>
          <p className="text-sm text-[#A9AEA4] leading-relaxed max-w-md mx-auto">
            {submittedMessage}
          </p>
          <div className="p-4 rounded-2xl bg-[#090A08] border border-white/10 text-left text-xs text-[#A9AEA4] space-y-1.5">
            <div className="flex justify-between gap-2">
              <span>Recipient:</span>
              <span className="text-[#F6F7F3] font-medium truncate">{email}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span>Selected Interest:</span>
              <span className="text-[#C5FF3D] font-semibold truncate">{interest}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span>Package Brochure:</span>
              <span className="text-[#F6F7F3] font-medium truncate">{packageInterest}</span>
            </div>
          </div>
          <Button variant="primary" size="lg" fullWidth onClick={handleDismiss}>
            Continue Exploring Portfolio
          </Button>
        </div>
      ) : (
        <div className="space-y-5">
          <p className="text-xs sm:text-sm text-[#A9AEA4] leading-relaxed">
            {settings.email_capture_subtext ? (
              settings.email_capture_subtext
            ) : (
              <>
                Tell us what kind of session you are planning with{' '}
                <span className="text-[#F6F7F3] font-medium">
                  {resolveDisplayCreatorName(settings)}
                </span>{' '}
                and receive an instant welcome email with lighting lookbooks, turnaround timelines,
                and package rates.
              </>
            )}
          </p>

          {errors.form && (
            <Alert variant="error" darkTheme={true}>
              {errors.form}
            </Alert>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {/* Anti-spam honeypot */}
            <input
              type="text"
              name="website_honeypot"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
              tabIndex={-1}
              autoComplete="off"
              className="hidden"
              aria-hidden="true"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <Input
                id="capture-full-name"
                label="Full Name"
                type="text"
                required
                autoComplete="name"
                placeholder="e.g. Clara Monteiro"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                error={errors.full_name}
              />

              <Input
                id="capture-email"
                label="Email Address"
                type="email"
                required
                inputMode="email"
                autoComplete="email"
                placeholder="you@company.com"
                leftIcon={<Mail className="w-4 h-4" />}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                error={errors.email}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <Select
                id="capture-interest"
                label="Photography Interest"
                required
                value={interest}
                onChange={(e) => setInterest(e.target.value as PhotographyInterest)}
              >
                {INTEREST_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value} className="bg-[#151813] text-[#F6F7F3]">
                    {opt.label}
                  </option>
                ))}
              </Select>

              <Select
                id="capture-package"
                label="Preferred Package"
                value={packageInterest}
                onChange={(e) => {
                  setPackageInterest(e.target.value);
                  setGlobalSelectedPackage(e.target.value);
                }}
              >
                {publishedPackages.map((pkg) => (
                  <option key={pkg.id} value={pkg.name} className="bg-[#151813] text-[#F6F7F3]">
                    {pkg.name} ({normalizeNairaSymbol(pkg.currency || settings.currency_symbol)}
                    {pkg.price.toLocaleString('en-US')})
                  </option>
                ))}
                <option value="Custom Production Quote" className="bg-[#151813] text-[#F6F7F3]">
                  Custom Production Quote
                </option>
                <option value="Undecided" className="bg-[#151813] text-[#F6F7F3]">
                  Undecided · Help Me Choose
                </option>
              </Select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <Input
                id="capture-phone"
                label="WhatsApp / Phone (Optional)"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="+234 800 000 0000"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />

              <Input
                id="capture-date"
                label="Target Shoot Date (Optional)"
                type="date"
                value={preferredDate}
                onChange={(e) => setPreferredDate(e.target.value)}
              />
            </div>

            <Checkbox
              checked={consentGranted}
              onChange={(e) => setConsentGranted(e.target.checked)}
              error={errors.consent_granted}
              label="I agree to receive the studio photography guide, package rates, and booking availability updates by email. You can unsubscribe with one click at any time."
            />

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
              <Button
                type="submit"
                variant="primary"
                size="lg"
                hasArrow
                loading={submitting}
                data-testid="email-capture-submit"
                className="w-full sm:flex-1"
              >
                {submitting ? 'Sending Your Guide...' : 'Send Me the Studio Guide'}
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="lg"
                onClick={handleDismiss}
                className="w-full sm:w-auto"
              >
                Maybe Later
              </Button>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-[#A9AEA4] pt-1 text-center">
              <ShieldCheck className="w-3.5 h-3.5 text-[#C5FF3D] shrink-0" aria-hidden="true" />
              <span>Zero spam · Protected under LGPD/GDPR · Instant delivery</span>
            </div>
          </form>
        </div>
      )}
    </Modal>
  );
};
