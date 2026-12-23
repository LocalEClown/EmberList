import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

// Shared Gemini client for structured todo-list voice parsing
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Dedicated v1beta client for audio transcription (gemini-3.5-transcribe)
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

interface ParsedVoiceListResult {
  transcript: string;
  action: 'create_list' | 'append_list';
  targetBoardId: string | null;
  listTitle: string;
  items: string[];
  summary: string;
}

const VOICE_LIST_SCHEMA = {
  type: 'object',
  properties: {
    action: {
      type: 'string',
      enum: ['create_list', 'append_list'],
      description:
        'Use "append_list" ONLY if a target list is already open or the user explicitly asks to add to an existing list by name; otherwise use "create_list".',
    },
    targetBoardId: {
      type: 'string',
      description:
        'ID of the matching existing list when action is "append_list", or empty string when creating a new list.',
    },
    listTitle: {
      type: 'string',
      description:
        'Short, natural 2-4 word title for the todo list card (e.g. "Groceries", "Hardware Store", "Today\'s Errands").',
    },
    items: {
      type: 'array',
      description: 'Clean, concise checklist items extracted from the voice command.',
      items: {
        type: 'string',
      },
    },
    summary: {
      type: 'string',
      description: 'One brief plain-English confirmation sentence of what was created or updated.',
    },
  },
  required: ['action', 'targetBoardId', 'listTitle', 'items', 'summary'],
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/voice/parse', async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          error:
            'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }

      const {
        transcript: rawTranscript,
        audioBase64,
        mimeType,
        existingLists = [],
        targetBoardId: explicitBoardId = null,
      } = req.body ?? {};

      let transcript = typeof rawTranscript === 'string' ? rawTranscript.trim() : '';

      if (!transcript && typeof audioBase64 === 'string' && audioBase64.length > 0) {
        const safeMime =
          typeof mimeType === 'string' && mimeType.startsWith('audio/')
            ? mimeType.split(';')[0]
            : 'audio/webm';

        const transcribeInteraction = await audioAi.interactions.create({
          model: 'gemini-3.5-transcribe',
          input: [
            {
              type: 'audio',
              data: audioBase64,
              mime_type: safeMime,
            },
            {
              type: 'text',
              text: 'Transcribe this short voice command into plain text. Return only the spoken words.',
            },
          ],
          store: false,
        });

        transcript = (transcribeInteraction.output_text ?? '').trim();
      }

      if (!transcript) {
        res.status(400).json({
          error: 'No speech was detected. Try speaking clearly or typing a quick command.',
        });
        return;
      }

      const safeLists = Array.isArray(existingLists)
        ? existingLists
            .slice(0, 30)
            .map((l: { id?: unknown; title?: unknown }) => ({
              id: typeof l?.id === 'string' ? l.id.slice(0, 128) : '',
              title: typeof l?.title === 'string' ? l.title.slice(0, 80) : '',
            }))
            .filter((l) => l.id && l.title)
        : [];

      const forcedBoard =
        typeof explicitBoardId === 'string'
          ? safeLists.find((l) => l.id === explicitBoardId) ?? null
          : null;

      const listContext =
        safeLists.length > 0
          ? `Existing lists: ${safeLists.map((l) => `"${l.title}" (id: ${l.id})`).join(', ')}.`
          : 'There are no existing lists yet.';

      const scopeRule = forcedBoard
        ? `The user currently has the list "${forcedBoard.title}" (id: ${forcedBoard.id}) open, so set action to "append_list", targetBoardId to "${forcedBoard.id}", and listTitle to "${forcedBoard.title}".`
        : 'Default to action "create_list" with a concise, helpful listTitle inferred from the spoken items. ONLY choose "append_list" if the user explicitly asks to add to one of the existing lists by name.';

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: [
          'You turn natural spoken voice notes into clean checklist todo lists.',
          listContext,
          scopeRule,
          'Split compound spoken sentences into distinct, short checklist items.',
          'Capitalize the first letter of each item and strip filler words like "create a list for", "remind me to", or "add to my list".',
          'Return between 1 and 15 items, each under 280 characters.',
        ].join(' '),
        input: `Spoken command: ${transcript.slice(0, 1200)}`,
        generation_config: {
          thinking_level: 'minimal',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: VOICE_LIST_SCHEMA,
        },
        store: false,
      });

      const outputText = interaction.output_text?.trim();
      if (!outputText) {
        res.status(502).json({
          error: 'Voice parser returned an empty response. Please try again.',
        });
        return;
      }

      const parsed = JSON.parse(outputText) as {
        action?: string;
        targetBoardId?: string;
        listTitle?: string;
        items?: unknown[];
        summary?: string;
      };

      const items = Array.isArray(parsed.items)
        ? parsed.items
            .map((t) => (typeof t === 'string' ? t.trim().slice(0, 280) : ''))
            .filter((t) => t.length > 0)
            .slice(0, 15)
        : [];

      if (items.length === 0) {
        res.status(422).json({
          error: 'Could not extract any checklist items from that voice note.',
        });
        return;
      }

      const matchedExisting =
        forcedBoard ??
        (parsed.action === 'append_list' && typeof parsed.targetBoardId === 'string'
          ? safeLists.find((l) => l.id === parsed.targetBoardId) ?? null
          : null);

      const action: 'create_list' | 'append_list' = matchedExisting
        ? 'append_list'
        : 'create_list';

      const listTitle = matchedExisting
        ? matchedExisting.title
        : typeof parsed.listTitle === 'string' && parsed.listTitle.trim()
          ? parsed.listTitle.trim().slice(0, 80)
          : 'Voice List';

      const result: ParsedVoiceListResult = {
        transcript,
        action,
        targetBoardId: matchedExisting ? matchedExisting.id : null,
        listTitle,
        items,
        summary:
          typeof parsed.summary === 'string' && parsed.summary.trim()
            ? parsed.summary.trim().slice(0, 160)
            : action === 'append_list'
              ? `Added ${items.length} ${items.length === 1 ? 'item' : 'items'} to "${listTitle}".`
              : `Created "${listTitle}" with ${items.length} ${items.length === 1 ? 'item' : 'items'}.`,
      };

      res.json(result);
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'Failed to process voice command.';
      console.error('Error in /api/voice/parse:', error);
      res.status(500).json({ error: message });
    }
  });

  const httpServer = http.createServer(app);

  if (isProduction) {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: { server: httpServer },
        hmr: disableHmr ? false : true,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`EmberList server running at http://localhost:${PORT}`);
  });
}

startServer();
