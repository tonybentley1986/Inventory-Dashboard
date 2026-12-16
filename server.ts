import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-4-hydrogen';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'application/pdf',
]);

const MAX_ATTACHMENTS = 12;
const MAX_SINGLE_FILE_BASE64_CHARS = 18_000_000; // ~13.5 MB binary
const MAX_TOTAL_BASE64_CHARS = 28_000_000;
const MAX_INSTRUCTION_CHARS = 6000;

interface IncomingAttachment {
  id: string;
  name: string;
  mimeType: string;
  base64Data: string;
  galleryPreference?: 'auto' | 'include' | 'reference-only';
}

interface IncomingHistoryItem {
  role: 'user' | 'assistant';
  text: string;
}

interface AssistantRequestBody {
  instruction?: string;
  mode?: 'populate' | 'edit';
  currentListing?: Record<string, unknown>;
  history?: IncomingHistoryItem[];
  attachments?: IncomingAttachment[];
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isSameOriginRequest(req: Request): boolean {
  const originHeader = req.headers.origin;
  if (!originHeader) return true;
  const hostHeader = (req.headers['x-forwarded-host'] || req.headers.host || '').toString().split(',')[0].trim();
  if (!hostHeader) return true;
  try {
    const parsed = new URL(originHeader);
    return parsed.host.toLowerCase() === hostHeader.toLowerCase();
  } catch {
    return false;
  }
}

function normalizeBase64(raw: string): string {
  const trimmed = raw.trim();
  const commaIdx = trimmed.indexOf(',');
  const payload = trimmed.startsWith('data:') && commaIdx !== -1 ? trimmed.slice(commaIdx + 1) : trimmed;
  return payload.replace(/\s+/g, '');
}

const LISTING_ASSISTANT_SYSTEM_INSTRUCTION = `You are the senior brokerage listing assistant for Bentley Dockside Boat Sales (Ontario / Muskoka / Lake Simcoe & Canadian yacht brokerage).

Your job is to help the broker rapidly populate new boat listings OR edit existing listings from uploaded photos, screenshots (e.g., BoatTrader, YachtWorld, dealer build sheets, spec tables, SMS/email notes), PDFs (brochures, marine surveys, invoices, specification sheets), and natural-language instructions.

STRICT RULES:
1. ACCURACY FIRST: Extract only real facts visible in the uploaded files, current listing context, or user prompt. Never fabricate HIN numbers, engine hours, exact prices, or service dates that are not stated. If a field is unknown or unchanged, omit it from "fields".
2. EDIT VS POPULATE:
   - When populating a new or sparse listing, extract every available detail across core info, pricing, location, keySpecs, specGroups, highlights, summary, editorial brokerage description, ownershipHistory, virtualTourUrl, youtubeVideoUrl, and SEO title/description.
   - When editing an existing listing, ONLY include the fields the user asked to change or that are clearly updated/added by newly uploaded documents. Do NOT erase existing accurate fields unless explicitly instructed.
3. VOICE & COPY STYLE:
   - Write polished, understated, luxury automotive-inspired brokerage copy (clean, factual, enthusiast-grade — no cheesy exclamation marks or hype clichés).
   - Separate paragraphs in "description" with a blank line (\\n\\n).
   - Format numeric specs cleanly without redundant units where field names already imply them:
     * lengthFt: e.g. "28' 4\\"" or "28.3"
     * beamFt: e.g. "8' 6\\"" or "8.5"
     * draftFt: e.g. "3' 2\\""
     * engineSummary: e.g. "MerCruiser 6.2L MPI (350 HP) Bravo III"
     * engineHours: e.g. "142 hrs"
     * fuelType: e.g. "Gasoline" or "Diesel"
     * cruisingSpeedKnots / maxSpeedKnots: e.g. "28 mph" or "24 kn"
4. MAIN IMAGE TAGS ("gridBadge"):
   - Only use one of: "", "New Arrival", "Unique Buy", "Great Value", "New Price!", "Sale Pending", "Sold", "Coming Soon".
   - Use "" to clear a tag if asked to remove it.
5. UPLOADED IMAGE CLASSIFICATION & PHOTO GALLERY MANAGEMENT ("uploadedPhotoActions"):
   - For EVERY uploaded image attachment (mimeType starting with "image/"), return an entry in "uploadedPhotoActions" referencing its exact "attachmentId".
   - Classify each image as:
     * "boat_photo": an actual photograph of the boat (exterior profile, bow, stern, cockpit, helm, cabin, galley, head, engine compartment, swim platform, trailer, etc.). Set "shouldAddToGallery": true UNLESS the user marked galleryPreference as "reference-only" or asked not to upload photos.
     * "document_screenshot": a screenshot of a website, listing page, spec sheet, text message, invoice, email, or document. Set "shouldAddToGallery": false UNLESS the user marked galleryPreference as "include" or explicitly asked to add it to the gallery.
   - For every boat photo, write a crisp gallery "caption" (3-7 words, e.g., "Starboard Exterior Profile Underway", "Helm Station & Dual Garmin Displays") and a rich SEO-friendly "alt" text (e.g., "2023 Cobalt R6 Surf starboard profile on the water showing white hull and folding wake tower").
   - Pick at most ONE best exterior shot as "makePrimaryHero": true (especially if the listing currently has no photos or the user asks to set a new main photo).
   - Never include PDFs in "uploadedPhotoActions".
6. EXISTING GALLERY ACTIONS ("existingPhotoActions"):
   - If the user asks to reorder/set a primary hero photo, remove a photo, or rewrite SEO alt text / captions for existing gallery photos, use "existingPhotoActions" referencing the exact photo IDs from "currentListing.photos".
   - Only add "newPhotoUrls" if valid https:// image URLs appear directly in the user's text or uploaded documents.
7. RESPONSE SUMMARY:
   - Keep "assistantMessage" concise (2-4 clear sentences) summarizing what you extracted/updated and which photos were added or kept as reference documents.
   - Populate "changesSummary" with short scannable badges like "Core Info & Price", "9 Key Specs", "4 Spec Categories", "5 Boat Photos Uploaded".`;

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  required: ['assistantMessage', 'changesSummary'],
  properties: {
    assistantMessage: {
      type: Type.STRING,
      description: 'Concise plain-English summary of all extracted details, field updates, and uploaded photo actions.',
    },
    changesSummary: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Short badges summarizing changed areas (e.g., "Core Info", "Key Specs", "4 Photos Added").',
    },
    fields: {
      type: Type.OBJECT,
      description: 'Only include fields that should be populated or updated.',
      properties: {
        title: { type: Type.STRING },
        year: { type: Type.INTEGER },
        make: { type: Type.STRING },
        model: { type: Type.STRING },
        boatClass: { type: Type.STRING },
        condition: { type: Type.STRING, enum: ['New', 'Used', 'Brokerage'] },
        status: { type: Type.STRING, enum: ['available', 'pending', 'sold', 'draft'] },
        price: { type: Type.NUMBER },
        currency: { type: Type.STRING, enum: ['CAD', 'USD'] },
        priceDisplayNote: { type: Type.STRING },
        location: { type: Type.STRING },
        stockNumber: { type: Type.STRING },
        hullId: { type: Type.STRING },
        urlSlug: { type: Type.STRING },
        listingUrl: { type: Type.STRING },
        summary: { type: Type.STRING },
        description: { type: Type.STRING },
        ownershipHistory: { type: Type.STRING },
        virtualTourUrl: { type: Type.STRING },
        virtualTourLabel: { type: Type.STRING },
        youtubeVideoUrl: { type: Type.STRING },
        youtubeVideoLabel: { type: Type.STRING },
        trailerIncluded: { type: Type.BOOLEAN },
        gridBadge: { type: Type.STRING },
        showInGrid: { type: Type.BOOLEAN },
        featuredInGrid: { type: Type.BOOLEAN },
        highlights: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        highlightsMode: {
          type: Type.STRING,
          enum: ['replace', 'append'],
        },
        keySpecs: {
          type: Type.OBJECT,
          properties: {
            lengthFt: { type: Type.STRING },
            beamFt: { type: Type.STRING },
            draftFt: { type: Type.STRING },
            engineSummary: { type: Type.STRING },
            engineHours: { type: Type.STRING },
            fuelType: { type: Type.STRING },
            cabins: { type: Type.STRING },
            heads: { type: Type.STRING },
            hullMaterial: { type: Type.STRING },
            cruisingSpeedKnots: { type: Type.STRING },
            maxSpeedKnots: { type: Type.STRING },
          },
        },
        specGroups: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            required: ['category', 'items'],
            properties: {
              category: { type: Type.STRING },
              items: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  required: ['label', 'value'],
                  properties: {
                    label: { type: Type.STRING },
                    value: { type: Type.STRING },
                  },
                },
              },
            },
          },
        },
        specGroupsMode: {
          type: Type.STRING,
          enum: ['replace', 'merge'],
        },
        seoMetaTitle: { type: Type.STRING },
        seoMetaDescription: { type: Type.STRING },
      },
    },
    uploadedPhotoActions: {
      type: Type.ARRAY,
      description: 'Classification and gallery upload metadata for each uploaded image attachment.',
      items: {
        type: Type.OBJECT,
        required: ['attachmentId', 'classification', 'shouldAddToGallery', 'makePrimaryHero', 'caption', 'alt'],
        properties: {
          attachmentId: { type: Type.STRING },
          classification: { type: Type.STRING, enum: ['boat_photo', 'document_screenshot'] },
          shouldAddToGallery: { type: Type.BOOLEAN },
          makePrimaryHero: { type: Type.BOOLEAN },
          caption: { type: Type.STRING },
          alt: { type: Type.STRING },
        },
      },
    },
    existingPhotoActions: {
      type: Type.OBJECT,
      description: 'Optional updates to photos already in the listing gallery.',
      properties: {
        setPrimaryPhotoId: { type: Type.STRING },
        removePhotoIds: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        updates: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            required: ['id', 'caption', 'alt'],
            properties: {
              id: { type: Type.STRING },
              caption: { type: Type.STRING },
              alt: { type: Type.STRING },
            },
          },
        },
        newPhotoUrls: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            required: ['url', 'caption', 'alt'],
            properties: {
              url: { type: Type.STRING },
              caption: { type: Type.STRING },
              alt: { type: Type.STRING },
            },
          },
        },
      },
    },
  },
};

