import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  FileText,
  ImagePlus,
  Loader2,
  Paperclip,
  RotateCcw,
  Send,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  BoatListing,
  BoatPhoto,
  BrokerageSettings,
} from '../types/listing';
import {
  PreparedAiAttachment,
  SUPPORTED_AI_FILE_ACCEPT,
  prepareFileForAiAssistant,
} from '../lib/imageUpload';
import {
  AiListingAssistantResponse,
  SkippedAttachmentInfo,
  applyAiPatchToListing,
  buildCompactListingForAi,
  isListingSparse,
} from '../lib/listingAiPatch';

interface ListingAiAssistantProps {
  listing: BoatListing;
  settings: BrokerageSettings;
  onApplyListing: (next: BoatListing) => void;
  onClose?: () => void;
  onJumpToSection?: (section: 'details' | 'photos' | 'specs' | 'story' | 'tour-finance' | 'seo') => void;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  attachmentNames?: string[];
  appliedLabels?: string[];
  photosAdded?: number;
  skippedScreenshots?: SkippedAttachmentInfo[];
  addedSkippedIds?: string[];
  isError?: boolean;
}

const MAX_STAGED_FILES = 12;

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ListingAiAssistant({
  listing,
  settings,
  onApplyListing,
  onClose,
  onJumpToSection,
}: ListingAiAssistantProps) {
  const sparse = isListingSparse(listing);
  const [mode, setMode] = useState<'populate' | 'edit'>(sparse ? 'populate' : 'edit');
  const [instruction, setInstruction] = useState('');
  const [attachments, setAttachments] = useState<PreparedAiAttachment[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isProcessingFiles, setIsProcessingFiles] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [undoSnapshot, setUndoSnapshot] = useState<BoatListing | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const prevListingIdRef = useRef<string>(listing.id);

  // Reset conversation when switching to a different vessel
  useEffect(() => {
    if (prevListingIdRef.current !== listing.id) {
      prevListingIdRef.current = listing.id;
      setMessages([]);
      setAttachments([]);
      setInstruction('');
      setFileError(null);
      setUndoSnapshot(null);
      setMode(isListingSparse(listing) ? 'populate' : 'edit');
    }
  }, [listing]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages, isSending]);

  const ingestFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (!files.length) return;
    setFileError(null);

    const remaining = MAX_STAGED_FILES - attachments.length;
    if (remaining <= 0) {
      setFileError(`You can attach up to ${MAX_STAGED_FILES} files per request.`);
      return;
    }

    const batch = files.slice(0, remaining);
    if (files.length > remaining) {
      setFileError(`Only the first ${remaining} files were added (max ${MAX_STAGED_FILES} per request).`);
    }

    setIsProcessingFiles(true);
    const prepared: PreparedAiAttachment[] = [];
    const errors: string[] = [];

    for (const file of batch) {
      try {
        const item = await prepareFileForAiAssistant(file);
        prepared.push(item);
      } catch (err) {
        errors.push(err instanceof Error ? err.message : `Could not read "${file.name}".`);
      }
    }

    if (prepared.length > 0) {
      setAttachments((prev) => [...prev, ...prepared]);
    }
    if (errors.length > 0) {
      setFileError(errors[0]);
    }
    setIsProcessingFiles(false);
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      void ingestFiles(e.target.files);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files?.length) {
      void ingestFiles(e.dataTransfer.files);
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = Array.from(e.clipboardData?.items ?? []);
    const pastedFiles: File[] = [];
    for (const item of items) {
      if (item.kind === 'file') {
        const file = item.getAsFile();
        if (file) pastedFiles.push(file);
      }
    }
    if (pastedFiles.length > 0) {
      e.preventDefault();
      void ingestFiles(pastedFiles);
    }
  };

  const cycleGalleryPreference = (attId: string) => {
    setAttachments((prev) =>
      prev.map((att) => {
        if (att.id !== attId || att.kind !== 'image') return att;
        const nextPref: PreparedAiAttachment['galleryPreference'] =
          att.galleryPreference === 'auto'
            ? 'include'
            : att.galleryPreference === 'include'
              ? 'reference-only'
              : 'auto';
        return { ...att, galleryPreference: nextPref };
      })
    );
  };

  const removeAttachment = (attId: string) => {
    setAttachments((prev) => prev.filter((a) => a.id !== attId));
  };

  const handleAddSkippedPhotoToGallery = (msgId: string, skipped: SkippedAttachmentInfo) => {
    if (!skipped.attachment.galleryDataUrl) return;
    if (listing.photos.length >= BLUEPRINT_LIMITS.PHOTOS_MAX) {
      setFileError(`Gallery is full (${BLUEPRINT_LIMITS.PHOTOS_MAX} photos max).`);
      return;
    }

    setUndoSnapshot(listing);
    const newPhoto: BoatPhoto = {
      id: `ai-manual-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      url: skipped.attachment.galleryDataUrl,
      caption: skipped.caption,
      alt: skipped.alt,
      width: skipped.attachment.width || 1120,
      height: skipped.attachment.height || 750,
    };
    onApplyListing({
      ...listing,
      photos: [...listing.photos, newPhoto],
    });
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId
          ? {
              ...m,
              addedSkippedIds: [...(m.addedSkippedIds || []), skipped.attachment.id],
            }
          : m
      )
    );
  };

  const handleSend = async (overridePrompt?: string) => {
    const promptText = (overridePrompt ?? instruction).trim();
    if (!promptText && attachments.length === 0) return;
    if (isSending || isProcessingFiles) return;

    const currentAttachments = [...attachments];
    const userMessageText =
      promptText ||
      (mode === 'populate'
        ? `Extract all boat details from ${currentAttachments.length} uploaded file${currentAttachments.length === 1 ? '' : 's'} and upload boat photos to the gallery.`
        : `Update this listing using ${currentAttachments.length} uploaded file${currentAttachments.length === 1 ? '' : 's'} and add any boat photos to the gallery.`);

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: userMessageText,
      attachmentNames: currentAttachments.map((a) => a.name),
    };

    const recentHistory = messages
      .filter((m) => !m.isError)
      .slice(-6)
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, userMsg]);
    if (!overridePrompt) setInstruction('');
    setAttachments([]);
    setFileError(null);
    setIsSending(true);

    try {
      const response = await fetch('/api/ai/listing-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instruction: promptText,
          mode,
          currentListing: buildCompactListingForAi(listing),
          history: recentHistory,
          attachments: currentAttachments.map((att) => ({
            id: att.id,
            name: att.name,
            mimeType: att.aiMimeType,
            base64Data: att.aiBase64,
            galleryPreference: att.galleryPreference,
          })),
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as Partial<AiListingAssistantResponse> & {
        error?: string;
      };

      if (!response.ok) {
        throw new Error(payload.error || `Request failed (${response.status})`);
      }

      const aiResult: AiListingAssistantResponse = {
        assistantMessage:
          payload.assistantMessage || 'Processed your request and updated the listing fields.',
        changesSummary: Array.isArray(payload.changesSummary) ? payload.changesSummary : [],
        fields: payload.fields,
        uploadedPhotoActions: payload.uploadedPhotoActions,
        existingPhotoActions: payload.existingPhotoActions,
      };

      const applied = applyAiPatchToListing(listing, aiResult, currentAttachments, settings);

      if (applied.appliedLabels.length > 0 || applied.photosAdded > 0) {
        setUndoSnapshot(listing);
        onApplyListing(applied.nextListing);
        if (mode === 'populate') {
          setMode('edit');
        }
      }

      const badges =
        applied.appliedLabels.length > 0
          ? applied.appliedLabels
          : aiResult.changesSummary?.slice(0, 5) || [];

      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          text: aiResult.assistantMessage,
          appliedLabels: badges,
          photosAdded: applied.photosAdded,
          skippedScreenshots: applied.skippedScreenshots,
        },
      ]);
    } catch (err) {
      // Restore staged attachments on error so the user doesn't have to re-select them
      if (currentAttachments.length > 0) {
        setAttachments(currentAttachments);
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text:
            err instanceof Error
              ? err.message
              : 'Unable to reach the AI Listing Assistant right now. Please try again.',
          isError: true,
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  const handleUndo = () => {
    if (!undoSnapshot) return;
    onApplyListing(undoSnapshot);
    setUndoSnapshot(null);
    setMessages((prev) => [
      ...prev,
      {
        id: `undo-${Date.now()}`,
        role: 'assistant',
        text: 'Reverted the last AI edit and restored the previous listing state.',
      },
    ]);
  };

  const quickPrompts = sparse
    ? [
        'Extract all boat details, specs, and upload boat photos from my files',
        'Write a luxury brokerage summary, full description, and SEO meta tags',
      ]
    : [
        'Polish the description & highlights in Bentley Dockside editorial style',
        'Generate descriptive SEO alt text & captions for all current photos',
        'Build organized expandable technical specification groups from current info',
      ];

  return (
    <section
      aria-label="AI Listing Assistant"
      onDragOver={(e) => {
        e.preventDefault();
        if (!isDragging) setIsDragging(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDragging(false);
      }}
      onDrop={handleDrop}
      className={`bg-white border rounded-lg flex flex-col overflow-hidden transition-colors ${
        isDragging ? 'border-[#141416] ring-2 ring-[#141416]/15' : 'border-[#E4E4E2]'
      }`}
    >
      {/* Header */}
      <div className="px-4 py-3.5 bg-[#FAFAF9] border-b border-[#E4E4E2] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-7 h-7 rounded-md bg-[#141416] text-white flex items-center justify-center shrink-0">
            <Sparkles className="w-3.5 h-3.5" />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-[#141416] truncate">AI Listing Assistant</h2>
            <p className="text-[11px] text-[#55575E] truncate">
              Upload photos, screenshots, or PDFs to populate &amp; edit
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {undoSnapshot && (
            <button
              type="button"
              onClick={handleUndo}
              title="Revert the last AI change"
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-[#141416] bg-white border border-[#D5D5D2] rounded hover:border-[#141416] cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Undo
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Collapse AI Listing Assistant"
              className="p-1 text-[#55575E] hover:text-[#141416] rounded hover:bg-[#ECECEB] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="px-4 py-2.5 border-b border-[#E4E4E2] bg-white flex items-center justify-between gap-2">
        <div className="inline-flex items-center p-0.5 bg-[#F2F2F0] rounded-md text-[11px] font-medium">
          <button
            type="button"
            onClick={() => setMode('populate')}
            className={`px-2.5 py-1 rounded transition-colors cursor-pointer ${
              mode === 'populate'
                ? 'bg-white text-[#141416] shadow-xs'
                : 'text-[#55575E] hover:text-[#141416]'
            }`}
          >
            Populate New
          </button>
          <button
            type="button"
            onClick={() => setMode('edit')}
            className={`px-2.5 py-1 rounded transition-colors cursor-pointer ${
              mode === 'edit'
                ? 'bg-white text-[#141416] shadow-xs'
                : 'text-[#55575E] hover:text-[#141416]'
            }`}
          >
            Edit Existing
          </button>
        </div>
        <span className="text-[11px] text-[#767880] tabular-nums">
          {listing.photos.length}/{BLUEPRINT_LIMITS.PHOTOS_MAX} photos
        </span>
      </div>

      {/* Drag & Drop File Upload Zone */}
      <div className="p-3.5 border-b border-[#E4E4E2] bg-[#FAFAF9]">
        <input
          ref={fileInputRef}
          type="file"
          accept={SUPPORTED_AI_FILE_ACCEPT}
          multiple
          onChange={handleFileInputChange}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isProcessingFiles || isSending}
          className={`w-full px-3 py-3 border border-dashed rounded-md text-left transition-colors cursor-pointer disabled:opacity-50 ${
            isDragging
              ? 'border-[#141416] bg-white'
              : 'border-[#C8C8C4] bg-white hover:border-[#141416]'
          }`}
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-md bg-[#F2F2F0] text-[#141416] flex items-center justify-center shrink-0">
              {isProcessingFiles ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Upload className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#141416]">
                {isDragging
                  ? 'Drop files to analyze & upload'
                  : 'Drop boat photos, screenshots, or PDFs'}
              </p>
              <p className="text-[11px] text-[#55575E] mt-0.5">
                Click to browse or paste screenshots (Ctrl+V). Boat photos auto-upload with SEO alt text.
              </p>
            </div>
          </div>
        </button>

        {fileError && <p className="text-[11px] text-[#B91C1C] mt-2">{fileError}</p>}

        {/* Staged Attachments Preview Strip */}
        {attachments.length > 0 && (
          <div className="mt-3 space-y-2">
            <div className="flex items-center justify-between text-[11px] text-[#55575E]">
              <span>
                {attachments.length} file{attachments.length === 1 ? '' : 's'} ready for AI
              </span>
              <button
                type="button"
                onClick={() => setAttachments([])}
                className="text-[#55575E] hover:text-[#141416] underline cursor-pointer"
              >
                Clear all
              </button>
            </div>
            <div className="grid grid-cols-1 gap-1.5 max-h-44 overflow-y-auto pr-0.5">
              {attachments.map((att) => (
                <div
                  key={att.id}
                  className="flex items-center gap-2.5 p-1.5 bg-white border border-[#E4E4E2] rounded-md"
                >
                  {att.kind === 'image' && att.previewUrl ? (
                    <img
                      src={att.previewUrl}
                      alt={att.name}
                      className="w-10 h-8 object-cover rounded border border-[#E4E4E2] shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-8 rounded bg-[#141416] text-white flex items-center justify-center shrink-0">
                      <FileText className="w-4 h-4" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-[#141416] truncate">{att.name}</p>
                    <p className="text-[10px] text-[#767880] tabular-nums">
                      {att.kind === 'pdf' ? 'PDF Document' : 'Image'} · {formatFileSize(att.sizeBytes)}
                    </p>
                  </div>
                  {att.kind === 'image' && (
                    <button
                      type="button"
                      onClick={() => cycleGalleryPreference(att.id)}
                      title="Click to control whether this image is added to the boat's photo gallery"
                      className={`px-2 py-0.5 text-[10px] font-medium rounded border cursor-pointer shrink-0 ${
                        att.galleryPreference === 'include'
                          ? 'bg-[#141416] text-white border-[#141416]'
                          : att.galleryPreference === 'reference-only'
                            ? 'bg-[#F2F2F0] text-[#55575E] border-[#D5D5D2]'
                            : 'bg-white text-[#141416] border-[#D5D5D2] hover:border-[#141416]'
                      }`}
                    >
                      {att.galleryPreference === 'auto'
                        ? 'Auto Photo'
                        : att.galleryPreference === 'include'
                          ? 'Add Photo'
                          : 'Data Only'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => removeAttachment(att.id)}
                    aria-label={`Remove ${att.name}`}
                    className="p-1 text-[#767880] hover:text-[#B91C1C] cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Conversation & Extraction Log */}
      <div className="p-3.5 space-y-3 max-h-[340px] min-h-[150px] overflow-y-auto bg-white">
        {messages.length === 0 ? (
          <div className="space-y-2.5">
            <p className="text-xs text-[#55575E] leading-relaxed">
              Upload a broker sheet PDF, screenshots, or a batch of boat photos and I will extract all specs, write clean brokerage copy, and upload the boat photos with SEO alt text.
            </p>
            <div className="space-y-1.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#767880]">
                Quick Actions
              </p>
              {quickPrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={isSending}
                  onClick={() => void handleSend(prompt)}
                  className="w-full text-left px-2.5 py-2 text-xs text-[#141416] bg-[#FAFAF9] hover:bg-[#F2F2F0] border border-[#E4E4E2] rounded-md transition-colors cursor-pointer disabled:opacity-50"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`rounded-md px-3 py-2.5 text-xs leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-[#141416] text-white ml-5'
                  : msg.isError
                    ? 'bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]'
                    : 'bg-[#F6F6F5] text-[#141416] border border-[#E4E4E2] mr-2'
              }`}
            >
              {msg.attachmentNames && msg.attachmentNames.length > 0 && (
                <div className="flex flex-wrap gap-1 mb-1.5">
                  {msg.attachmentNames.map((name, idx) => (
                    <span
                      key={`${msg.id}-att-${idx}`}
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] bg-white/15 rounded"
                    >
                      <Paperclip className="w-2.5 h-2.5" />
                      <span className="max-w-[140px] truncate">{name}</span>
                    </span>
                  ))}
                </div>
              )}

              <p className="whitespace-pre-wrap">{msg.text}</p>

              {msg.appliedLabels && msg.appliedLabels.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-2 pt-2 border-t border-[#E4E4E2]">
                  {msg.appliedLabels.map((label, idx) => (
                    <span
                      key={`${msg.id}-lbl-${idx}`}
                      className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium bg-white text-[#141416] border border-[#D5D5D2] rounded"
                    >
                      <Check className="w-2.5 h-2.5 text-[#15803D]" />
                      {label}
                    </span>
                  ))}
                </div>
              )}

              {msg.photosAdded && msg.photosAdded > 0 && onJumpToSection ? (
                <button
                  type="button"
                  onClick={() => onJumpToSection('photos')}
                  className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#141416] underline underline-offset-2 cursor-pointer"
                >
                  <Camera className="w-3 h-3" />
                  Review {msg.photosAdded} uploaded photo{msg.photosAdded === 1 ? '' : 's'}
                </button>
              ) : null}

              {msg.skippedScreenshots && msg.skippedScreenshots.length > 0 && (
                <div className="mt-2 pt-2 border-t border-[#E4E4E2] space-y-1.5">
                  <p className="text-[10px] font-medium text-[#55575E]">
                    Used for data extraction only (not added to gallery):
                  </p>
                  {msg.skippedScreenshots.map((sk) => {
                    const alreadyAdded = msg.addedSkippedIds?.includes(sk.attachment.id);
                    return (
                      <div
                        key={sk.attachment.id}
                        className="flex items-center justify-between gap-2 bg-white border border-[#E4E4E2] rounded px-2 py-1"
                      >
                        <span className="text-[11px] text-[#141416] truncate">
                          {sk.attachment.name}
                        </span>
                        <button
                          type="button"
                          disabled={alreadyAdded}
                          onClick={() => handleAddSkippedPhotoToGallery(msg.id, sk)}
                          className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#141416] hover:underline disabled:opacity-50 disabled:no-underline cursor-pointer shrink-0"
                        >
                          <ImagePlus className="w-3 h-3" />
                          {alreadyAdded ? 'Added' : 'Add to Gallery'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ))
        )}

        {isSending && (
          <div className="flex items-center gap-2 px-3 py-2.5 text-xs text-[#55575E] bg-[#FAFAF9] border border-[#E4E4E2] rounded-md">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#141416]" />
            <span>Analyzing files &amp; updating listing fields...</span>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Prompt Composer */}
      <div className="p-3 bg-[#FAFAF9] border-t border-[#E4E4E2] space-y-2">
        <textarea
          rows={2}
          value={instruction}
          onChange={(e) => setInstruction(e.target.value)}
          onPaste={handlePaste}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void handleSend();
            }
          }}
          placeholder={
            attachments.length > 0
              ? 'Optional instructions (e.g., "Set price to $189,000 CAD, add New Arrival tag") or press Extract...'
              : 'Ask AI to edit fields, write copy, paste a screenshot, or organize photos...'
          }
          className="w-full px-3 py-2 text-xs bg-white border border-[#D5D5D2] rounded-md focus:outline-none focus:border-[#141416] resize-none leading-relaxed"
        />
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isProcessingFiles || isSending}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#141416] bg-white border border-[#D5D5D2] rounded-md hover:border-[#141416] disabled:opacity-50 cursor-pointer"
          >
            <Paperclip className="w-3.5 h-3.5" />
            Attach Files
          </button>
          <button
            type="button"
            disabled={isSending || isProcessingFiles || (!instruction.trim() && attachments.length === 0)}
            onClick={() => void handleSend()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#141416] rounded-md hover:bg-[#2B2C31] disabled:opacity-40 transition-colors cursor-pointer"
          >
            {isSending ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Working...
              </>
            ) : (
              <>
                <Send className="w-3.5 h-3.5" />
                {attachments.length > 0 && !instruction.trim()
                  ? 'Extract & Populate'
                  : 'Apply with AI'}
              </>
            )}
          </button>
        </div>
      </div>
    </section>
  );
}
