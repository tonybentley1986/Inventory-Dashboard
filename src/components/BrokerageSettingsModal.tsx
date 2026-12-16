import React, { useState } from 'react';
import { X } from 'lucide-react';
import { BLUEPRINT_LIMITS, BrokerageSettings } from '../types/listing';

interface BrokerageSettingsModalProps {
  settings: BrokerageSettings;
  onSave: (next: BrokerageSettings) => void;
  onClose: () => void;
}

export function BrokerageSettingsModal({
  settings,
  onSave,
  onClose,
}: BrokerageSettingsModalProps) {
  const [draft, setDraft] = useState<BrokerageSettings>(settings);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(draft);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="brokerage-settings-title"
    >
      <div className="bg-white border border-[#E4E4E2] rounded-lg w-full max-w-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E4E4E2]">
          <div>
            <h2 id="brokerage-settings-title" className="text-base font-semibold text-[#141416]">
              Brokerage Defaults
            </h2>
            <p className="text-xs text-[#55575E] mt-0.5">
              Applied to new boat listings, canonical Squarespace URLs, and JSON-LD seller data.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close brokerage settings"
            className="p-2 text-[#55575E] hover:text-[#141416] rounded-md hover:bg-[#F6F6F5] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5 sm:col-span-2">
              <span className="text-xs font-medium text-[#141416]">Brokerage Name</span>
              <input
                type="text"
                required
                maxLength={BLUEPRINT_LIMITS.BROKERAGE_NAME_MAX}
                value={draft.brokerageName}
                onChange={(e) => setDraft({ ...draft, brokerageName: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
              />
            </label>

            <label className="block space-y-1.5 sm:col-span-2">
              <span className="text-xs font-medium text-[#141416]">Squarespace Website Base URL</span>
              <input
                type="url"
                maxLength={BLUEPRINT_LIMITS.BASE_URL_MAX}
                value={draft.siteBaseUrl}
                onChange={(e) => setDraft({ ...draft, siteBaseUrl: e.target.value })}
                placeholder="https://www.bentleydockside.com"
                className="w-full px-3 py-2 text-sm font-mono border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#141416]">Default Broker Name</span>
              <input
                type="text"
                maxLength={BLUEPRINT_LIMITS.BROKER_NAME_MAX}
                value={draft.defaultBrokerName}
                onChange={(e) => setDraft({ ...draft, defaultBrokerName: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#141416]">Default Broker Title</span>
              <input
                type="text"
                maxLength={BLUEPRINT_LIMITS.BROKER_TITLE_MAX}
                value={draft.defaultBrokerTitle}
                onChange={(e) => setDraft({ ...draft, defaultBrokerTitle: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#141416]">Default Phone</span>
              <input
                type="tel"
                maxLength={BLUEPRINT_LIMITS.PHONE_MAX}
                value={draft.defaultPhone}
                onChange={(e) => setDraft({ ...draft, defaultPhone: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#141416]">Default SMS Number</span>
              <input
                type="tel"
                maxLength={BLUEPRINT_LIMITS.PHONE_MAX}
                value={draft.defaultSmsPhone}
                onChange={(e) => setDraft({ ...draft, defaultSmsPhone: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
              />
            </label>

            <label className="block space-y-1.5 sm:col-span-2">
              <span className="text-xs font-medium text-[#141416]">Default Inquiry Email</span>
              <input
                type="email"
                maxLength={BLUEPRINT_LIMITS.EMAIL_MAX}
                value={draft.defaultEmail}
                onChange={(e) => setDraft({ ...draft, defaultEmail: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
              />
            </label>

            <label className="block space-y-1.5 sm:col-span-2">
              <span className="text-xs font-medium text-[#141416]">
                Default Form Submission Endpoint (Optional Formspree / Webhook URL)
              </span>
              <input
                type="url"
                maxLength={BLUEPRINT_LIMITS.ENDPOINT_MAX}
                value={draft.defaultFormEndpoint}
                onChange={(e) => setDraft({ ...draft, defaultFormEndpoint: e.target.value })}
                placeholder="https://formspree.io/f/your-id (leave blank to use email fallback)"
                className="w-full px-3 py-2 text-sm font-mono border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416]"
              />
            </label>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E4E4E2]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-[#141416] bg-white border border-[#D5D5D2] rounded-md hover:bg-[#F6F6F5] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-[#141416] rounded-md hover:bg-[#2B2C31] transition-colors cursor-pointer"
            >
              Save Defaults
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
