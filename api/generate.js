// Vercel Serverless Function - Email Generation
// Environment Variables Required:
// - ANTHROPIC_API_KEY (for Claude)
// - GROQ_API_KEY (for Groq)
// - GEMINI_API_KEY (for Gemini)
// - TAVILY_API_KEY (for web search with Groq/external Claude)

export const config = {
  maxDuration: 60, // Allow up to 60 seconds for API calls with search
};

export default async function handler(req, res) {
  // Only allow POST
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { 
      provider, 
      model, 
      lead, 
      settings, 
      includeWebResearch 
    } = req.body;

    // Validate required fields
    if (!provider || !model || !lead || !settings) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Get API keys from environment
    const apiKeys = {
      claude: process.env.ANTHROPIC_API_KEY,
      groq: process.env.GROQ_API_KEY,
      gemini: process.env.GEMINI_API_KEY,
      tavily: process.env.TAVILY_API_KEY,
    };

    // Check if we have the required API key
    if (!apiKeys[provider]) {
      return res.status(400).json({ 
        error: `${provider.toUpperCase()} API key not configured on server` 
      });
    }

    // Perform web search if enabled
    let searchResults = '';
    if (includeWebResearch && apiKeys.tavily && provider !== 'gemini') {
      searchResults = await performWebSearch(apiKeys.tavily, lead);
    }

    // Build prompts
    const systemPrompt = buildSystemPrompt(settings);
    const userPrompt = buildUserPrompt(lead, searchResults, includeWebResearch, provider);

    // Call the appropriate AI provider
    let fullResponse = '';

    if (provider === 'claude') {
      fullResponse = await callClaude(apiKeys.claude, model, systemPrompt, userPrompt);
    } else if (provider === 'groq') {
      fullResponse = await callGroq(apiKeys.groq, model, systemPrompt, userPrompt);
    } else if (provider === 'gemini') {
      fullResponse = await callGemini(apiKeys.gemini, model, systemPrompt, userPrompt, includeWebResearch && !searchResults);
    } else {
      return res.status(400).json({ error: 'Invalid provider' });
    }

    // Parse the response
    const parsed = parseResponse(fullResponse);

    return res.status(200).json({
      success: true,
      ...parsed
    });

  } catch (error) {
    console.error('Generate API Error:', error);
    return res.status(500).json({ 
      error: error.message || 'Failed to generate email' 
    });
  }
}

// Web search using Tavily
async function performWebSearch(tavilyKey, lead) {
  try {
    const searchQuery = `${lead.name} ${lead.company || ''} ${lead.title || ''}`.trim();
    
    const [personResults, companyResults] = await Promise.all([
      tavilySearch(tavilyKey, searchQuery),
      lead.company ? tavilySearch(tavilyKey, `${lead.company} company news recent updates`) : null
    ]);

    let results = '';
    if (personResults || companyResults) {
      results = '\n\n=== WEB RESEARCH RESULTS ===\n';
      if (personResults) {
        results += `\n--- About ${lead.name} ---\n${personResults}`;
      }
      if (companyResults) {
        results += `\n--- About ${lead.company} ---\n${companyResults}`;
      }
      results += '\n=== END OF RESEARCH ===\n';
    }
    
    return results;
  } catch (error) {
    console.error('Search error:', error);
    return '';
  }
}

async function tavilySearch(apiKey, query) {
  const response = await fetch('https://api.tavily.com/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      api_key: apiKey,
      query: query,
      search_depth: 'basic',
      max_results: 5,
      include_answer: true
    })
  });

  const data = await response.json();
  
  if (data.error) {
    throw new Error(data.error);
  }

  let searchResults = '';
  if (data.answer) {
    searchResults += `Summary: ${data.answer}\n\n`;
  }
  if (data.results && data.results.length > 0) {
    searchResults += 'Sources:\n';
    data.results.forEach((result, i) => {
      searchResults += `${i + 1}. ${result.title}\n   ${result.content}\n\n`;
    });
  }

  return searchResults;
}

// Build system prompt
function buildSystemPrompt(settings) {
  return `You are an expert cold email copywriter and researcher. Your job is to write highly personalized, compelling cold emails that get responses.

Guidelines:
- Tone: ${settings.tone}
- Length: ${settings.emailLength} (short: 50-80 words, medium: 80-120 words, long: 120-180 words)
- Personalize based on recipient's role, company, and any research provided
- Lead with value, not features
- Be specific, avoid generic phrases
- Clear, low-friction call to action
- Sound human, not templated
- Use the web research results to add specific, relevant personalization

Sender: ${settings.yourName || '[Name]'}, ${settings.yourRole || '[Role]'} at ${settings.yourCompany || '[Company]'}
Product: ${settings.productDescription}
Value Prop: ${settings.valueProposition || 'Not specified'}
CTA: ${settings.callToAction}`;
}

