export interface CompressedImageResult {
  dataUrl: string;
  width: number;
  height: number;
  mimeType: string;
}

export interface PreparedAiAttachment {
  id: string;
  name: string;
  mimeType: string;
  kind: 'image' | 'pdf';
  sizeBytes: number;
  /** Raw base64 (without data: prefix) sent to /api/ai/listing-assistant */
  aiBase64: string;
  aiMimeType: string;
  /** Preview & gallery-ready data URL for image uploads */
  previewUrl?: string;
  galleryDataUrl?: string;
  width?: number;
  height?: number;
  galleryPreference: 'auto' | 'include' | 'reference-only';
}

export const SUPPORTED_AI_FILE_ACCEPT =
  'image/jpeg,image/png,image/webp,image/gif,application/pdf,.jpg,.jpeg,.png,.webp,.gif,.pdf';

export const MAX_PDF_BYTES = 12 * 1024 * 1024; // 12 MB
export const MAX_IMAGE_BYTES = 20 * 1024 * 1024; // 20 MB before client resize

function stripDataUrlPrefix(dataUrl: string): string {
  const idx = dataUrl.indexOf(',');
  return idx !== -1 ? dataUrl.slice(idx + 1) : dataUrl;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`Could not read "${file.name}".`));
    reader.onload = () => resolve(String(reader.result || ''));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onerror = () => reject(new Error('Invalid image file'));
    img.onload = () => resolve(img);
    img.src = src;
  });
}

function renderCanvasDataUrl(
  img: HTMLImageElement,
  maxWidth: number,
  mimeType: 'image/jpeg' | 'image/png',
  quality: number
): CompressedImageResult {
  const scale = img.width > maxWidth ? maxWidth / img.width : 1;
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      dataUrl: img.src,
      width: img.width || width,
      height: img.height || height,
      mimeType,
    };
  }
  ctx.drawImage(img, 0, 0, width, height);
  const dataUrl =
    mimeType === 'image/png' ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', quality);
  return { dataUrl, width, height, mimeType };
}

export async function compressUploadedImage(
  file: File,
  maxWidth = 1120,
  quality = 0.76
): Promise<CompressedImageResult> {
  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImageElement(rawDataUrl);
  return renderCanvasDataUrl(img, maxWidth, 'image/jpeg', quality);
}

export async function prepareFileForAiAssistant(file: File): Promise<PreparedAiAttachment> {
  const mime = (file.type || '').toLowerCase().trim();
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  const isPdf = mime === 'application/pdf' || ext === 'pdf';
  const isImage =
    mime.startsWith('image/') || ['jpg', 'jpeg', 'png', 'webp', 'gif'].includes(ext);

  if (!isPdf && !isImage) {
    throw new Error(`Unsupported file "${file.name}". Upload boat photos (JPG, PNG, WebP), screenshots, or PDFs.`);
  }

  const id = `att-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  if (isPdf) {
    if (file.size > MAX_PDF_BYTES) {
      throw new Error(`PDF "${file.name}" exceeds the 12 MB limit.`);
    }
    const rawDataUrl = await readFileAsDataUrl(file);
    return {
      id,
      name: file.name,
      mimeType: 'application/pdf',
      kind: 'pdf',
      sizeBytes: file.size,
      aiBase64: stripDataUrlPrefix(rawDataUrl),
      aiMimeType: 'application/pdf',
      galleryPreference: 'reference-only',
    };
  }

  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error(`Image "${file.name}" exceeds the 20 MB limit.`);
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImageElement(rawDataUrl);

  // Gallery version: compact high-clarity JPEG matching existing ListingEditor photo pipeline
  const gallery = renderCanvasDataUrl(img, 1120, 'image/jpeg', 0.76);

  // AI OCR/Vision version: slightly sharper (up to 1600px) so fine spec-sheet print stays legible
  const keepPngForSmallScreenshot =
    (mime === 'image/png' || ext === 'png') && file.size <= 1_400_000 && img.width <= 1800;

  const aiVersion = keepPngForSmallScreenshot
    ? { dataUrl: rawDataUrl, mimeType: 'image/png' }
    : renderCanvasDataUrl(img, 1600, 'image/jpeg', 0.85);

  return {
    id,
    name: file.name,
    mimeType: mime || 'image/jpeg',
    kind: 'image',
    sizeBytes: file.size,
    aiBase64: stripDataUrlPrefix(aiVersion.dataUrl),
    aiMimeType: aiVersion.mimeType,
    previewUrl: gallery.dataUrl,
    galleryDataUrl: gallery.dataUrl,
    width: gallery.width,
    height: gallery.height,
    galleryPreference: 'auto',
  };
}
