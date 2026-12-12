const DEFAULT_TIMEOUT_MS = 10000;

function resolveProvider() {
  const explicit = (process.env.AI_PROVIDER || '').trim().toLowerCase();
  const hasGemini = Boolean(process.env.GEMINI_API_KEY?.trim());
  const hasGroq = Boolean(process.env.GROQ_API_KEY?.trim());

  if (explicit === 'gemini' || (!explicit && hasGemini)) {
    if (!hasGemini) {
      const err = new Error('GEMINI_API_KEY is missing in backend environment variables.');
      err.status = 503;
      throw err;
    }
    return 'gemini';
  }

  if (explicit === 'groq' || (!explicit && hasGroq)) {
    if (!hasGroq) {
      const err = new Error('GROQ_API_KEY is missing in backend environment variables.');
      err.status = 503;
      throw err;
    }
    return 'groq';
  }

  const err = new Error('AI search is not configured. Set GEMINI_API_KEY or GROQ_API_KEY in backend/.env.');
  err.status = 503;
  throw err;
}

function buildPrompt(query, categories) {
  const catList = categories.length ? categories.map((c) => c.name).join(', ') : 'Electronics, Fashion, Home & Kitchen, Beauty, Sports & Fitness, Books';
  return [
    'You are an e-commerce search intent parser for Shopmate (an Indian online store using INR / ₹).',
    'Extract structured search filters from the user query and return ONLY valid JSON with no extra text.',
    `Available store categories: ${catList}.`,
    'JSON schema:',
    '{',
    '  "category": string | null, // Best matching category from the available list, or a concise product type if none match, or null',
    '  "minPrice": number | null, // Minimum budget in INR, or null',
    '  "maxPrice": number | null, // Maximum budget in INR, or null',
    '  "brand": string | null, // Brand name if explicitly mentioned, else null',
    '  "purpose": string | null, // Intended use case (e.g., "running", "gaming", "programming", "online classes"), else null',
    '  "specifications": string[], // Technical specs or features (e.g., ["wireless", "good battery", "mechanical"])',
    '  "keywords": string[] // Core product nouns/terms for matching product titles and descriptions',
    '}',
    'Rules:',
    '- Do not invent brands or prices not implied by the query.',
    '- For "budget" without a number, keep maxPrice null and include "budget" or relevant features in specifications/keywords.',
    '- Normalize Indian rupee shorthand like "1.5k" -> 1500, "60k" -> 60000.',
    `User query: ${JSON.stringify(query)}`,
  ].join('\n');
}

function parseJsonResponse(text) {
  const cleaned = String(text || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) return JSON.parse(match[0]);
    const err = new Error('AI returned an invalid JSON response.');
    err.status = 502;
    throw err;
  }
}

const DEFAULT_GEMINI_VISION_MODEL = 'gemini-3.5-flash-lite';
const GEMINI_VISION_FALLBACKS = ['gemini-flash-lite-latest', 'gemini-3.6-flash', 'gemini-flash-latest'];
const DEFAULT_GROQ_VISION_MODEL = 'meta-llama/llama-4-scout-17b-16e-instruct';

export function resolveVisionModel(provider, configuredModel) {
  const override = process.env.AI_VISION_MODEL?.trim();
  if (override) return override;

  const model = (configuredModel || '').trim();
  if (provider === 'gemini') {
    if (model && /^gemini-(?:1\.5|2\.|3\.|4-|flash)/i.test(model) && !/embedding|imagen|tts|transcribe/i.test(model)) {
      return model;
    }
    return DEFAULT_GEMINI_VISION_MODEL;
  }

  if (model && /vision|llava|llama-4-(?:scout|maverick)/i.test(model)) {
    return model;
  }
  return DEFAULT_GROQ_VISION_MODEL;
}

async function callGemini(systemInstruction, userPrompt, timeoutMs, { model: modelOverride, image } = {}) {
  const model = modelOverride || process.env.AI_MODEL?.trim() || 'gemini-2.5-flash';
  const apiKey = process.env.GEMINI_API_KEY.trim();
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const parts = [{ text: userPrompt }];
  if (image?.buffer && image?.mimeType) {
    parts.push({
      inlineData: {
        mimeType: image.mimeType,
        data: image.buffer.toString('base64'),
      },
    });
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(timeoutMs),
    body: JSON.stringify({
      ...(systemInstruction ? { systemInstruction: { parts: [{ text: systemInstruction }] } } : {}),
      contents: [{ role: 'user', parts }],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    const err = new Error(`Gemini API error (${res.status}): ${detail.slice(0, 200) || res.statusText}`);
    err.status = res.status === 429 ? 429 : 502;
    err.httpStatus = res.status;
    throw err;
  }

  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    const err = new Error('Gemini returned an empty response.');
    err.status = 502;
    throw err;
  }
  return parseJsonResponse(text);
}

async function callGroq(systemInstruction, userPrompt, timeoutMs, { model: modelOverride, image } = {}) {
  const model = modelOverride || process.env.AI_MODEL?.trim() || 'llama-3.3-70b-versatile';
  const apiKey = process.env.GROQ_API_KEY.trim();

  const userContent = image?.buffer && image?.mimeType
    ? [
        { type: 'text', text: userPrompt },
        { type: 'image_url', image_url: { url: `data:${image.mimeType};base64,${image.buffer.toString('base64')}` } },
      ]
    : userPrompt;

  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    signal: AbortSignal.timeout(timeoutMs),
    body: JSON.stringify({
      model,
      temperature: 0.1,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemInstruction || 'You return strict JSON responses.' },
        { role: 'user', content: userContent },
      ],
    }),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    const err = new Error(`Groq API error (${res.status}): ${detail.slice(0, 200) || res.statusText}`);
    err.status = res.status === 429 ? 429 : 502;
    throw err;
  }

  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content;
  if (!text) {
    const err = new Error('Groq returned an empty response.');
    err.status = 502;
    throw err;
  }
  return parseJsonResponse(text);
}

