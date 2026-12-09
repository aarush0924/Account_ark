import { GoogleGenAI } from '@google/genai';

export interface ChatTurnInput {
  role: 'user' | 'assistant';
  text: string;
}

export interface MaskedVaultContextItem {
  sourceService: string;
  itemType: string;
  itemDate: string;
  title: string;
  subtitle: string;
  summary: string;
  isDemoData: boolean;
}

let cachedClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured in server secrets. Please set it in Settings > Secrets.'
    );
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedClient;
}

export async function generateAssistantReply(params: {
  message: string;
  history: ChatTurnInput[];
  authenticated: boolean;
  userEmail?: string;
  survivalScore?: number;
  accountLossSimulated?: boolean;
  maskedItems: MaskedVaultContextItem[];
}): Promise<string> {
  const ai = getGeminiClient();

  const vaultContextBlock = params.authenticated
    ? [
        `Authenticated AccountArk User: ${params.userEmail || 'Owner'}`,
        `Current Account Survival Score: ${params.survivalScore ?? 'N/A'}/100`,
        `Account-Loss Simulation Active: ${params.accountLossSimulated ? 'YES (Google disconnected, AccountArk vault still intact)' : 'No'}`,
        `Total Protected Items in Context: ${params.maskedItems.length}`,
        'Masked Vault Inventory (passwords, API keys, tokens, cards, and gov IDs are strictly redacted):',
        ...params.maskedItems.slice(0, 40).map(
          (item, i) =>
            `${i + 1}. [${item.sourceService}/${item.itemType}] ${item.title} (${item.itemDate.slice(0, 10)}) — ${item.subtitle} | ${item.summary}${item.isDemoData ? ' [Demo connector]' : ''}`
        ),
      ].join('\n')
    : 'User is currently browsing the public landing/onboarding pages (no personal vault unlocked yet).';

  const systemInstruction = [
    'You are the AccountArk Assistant, a concise, accurate security and digital-backup assistant built into AccountArk.',
    'Core facts about AccountArk:',
    '- Tagline: "Your account may disappear. Your digital life shouldn\'t."',
    '- AccountArk creates an independent AES-256-GCM encrypted backup (per-user HKDF-SHA256 derived keys, unique 12-byte IVs, GCM auth tags, SHA-256 checksums) stored in Firestore.',
    '- Authentication uses independent Email/Password via Firebase Auth plus a one-time downloadable recovery code (stored only as a salted scrypt hash). Google OAuth is strictly a separate read-only data source.',
    '- Real Google Workspace APIs (when connected): Google Profile, Gmail metadata/snippets, Google Drive metadata, Google Contacts, Google Calendar events.',
    '- Clearly labeled Demo connectors: Google Photos, YouTube, Google Maps, Chrome bookmarks (or all 8 services in Try Secure Demo mode).',
    '- Sensitive-data safety: passwords, API keys, auth tokens, credit cards, and gov IDs are automatically masked in search previews and never sent unmasked to AI.',
    'Rules for your responses:',
    '1. Keep answers crisp, helpful, and grounded ONLY in the vault context below or AccountArk capabilities (2-5 short sentences or a compact bullet list).',
    '2. Never invent items or claim simulated demo data came from a real Google API.',
    '3. Never attempt to guess or reconstruct masked/redacted credentials.',
    '',
    vaultContextBlock,
  ].join('\n');

  const formattedHistory = params.history.slice(-8).map((turn) => ({
    role: turn.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: turn.text }],
  }));

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: [
      ...formattedHistory,
      { role: 'user', parts: [{ text: params.message }] },
    ],
    config: {
      systemInstruction,
    },
  });

  const reply = response.text?.trim();
  if (!reply) {
    throw new Error('The assistant returned an empty response.');
  }
  return reply;
}
