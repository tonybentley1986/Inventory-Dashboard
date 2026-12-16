import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  FileCode2,
  Globe,
} from 'lucide-react';
import { BoatListing, BrokerageSettings, formatCurrency } from '../types/listing';
import { generateSquarespaceBundle } from '../lib/squarespaceGenerator';

interface SeoAndExportViewProps {
  listing: BoatListing;
  allListings: BoatListing[];
  settings: BrokerageSettings;
}

export function SeoAndExportView({
  listing,
  allListings,
  settings,
}: SeoAndExportViewProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [activeCodeTab, setActiveCodeTab] = useState<'squarespace' | 'jsonld'>('squarespace');

  const bundle = useMemo(
    () => generateSquarespaceBundle(listing, allListings, settings),
    [listing, allListings, settings]
  );

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2200);
    } catch {
      // Fallback textarea selection
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2200);
    }
  };

  const handleDownloadHtml = () => {
    const blob = new Blob([bundle.squarespaceCodeBlock], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${listing.urlSlug || listing.id}-squarespace-block.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const formattedBreadcrumb = useMemo(() => {
    try {
      const parsed = new URL(bundle.canonicalUrl);
      const segments = parsed.pathname.split('/').filter(Boolean);
      return `${parsed.hostname}${segments.length ? ` › ${segments.join(' › ')}` : ''}`;
    } catch {
      return bundle.canonicalUrl;
    }
  }, [bundle.canonicalUrl]);

  const kbSize = (bundle.htmlByteSize / 1024).toFixed(1);

  return (
    <div className="max-w-[1320px] mx-auto px-6 py-8 space-y-8">
      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#55575E] mb-1">
            SEO Preview &amp; Export · {listing.title}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#141416]">
            Squarespace Export &amp; Search Preview
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleDownloadHtml}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#141416] bg-white border border-[#D5D5D2] rounded-md hover:border-[#141416] transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Download .html
          </button>
          <button
            type="button"
            onClick={() => void copyText('main-code', bundle.squarespaceCodeBlock)}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#141416] rounded-md hover:bg-[#2B2C31] transition-colors cursor-pointer"
          >
            {copiedKey === 'main-code' ? (
              <>
                <Check className="w-4 h-4" />
                Squarespace Code Copied
              </>
            ) : (
              <>
                <Code2 className="w-4 h-4" />
                Copy Squarespace Code
              </>
            )}
          </button>
        </div>
      </div>

      {/* Top Grid: Google SERP Preview + Squarespace Page Settings */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Google Search Result Preview */}
        <section className="bg-white border border-[#E4E4E2] rounded-lg p-6 space-y-5">
          <div className="flex items-center justify-between gap-3 border-b border-[#E4E4E2] pb-3.5">
            <h2 className="text-base font-semibold text-[#141416]">Google Search Result Preview</h2>
            <span className="text-xs text-[#55575E]">Rich Product Snippet</span>
          </div>

          <div className="p-5 bg-[#FAFAF9] border border-[#E4E4E2] rounded-md space-y-1.5">
            <div className="flex items-center gap-2 text-xs text-[#3C4043]">
              <span className="w-6 h-6 rounded-full bg-[#141416] text-white inline-flex items-center justify-center shrink-0">
                <Globe className="w-3.5 h-3.5" />
              </span>
              <div className="min-w-0">
                <p className="font-medium text-[#141416] leading-tight">
                  {settings.brokerageName}
                </p>
                <p className="text-[11px] text-[#55575E] truncate">{formattedBreadcrumb}</p>
              </div>
            </div>

            <h3 className="text-lg font-medium text-[#1A0DAB] leading-snug pt-1">
              {bundle.seoTitle}
            </h3>

            <p className="text-xs text-[#55575E] tabular-nums">
              {listing.price > 0 ? formatCurrency(listing.price, listing.currency) : 'Price on Request'} ·{' '}
              {listing.status === 'available'
                ? 'In stock'
                : listing.status === 'pending'
                  ? 'Limited availability'
                  : 'Sold out'}{' '}
              · {listing.make} {listing.model}
            </p>

            <p className="text-sm text-[#4D5156] leading-relaxed">{bundle.seoDescription}</p>
          </div>

          {/* Technical SEO Checklist */}
          <div className="space-y-2.5 pt-2">
            <h3 className="text-xs font-semibold text-[#55575E]">
              Technical SEO &amp; Core Web Vitals Verification
            </h3>
            <ul className="divide-y divide-[#E4E4E2] border-t border-[#E4E4E2]">
              {bundle.seoChecks.map((check) => (
                <li key={check.id} className="py-2.5 flex items-start gap-2.5">
                  {check.status === 'pass' ? (
                    <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#141416]">{check.label}</p>
                    <p className="text-xs text-[#55575E] break-words mt-0.5">{check.detail}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Squarespace Page Settings Copy Fields */}
        <section className="bg-white border border-[#E4E4E2] rounded-lg p-6 space-y-5">
          <div className="border-b border-[#E4E4E2] pb-3.5">
            <h2 className="text-base font-semibold text-[#141416]">
              Squarespace Page Settings (Paste Separately)
            </h2>
            <p className="text-xs text-[#55575E] mt-0.5">
              Enter these fields under Page Settings → SEO in Squarespace while keeping your existing URL slug intact.
            </p>
          </div>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#141416]">
                  SEO Title ({bundle.seoTitle.length} chars)
                </span>
                <button
                  type="button"
                  onClick={() => void copyText('seo-title', bundle.seoTitle)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#141416] hover:underline underline-offset-2 cursor-pointer"
                >
                  {copiedKey === 'seo-title' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#15803D]" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy Title
                    </>
                  )}
                </button>
              </div>
              <div className="p-3 bg-[#F6F6F5] border border-[#E4E4E2] rounded-md text-sm text-[#141416]">
                {bundle.seoTitle}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#141416]">
                  SEO Meta Description ({bundle.seoDescription.length} chars)
                </span>
                <button
                  type="button"
                  onClick={() => void copyText('seo-desc', bundle.seoDescription)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#141416] hover:underline underline-offset-2 cursor-pointer"
                >
                  {copiedKey === 'seo-desc' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#15803D]" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy Description
                    </>
                  )}
                </button>
              </div>
              <div className="p-3 bg-[#F6F6F5] border border-[#E4E4E2] rounded-md text-sm text-[#141416] leading-relaxed">
                {bundle.seoDescription}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#141416]">Preserved Listing URL</span>
                <button
                  type="button"
                  onClick={() => void copyText('canonical', bundle.canonicalUrl)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#141416] hover:underline underline-offset-2 cursor-pointer"
                >
                  {copiedKey === 'canonical' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#15803D]" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy URL
                    </>
                  )}
                </button>
              </div>
              <div className="p-3 bg-[#F6F6F5] border border-[#E4E4E2] rounded-md text-xs font-mono text-[#141416] break-all">
                {bundle.canonicalUrl}
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-[#E4E4E2] space-y-2">
            <h3 className="text-xs font-semibold text-[#141416]">How to Publish in Squarespace (Paste Once, Auto-Updates Live)</h3>
            <ol className="text-xs text-[#55575E] space-y-1.5 list-decimal list-inside leading-relaxed">
              <li>Open the boat page in Squarespace so the live URL slug stays unchanged.</li>
              <li>Open Page Settings → SEO and paste the SEO Title and Meta Description above.</li>
              <li>Add a <strong>Code Block</strong> (Mode: HTML, Display Source: Off) and paste the copied code once.</li>
              <li>Sign in to this dashboard — future price, tag, photo, spec, tour, and status changes automatically update live on bentleydockside.com without re-pasting.</li>
            </ol>
          </div>
        </section>
      </div>

      {/* Generated Code Block & JSON-LD Inspector */}
      <section className="bg-white border border-[#E4E4E2] rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E4E4E2] bg-[#FAFAF9] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#ECECEB] rounded-md">
            <button
              type="button"
              onClick={() => setActiveCodeTab('squarespace')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                activeCodeTab === 'squarespace'
                  ? 'bg-white text-[#141416] shadow-xs'
                  : 'text-[#55575E] hover:text-[#141416]'
              }`}
            >
              <FileCode2 className="w-3.5 h-3.5" />
              Squarespace Code Block ({kbSize} KB)
            </button>
            <button
              type="button"
              onClick={() => setActiveCodeTab('jsonld')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                activeCodeTab === 'jsonld'
                  ? 'bg-white text-[#141416] shadow-xs'
                  : 'text-[#55575E] hover:text-[#141416]'
              }`}
            >
              <Code2 className="w-3.5 h-3.5" />
              Product &amp; Offer JSON-LD
            </button>
          </div>

          <button
            type="button"
            onClick={() =>
              void copyText(
                activeCodeTab,
                activeCodeTab === 'squarespace'
                  ? bundle.squarespaceCodeBlock
                  : bundle.jsonLdString
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#141416] bg-white border border-[#D5D5D2] rounded-md hover:border-[#141416] transition-colors cursor-pointer"
          >
            {copiedKey === activeCodeTab ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#15803D]" />
                Copied
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                {activeCodeTab === 'squarespace' ? 'Copy Full Code Block' : 'Copy JSON-LD'}
              </>
            )}
          </button>
        </div>

        <pre className="p-5 bg-[#141416] text-[#E4E4E2] text-xs font-mono leading-relaxed overflow-x-auto max-h-[520px] overflow-y-auto">
          <code>
            {activeCodeTab === 'squarespace'
              ? bundle.squarespaceCodeBlock
              : bundle.jsonLdString}
          </code>
        </pre>
      </section>
    </div>
  );
}
