# LeadForge 🚀

AI-powered cold email generator with web research. Generate highly personalized sales emails using Claude, Groq, or Gemini.

![LeadForge Screenshot](https://via.placeholder.com/800x400?text=LeadForge+Screenshot)

## Features

- ✨ **Multi-Provider AI** - Choose between Claude, Groq (Llama), or Gemini
- 🔍 **Web Research** - Automatically researches leads for personalization
- 📧 **Subject Line Variants** - Get 3 options to A/B test
- 📝 **Edit & Preview** - Full control over lead data and generated emails
- 📊 **CSV Import/Export** - Bulk upload leads and export results
- 🎨 **Apple-Inspired Design** - Clean, professional interface
- 🔒 **Secure** - API keys stay on your server, never exposed to frontend

## Quick Deploy to Vercel

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/yourusername/leadforge&env=ANTHROPIC_API_KEY,GROQ_API_KEY,GEMINI_API_KEY,TAVILY_API_KEY)

## Setup

### 1. Clone the repository

```bash
git clone https://github.com/yourusername/leadforge.git
cd leadforge
npm install
```

### 2. Configure Environment Variables

Create a `.env.local` file (for local development) or add to Vercel dashboard:

```env
# AI Providers (add at least one)
ANTHROPIC_API_KEY=sk-ant-...      # Claude
GROQ_API_KEY=gsk_...              # Groq (Llama, Mixtral)
GEMINI_API_KEY=AIza...            # Google Gemini

# Web Search (recommended)
TAVILY_API_KEY=tvly-...           # For web research
```

### 3. Get API Keys

| Provider | Free Tier | Get Key |
|----------|-----------|---------|
| **Groq** | Yes ✅ | [console.groq.com/keys](https://console.groq.com/keys) |
| **Gemini** | Yes ✅ | [aistudio.google.com/app/apikey](https://aistudio.google.com/app/apikey) |
| **Claude** | No | [console.anthropic.com](https://console.anthropic.com) |
| **Tavily** | 1000/mo ✅ | [tavily.com](https://tavily.com/#api) |

### 4. Run Locally

```bash
npm run dev
```

Open [http://localhost:5173](http://localhost:5173)

### 5. Deploy to Vercel

```bash
# Install Vercel CLI
npm i -g vercel

# Deploy
vercel

# Add environment variables in Vercel dashboard
# Settings → Environment Variables
```

## Project Structure

```
leadforge/
├── api/
│   ├── generate.js    # Email generation endpoint
│   └── providers.js   # Available providers endpoint
├── src/
│   ├── App.jsx        # Main React component
│   ├── main.jsx       # Entry point
│   └── index.css      # Styles
├── index.html
├── package.json
├── vercel.json        # Vercel configuration
└── vite.config.js
```

## API Endpoints

### `GET /api/providers`

Returns available AI providers based on configured API keys.

### `POST /api/generate`

Generates a personalized email.

**Request:**
```json
{
  "provider": "claude",
  "model": "claude-sonnet-4-20250514",
  "lead": {
    "name": "John Doe",
    "email": "john@company.com",
    "company": "Acme Inc",
    "title": "CTO"
  },
  "settings": {
    "yourName": "Jane Smith",
    "yourCompany": "My SaaS",
    "productDescription": "AI analytics platform",
    "tone": "professional",
    "emailLength": "medium"
  },
  "includeWebResearch": true
}
```

**Response:**
```json
{
  "success": true,
  "subject": "Quick question about Acme's data strategy",
  "body": "Hi John, ...",
  "subjects": ["Option 1", "Option 2", "Option 3"],
  "findings": ["Finding 1", "Finding 2"],
  "angle": "Focus on their recent Series B..."
}
```

## Web Research

Web research helps the AI write more personalized emails by finding:
- Recent company news and announcements
- The person's background and achievements
- Industry context and pain points

| Provider | Search Method |
|----------|--------------|
| Claude (in Claude.ai artifact) | Native web search |
| Claude (external) | Tavily |
| Gemini | Google Search Grounding (built-in) |
| Groq | Tavily |

## Models Available

### Claude (Anthropic)
- Claude Sonnet 4 (recommended)
- Claude Opus 4
- Claude 3.5 Sonnet
- Claude 3.5 Haiku

### Groq (Fast inference)
- Llama 3.3 70B (recommended)
- Llama 3.1 8B Instant
- Mixtral 8x7B
- Gemma 2 9B

### Gemini (Google)
- Gemini 2.0 Flash (recommended)
- Gemini 1.5 Pro
- Gemini 1.5 Flash

## CSV Format

Upload leads with these columns:

```csv
name,email,company,title,website,linkedin
John Doe,john@acme.com,Acme Inc,CTO,acme.com,linkedin.com/in/johndoe
```

## Security

- ✅ API keys stored in environment variables (server-side only)
- ✅ No API keys exposed to frontend/browser
- ✅ User settings stored in localStorage (browser only)
- ✅ No data sent to third parties except AI providers

## License

MIT

## Support

- 🐛 [Report a bug](https://github.com/yourusername/leadforge/issues)
- 💡 [Request a feature](https://github.com/yourusername/leadforge/issues)
- ⭐ Star this repo if you find it useful!