// Build user prompt
function buildUserPrompt(lead, searchResults, includeWebResearch, provider) {
  return `Write a personalized cold email to:

Name: ${lead.name}
Email: ${lead.email}
Company: ${lead.company || 'Unknown'}
Title: ${lead.title || 'Unknown'}
Website: ${lead.website || 'Not provided'}
LinkedIn: ${lead.linkedin || 'Not provided'}
Notes: ${lead.notes || 'None'}
${searchResults}

Based on all available information${searchResults ? ' including the web research results above' : ''}, write a highly personalized email.

Return your response in EXACTLY this format:

RESEARCH_FINDINGS:
- [Key finding 1 about the person or company]
- [Key finding 2]
- [Key finding 3]

PERSONALIZATION_ANGLE:
[One sentence explaining the angle you'll use to personalize]

SUBJECT_LINE_1: [First subject line option - curiosity-driven]
SUBJECT_LINE_2: [Second subject line option - value-driven]
SUBJECT_LINE_3: [Third subject line option - direct approach]

EMAIL_BODY:
[The full email body here]`;
}

// Claude API call
async function callClaude(apiKey, model, systemPrompt, userPrompt) {
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01'
    },
    body: JSON.stringify({
      model: model,
      max_tokens: 1500,
      system: systemPrompt,
      messages: [{ role: 'user', content: userPrompt }]
    })
  });

  const data = await response.json();
  
  if (data.error) {
    throw new Error(data.error.message || 'Claude API error');
  }

  return data.content
    .filter(item => item.type === 'text')
    .map(item => item.text)
    .join('\n');
}

// Groq API call
async function callGroq(apiKey, model, systemPrompt, userPrompt) {
  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: model,
      max_tokens: 1500,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt }
      ]
    })
  });

  const data = await response.json();
  
  if (data.error) {
    throw new Error(data.error.message || 'Groq API error');
  }

  return data.choices[0]?.message?.content || '';
}

// Gemini API call
async function callGemini(apiKey, model, systemPrompt, userPrompt, useGoogleSearch) {
  const requestBody = {
    contents: [{
      parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }]
    }],
    generationConfig: {
      maxOutputTokens: 1500
    }
  };

  // Add Google Search grounding if enabled
  if (useGoogleSearch) {
    requestBody.tools = [{
      googleSearch: {}
    }];
  }

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(requestBody)
    }
  );

  const data = await response.json();
  
  if (data.error) {
    throw new Error(data.error.message || 'Gemini API error');
  }

  return data.candidates?.[0]?.content?.parts?.[0]?.text || '';
}

// Parse AI response
function parseResponse(fullResponse) {
  const researchMatch = fullResponse.match(/RESEARCH_FINDINGS:([\s\S]*?)(?=PERSONALIZATION_ANGLE:|$)/);
  const findings = researchMatch 
    ? researchMatch[1].trim().split('\n').filter(l => l.trim().startsWith('-')).map(l => l.trim().replace(/^-\s*/, '')) 
    : [];

  const angleMatch = fullResponse.match(/PERSONALIZATION_ANGLE:\s*([\s\S]*?)(?=SUBJECT_LINE_1:|$)/);
  const angle = angleMatch ? angleMatch[1].trim() : '';

  const subject1Match = fullResponse.match(/SUBJECT_LINE_1:\s*(.+)/);
  const subject2Match = fullResponse.match(/SUBJECT_LINE_2:\s*(.+)/);
  const subject3Match = fullResponse.match(/SUBJECT_LINE_3:\s*(.+)/);

  const subjects = [
    subject1Match ? subject1Match[1].trim() : 'Quick question',
    subject2Match ? subject2Match[1].trim() : '',
    subject3Match ? subject3Match[1].trim() : ''
  ].filter(Boolean);

  const bodyMatch = fullResponse.match(/EMAIL_BODY:\s*([\s\S]*?)$/);
  const body = bodyMatch ? bodyMatch[1].trim() : fullResponse;

  return {
    findings,
    angle,
    subjects,
    body,
    subject: subjects[0] || 'Quick question'
  };
}
