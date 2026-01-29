// Vercel Serverless Function - Get Available Providers
// Returns which AI providers are configured based on environment variables

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const providers = {
    claude: {
      available: !!process.env.ANTHROPIC_API_KEY,
      name: 'Claude (Anthropic)',
      models: [
        { id: 'claude-sonnet-4-20250514', name: 'Claude Sonnet 4' },
        { id: 'claude-opus-4-20250514', name: 'Claude Opus 4' },
        { id: 'claude-3-5-sonnet-20241022', name: 'Claude 3.5 Sonnet' },
        { id: 'claude-3-5-haiku-20241022', name: 'Claude 3.5 Haiku' },
      ],
      defaultModel: 'claude-sonnet-4-20250514'
    },
    groq: {
      available: !!process.env.GROQ_API_KEY,
      name: 'Groq',
      models: [
        { id: 'llama-3.3-70b-versatile', name: 'Llama 3.3 70B' },
        { id: 'llama-3.1-8b-instant', name: 'Llama 3.1 8B Instant' },
        { id: 'mixtral-8x7b-32768', name: 'Mixtral 8x7B' },
        { id: 'gemma2-9b-it', name: 'Gemma 2 9B' },
      ],
      defaultModel: 'llama-3.3-70b-versatile'
    },
    gemini: {
      available: !!process.env.GEMINI_API_KEY,
      name: 'Gemini (Google)',
      models: [
        { id: 'gemini-2.0-flash', name: 'Gemini 2.0 Flash' },
        { id: 'gemini-1.5-pro', name: 'Gemini 1.5 Pro' },
        { id: 'gemini-1.5-flash', name: 'Gemini 1.5 Flash' },
      ],
      defaultModel: 'gemini-2.0-flash'
    }
  };

  const webSearchAvailable = !!process.env.TAVILY_API_KEY;

  return res.status(200).json({
    providers,
    webSearchAvailable,
    // Return the first available provider as default
    defaultProvider: Object.keys(providers).find(key => providers[key].available) || 'claude'
  });
}