/**
 * Call the configured LLM provider (Gemini or Groq) and return parsed structured JSON.
 */
export async function callStructuredAi(systemInstruction, userPrompt, { timeoutMs: customTimeout } = {}) {
  const provider = resolveProvider();
  const timeoutMs = Math.max(2000, Math.min(30000, Number(customTimeout || process.env.AI_TIMEOUT_MS) || DEFAULT_TIMEOUT_MS));

  if (provider === 'gemini') {
    const models = [...new Set([process.env.AI_MODEL?.trim(), 'gemini-2.5-flash-lite', 'gemini-2.5-flash'].filter(Boolean))];
    let lastErr;
    for (const model of models) {
      try {
        return await callGemini(systemInstruction, userPrompt, timeoutMs, { model });
      } catch (err) {
        const isTimeout = err.name === 'TimeoutError' || err.name === 'AbortError';
        const status = isTimeout ? 504 : (err.httpStatus || err.status || 'unknown');
        console.error(`[AI] Gemini model "${model}" failed (status=${status}): ${err.message}`);
        if (isTimeout) {
          const timeoutErr = new Error('AI request timed out. Please try again.');
          timeoutErr.status = 504;
          lastErr = timeoutErr;
        } else {
          lastErr = err;
        }
      }
    }
    throw lastErr;
  }

  try {
    return await callGroq(systemInstruction, userPrompt, timeoutMs);
  } catch (err) {
    if (err.name === 'TimeoutError' || err.name === 'AbortError') {
      const timeoutErr = new Error('AI request timed out. Please try again.');
      timeoutErr.status = 504;
      throw timeoutErr;
    }
    throw err;
  }
}

/**
 * Call a vision-capable model through the configured AI provider and return parsed JSON.
 */
export async function callVisionAi(systemInstruction, userPrompt, image, { timeoutMs: customTimeout } = {}) {
  const provider = resolveProvider();
  const timeoutMs = Math.max(4000, Math.min(35000, Number(customTimeout || process.env.AI_VISION_TIMEOUT_MS || 12000)));
  const visionModel = resolveVisionModel(provider, process.env.AI_MODEL);

  try {
    if (provider === 'gemini') {
      const candidates = [...new Set([visionModel, ...GEMINI_VISION_FALLBACKS])];
      let lastErr;
      for (const candidate of candidates) {
        try {
          const data = await callGemini(systemInstruction, userPrompt, timeoutMs, { model: candidate, image });
          return { data, provider, model: candidate };
        } catch (err) {
          lastErr = err;
          const retryable = err.name === 'TimeoutError' || err.name === 'AbortError' || [400, 404, 502, 503].includes(err.httpStatus);
          if (!retryable) throw err;
        }
      }
      throw lastErr;
    }
    const data = await callGroq(systemInstruction, userPrompt, timeoutMs, { model: visionModel, image });
    return { data, provider, model: visionModel };
  } catch (err) {
    if (err.name === 'TimeoutError' || err.name === 'AbortError') {
      const timeoutErr = new Error('Visual setup analysis timed out. Please try again.');
      timeoutErr.status = 504;
      throw timeoutErr;
    }
    throw err;
  }
}

export function getActiveAiInfo() {
  try {
    const provider = resolveProvider();
    const model = process.env.AI_MODEL?.trim() || (provider === 'gemini' ? 'gemini-2.5-flash' : 'llama-3.3-70b-versatile');
    return { provider, model, visionModel: resolveVisionModel(provider, model) };
  } catch {
    return { provider: 'fallback', model: 'deterministic-rules', visionModel: null };
  }
}

/**
 * Extract structured search intent from a natural-language query using the configured LLM provider.
 */
export async function extractSearchIntent(query, categories = []) {
  const prompt = buildPrompt(query, categories);
  return callStructuredAi(
    'You extract structured e-commerce search intent as strict JSON.',
    prompt,
  );
}
