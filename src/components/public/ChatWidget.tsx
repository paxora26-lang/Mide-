import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { useCMS } from '../../context/CMSContext';
import { buildWhatsAppClickToChatUrl } from '../../utils/logic';

export const SELECTED_PACKAGE_STORAGE_KEY = 'davi_selected_package_v1';
export const PACKAGE_SELECTED_EVENT = 'davi:package-selected';

export function setGlobalSelectedPackage(packageName: string | null) {
  try {
    if (packageName && packageName.trim()) {
      sessionStorage.setItem(SELECTED_PACKAGE_STORAGE_KEY, packageName.trim());
    } else {
      sessionStorage.removeItem(SELECTED_PACKAGE_STORAGE_KEY);
    }
    window.dispatchEvent(
      new CustomEvent(PACKAGE_SELECTED_EVENT, { detail: { packageName } })
    );
  } catch {
    // Ignore storage access errors in restricted webviews
  }
}

export interface ChatWidgetProps {
  selectedPackage?: string | null;
  hidden?: boolean;
}

export const ChatWidget: React.FC<ChatWidgetProps> = ({
  selectedPackage: propSelectedPackage,
  hidden = false,
}) => {
  const { content } = useCMS();
  const { settings } = content;

  const [storedPackage, setStoredPackage] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem(SELECTED_PACKAGE_STORAGE_KEY);
    } catch {
      return null;
    }
  });

  useEffect(() => {
    const handlePackageSelected = (e: Event) => {
      const customEvent = e as CustomEvent<{ packageName?: string | null }>;
      if (customEvent.detail !== undefined) {
        setStoredPackage(customEvent.detail.packageName || null);
      } else {
        try {
          setStoredPackage(sessionStorage.getItem(SELECTED_PACKAGE_STORAGE_KEY));
        } catch {
          // Ignore
        }
      }
    };

    window.addEventListener(PACKAGE_SELECTED_EVENT, handlePackageSelected);
    return () => window.removeEventListener(PACKAGE_SELECTED_EVENT, handlePackageSelected);
  }, []);

  // Respect CMS visibility toggle
  const isEnabled =
    settings.whatsapp_button_enabled !== false && settings.chat_widget_enabled !== false;

  if (!isEnabled || hidden) {
    return null;
  }

  const activePackage = propSelectedPackage || storedPackage;

  const rawPhone =
    settings.whatsapp_number ||
    settings.chat_owner_whatsapp ||
    settings.contact_whatsapp ||
    '5581900002418';

  const rawDefaultMessage =
    settings.whatsapp_default_message ||
    settings.chat_welcome_message ||
    "Hello! I'm interested in your photography services.";

  const whatsappHref = buildWhatsAppClickToChatUrl({
    phone: rawPhone,
    defaultMessage: rawDefaultMessage,
    selectedPackage: activePackage,
  });

  return (
    <div
      className="fixed right-3 bottom-[calc(0.875rem_+_env(safe-area-inset-bottom))] md:bottom-4 md:right-4 z-40 pointer-events-none select-none"
      data-testid="whatsapp-floating-container"
    >
      <div className="relative flex flex-row-reverse items-center">
        <motion.a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          data-testid="whatsapp-click-to-chat"
          aria-label={
            activePackage
              ? `Chat on WhatsApp about the ${activePackage} package`
              : `Chat with ${settings.creator_name || 'Davi Arraes'} on WhatsApp`
          }
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1], delay: 0.15 }}
          whileHover={{ y: -2, scale: 1.04 }}
          whileTap={{ scale: 0.95 }}
          className="peer pointer-events-auto group relative flex items-center justify-center w-[50px] h-[50px] md:w-12 md:h-12 rounded-full bg-[#151813]/95 hover:bg-[#1C2119] text-[#C5FF3D] border border-white/14 hover:border-[#C5FF3D]/60 shadow-[0_12px_28px_rgba(0,0,0,0.75)] backdrop-blur-xl transition-colors cursor-pointer"
        >
          <span className="relative flex items-center justify-center">
            <svg
              viewBox="0 0 24 24"
              className="w-[22px] h-[22px] md:w-[21px] md:h-[21px] fill-current transition-transform duration-200 group-hover:scale-105"
              aria-hidden="true"
            >
              <path d="M12.031 2c-5.516 0-9.969 4.453-9.969 9.969 0 1.766.469 3.484 1.359 5.016L2 22l5.141-1.344c1.484.813 3.172 1.25 4.891 1.25 5.516 0 9.969-4.453 9.969-9.969S17.547 2 12.031 2zm5.828 14.125c-.25.703-1.453 1.344-2.016 1.422-.516.078-1.172.109-1.906-.125-.453-.141-1.031-.328-1.766-.641-3.094-1.344-5.109-4.469-5.266-4.672-.156-.203-1.266-1.688-1.266-3.219 0-1.531.797-2.281 1.078-2.594.281-.313.609-.391.813-.391.203 0 .406.016.578.016.188 0 .438-.078.688.516.25.609.859 2.094.938 2.25.078.156.125.344.031.547-.094.203-.141.328-.297.5-.156.172-.313.391-.453.516-.156.141-.313.313-.141.609.172.297.766 1.266 1.641 2.047 1.125 1.016 2.078 1.328 2.375 1.484.297.156.469.125.641-.078.172-.203.75-.875.953-1.172.203-.297.406-.25.688-.156.281.094 1.766.828 2.063.984.297.156.5.234.578.359.078.125.078.734-.172 1.438z" />
            </svg>
          </span>

          {activePackage && (
            <span className="absolute top-1 right-1 w-2.5 h-2.5 rounded-full bg-[#C5FF3D] ring-2 ring-[#151813]" />
          )}
        </motion.a>

        {/* Subtle Hover Label (Desktop only — stays invisible at rest so it never covers pricing cards or content) */}
        <div
          aria-hidden="true"
          className="hidden md:flex items-center gap-2 mr-2.5 px-3.5 py-2 rounded-full bg-[#151813]/95 border border-white/12 shadow-xl backdrop-blur-xl opacity-0 translate-x-1.5 pointer-events-none transition-all duration-200 peer-hover:opacity-100 peer-hover:translate-x-0"
        >
          <span className="text-xs font-semibold text-[#F6F7F3] whitespace-nowrap">
            {activePackage ? `Ask about ${activePackage}` : 'WhatsApp Studio'}
          </span>
          {activePackage && (
            <span
              data-testid="whatsapp-selected-package-badge"
              className="w-1.5 h-1.5 rounded-full bg-[#C5FF3D] shrink-0"
            />
          )}
        </div>
      </div>
    </div>
  );
};