async function generateWithRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const status = (err as { status?: number })?.status;
      const retryable = status === 429 || status === 503 || status === 500;
      if (!retryable || attempt === maxRetries) {
        throw err;
      }
      const delayMs = 600 * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '30mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post('/api/ai/listing-assistant', async (req: Request, res: Response) => {
    try {
      if (!isSameOriginRequest(req)) {
        res.status(403).json({ error: 'Cross-origin request rejected.' });
        return;
      }

      const body = (req.body ?? {}) as AssistantRequestBody;
      const instruction = typeof body.instruction === 'string' ? body.instruction.trim() : '';
      const mode = body.mode === 'populate' ? 'populate' : 'edit';
      const rawAttachments = Array.isArray(body.attachments) ? body.attachments : [];
      const rawHistory = Array.isArray(body.history) ? body.history : [];

      if (instruction.length > MAX_INSTRUCTION_CHARS) {
        res.status(400).json({ error: `Instruction must be under ${MAX_INSTRUCTION_CHARS} characters.` });
        return;
      }

      if (!instruction && rawAttachments.length === 0) {
        res.status(400).json({ error: 'Please enter an instruction or attach at least one photo, screenshot, or PDF.' });
        return;
      }

      if (rawAttachments.length > MAX_ATTACHMENTS) {
        res.status(400).json({ error: `Please upload at most ${MAX_ATTACHMENTS} files per request.` });
        return;
      }

      const validatedAttachments: Array<{
        id: string;
        name: string;
        mimeType: string;
        base64Data: string;
        galleryPreference: 'auto' | 'include' | 'reference-only';
      }> = [];

      let totalBase64Chars = 0;
      for (const att of rawAttachments) {
        if (!att || typeof att !== 'object') continue;
        const mimeType = typeof att.mimeType === 'string' ? att.mimeType.trim().toLowerCase() : '';
        if (!ALLOWED_MIME_TYPES.has(mimeType)) {
          res.status(400).json({
            error: `Unsupported file type "${att.mimeType || 'unknown'}". Upload JPG, PNG, WebP, GIF, or PDF files.`,
          });
          return;
        }
        const cleanedBase64 = typeof att.base64Data === 'string' ? normalizeBase64(att.base64Data) : '';
        if (!cleanedBase64 || cleanedBase64.length > MAX_SINGLE_FILE_BASE64_CHARS) {
          res.status(400).json({
            error: `File "${att.name || 'attachment'}" is empty or exceeds the maximum supported size (~13 MB).`,
          });
          return;
        }
        totalBase64Chars += cleanedBase64.length;
        if (totalBase64Chars > MAX_TOTAL_BASE64_CHARS) {
          res.status(400).json({
            error: 'Combined uploaded files exceed 20 MB. Please split into smaller batches.',
          });
          return;
        }

        const pref =
          att.galleryPreference === 'include' || att.galleryPreference === 'reference-only'
            ? att.galleryPreference
            : 'auto';

        validatedAttachments.push({
          id: String(att.id || `att-${validatedAttachments.length + 1}`).slice(0, 80),
          name: String(att.name || `file-${validatedAttachments.length + 1}`).slice(0, 140),
          mimeType,
          base64Data: cleanedBase64,
          galleryPreference: pref,
        });
      }

      const historyText = rawHistory
        .slice(-6)
        .filter((h) => h && typeof h.text === 'string' && h.text.trim())
        .map((h) => `${h.role === 'assistant' ? 'Assistant' : 'Broker'}: ${h.text.trim().slice(0, 800)}`)
        .join('\n');

      const currentListingJson =
        body.currentListing && typeof body.currentListing === 'object'
          ? JSON.stringify(body.currentListing, null, 2).slice(0, 20000)
          : '{}';

      const attachmentManifest = validatedAttachments.map((att, idx) => ({
        order: idx + 1,
        attachmentId: att.id,
        fileName: att.name,
        mimeType: att.mimeType,
        galleryPreference: att.galleryPreference,
      }));

      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

      parts.push({
        text: [
          `MODE: ${mode === 'populate' ? 'POPULATE NEW / SPARSE LISTING' : 'EDIT EXISTING LISTING'}`,
          '',
          'CURRENT LISTING STATE (JSON):',
          currentListingJson,
          '',
          attachmentManifest.length > 0
            ? `ATTACHED FILES (${attachmentManifest.length} total, supplied immediately below in order):\n${JSON.stringify(attachmentManifest, null, 2)}`
            : 'ATTACHED FILES: None',
          '',
          historyText ? `RECENT CONVERSATION:\n${historyText}\n` : '',
          `BROKER REQUEST:\n${
            instruction ||
            'Extract all boat details from the uploaded files and populate the listing fields. Classify uploaded images and add actual boat photographs to the gallery with crisp captions and SEO alt text.'
          }`,
        ]
          .filter(Boolean)
          .join('\n'),
      });

      for (const att of validatedAttachments) {
        parts.push({
          text: `[Attachment attachmentId="${att.id}" fileName="${att.name}" mimeType="${att.mimeType}" galleryPreference="${att.galleryPreference}"]`,
        });
        parts.push({
          inlineData: {
            mimeType: att.mimeType,
            data: att.base64Data,
          },
        });
      }

      const ai = getGeminiClient();
      const response = await generateWithRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: { parts },
          config: {
            systemInstruction: LISTING_ASSISTANT_SYSTEM_INSTRUCTION,
            responseMimeType: 'application/json',
            responseSchema: RESPONSE_SCHEMA,
            thinkingConfig: {
              thinkingLevel: ThinkingLevel.MEDIUM,
            },
          },
        })
      );

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'Gemini returned an empty response. Please try again.' });
        return;
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        res.status(502).json({ error: 'Could not parse structured listing data from AI response. Please try again.' });
        return;
      }

      res.json(parsed);
    } catch (err) {
      const errorObj = err as { status?: number; message?: string };
      const status = typeof errorObj?.status === 'number' ? errorObj.status : 500;
      const message = errorObj?.message || 'Unexpected error calling AI listing assistant.';

      if (status === 403 || /API_KEY_INVALID|PERMISSION_DENIED/i.test(message)) {
        res.status(403).json({
          error: 'Gemini API key is missing or invalid. Please check your API key in Settings > Secrets.',
        });
        return;
      }
      if (status === 429 || /RESOURCE_EXHAUSTED/i.test(message)) {
        res.status(429).json({
          error: 'AI quota limit reached right now. Please wait a moment and try again, or check your key in Settings > Secrets.',
        });
        return;
      }
      console.error('[api/ai/listing-assistant]', message);
      res.status(status >= 400 && status < 600 ? status : 500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const indexPath = path.resolve(distDir, 'index.html');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Bentley Dockside server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
