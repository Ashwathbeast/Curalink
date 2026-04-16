import axios from 'axios';

const OLLAMA_BASE = process.env.OLLAMA_BASE_URL || 'http://localhost:11434';
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'mistral';
const HF_API_KEY = process.env.HF_API_KEY;
const HF_MODEL = process.env.HF_MODEL || 'mistralai/Mistral-7B-Instruct-v0.2';

/**
 * Generate a structured medical research response using the LLM.
 * Pipeline: Ollama (primary) → HuggingFace (fallback) → Template (last resort)
 */
export async function generateMedicalResponse({
  userQuery,
  disease,
  patientContext,
  publications,
  trials,
  conversationHistory = [],
  retrievalStats = {}
}) {
  const prompt = buildPrompt({
    userQuery, disease, patientContext,
    publications, trials, conversationHistory
  });

  // Try Ollama first (local, private, fast)
  try {
    const ollamaResponse = await callOllama(prompt);
    if (ollamaResponse) {
      return { text: ollamaResponse, model: OLLAMA_MODEL, provider: 'ollama' };
    }
  } catch (err) {
    console.log('Ollama unavailable, trying HuggingFace:', err.message);
  }

  // Fallback: HuggingFace Inference API
  if (HF_API_KEY && HF_API_KEY !== 'your_hf_api_key_here') {
    try {
      const hfResponse = await callHuggingFace(prompt);
      if (hfResponse) {
        return { text: hfResponse, model: HF_MODEL, provider: 'huggingface' };
      }
    } catch (err) {
      console.log('HuggingFace unavailable:', err.message);
    }
  }

  // Last resort: structured template-based response
  console.log('Using template fallback response');
  return {
    text: buildTemplateResponse({ userQuery, disease, patientContext, publications, trials }),
    model: 'template',
    provider: 'template'
  };
}

// ─── Ollama ──────────────────────────────────────────────────────────────────

async function callOllama(prompt) {
  const resp = await axios.post(`${OLLAMA_BASE}/api/generate`, {
    model: OLLAMA_MODEL,
    prompt,
    stream: false,
    options: {
      temperature: 0.3,
      top_p: 0.9,
      num_predict: 1200
    }
  }, { timeout: 60000 });

  return resp.data?.response || null;
}

// ─── HuggingFace ─────────────────────────────────────────────────────────────

async function callHuggingFace(prompt) {
  const resp = await axios.post(
    `https://api-inference.huggingface.co/models/${HF_MODEL}`,
    {
      inputs: prompt,
      parameters: {
        max_new_tokens: 1000,
        temperature: 0.3,
        top_p: 0.9,
        do_sample: true,
        return_full_text: false
      }
    },
    {
      headers: {
        'Authorization': `Bearer ${HF_API_KEY}`,
        'Content-Type': 'application/json'
      },
      timeout: 45000
    }
  );

  const generated = resp.data?.[0]?.generated_text || resp.data?.generated_text || '';
  return generated || null;
}

// ─── Prompt Builder ──────────────────────────────────────────────────────────

function buildPrompt({ userQuery, disease, patientContext, publications, trials, conversationHistory }) {
  const patientInfo = [
    patientContext?.name ? `Patient: ${patientContext.name}` : '',
    patientContext?.location ? `Location: ${patientContext.location}` : ''
  ].filter(Boolean).join(' | ');

  const pubsContext = publications.slice(0, 6).map((p, i) => 
    `[P${i+1}] "${p.title}" (${p.source}, ${p.year}) — ${p.abstract?.substring(0, 300)}...`
  ).join('\n');

  const trialsContext = trials.slice(0, 4).map((t, i) =>
    `[T${i+1}] "${t.title}" — Status: ${t.status} | Phase: ${t.phase || 'N/A'} | ${t.summary?.substring(0, 200)}...`
  ).join('\n');

  const recentHistory = conversationHistory.slice(-4).map(m =>
    `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content.substring(0, 150)}`
  ).join('\n');

  return `You are Curalink, an expert AI medical research assistant. You provide accurate, evidence-based medical information by analyzing research publications and clinical trials. You NEVER hallucinate facts — only reference information from the provided research data.

${patientInfo ? `PATIENT CONTEXT: ${patientInfo}` : ''}
PRIMARY CONDITION: ${disease}

${recentHistory ? `CONVERSATION HISTORY:\n${recentHistory}\n` : ''}

CURRENT USER QUERY: ${userQuery}

RESEARCH PUBLICATIONS (${publications.length} retrieved, showing top 6):
${pubsContext || 'No publications retrieved.'}

CLINICAL TRIALS (${trials.length} retrieved, showing top 4):
${trialsContext || 'No clinical trials retrieved.'}

TASK: Generate a structured, personalized medical research response. Follow this EXACT format:

## Condition Overview
[2-3 sentences explaining the condition in context of the query. Be specific and evidence-based.]

## Research Insights
[3-4 key insights drawn DIRECTLY from the publications above. Reference them as [P1], [P2], etc. Be specific about findings, not generic.]

## Clinical Trial Opportunities
[If trials are available, mention 2-3 relevant ones. If status is RECRUITING, highlight this. Reference as [T1], [T2], etc. If no relevant trials, briefly explain.]

## Key Takeaway
[1-2 sentence personalized summary addressing the user's specific query and condition context.]

## Important Note
This information is for research purposes only and does not constitute medical advice. Please consult a qualified healthcare professional before making any medical decisions.

CRITICAL RULES:
- Only reference facts from the provided research data above
- Do NOT invent statistics, drug names, or findings not present in the data
- If publications don't directly answer the query, say so honestly
- Be specific about ${patientContext?.name ? patientContext.name + "'s" : "the patient's"} condition (${disease})
- Keep response focused and clinically useful`;
}

// ─── Template Fallback ───────────────────────────────────────────────────────

function buildTemplateResponse({ userQuery, disease, patientContext, publications, trials }) {
  const patientName = patientContext?.name ? `, ${patientContext.name}` : '';
  const recruitingTrials = trials.filter(t => t.status === 'RECRUITING').slice(0, 3);
  const completedTrials = trials.filter(t => t.status === 'COMPLETED').slice(0, 2);

  const pubInsights = publications.slice(0, 4).map((p, i) => 
    `**[P${i+1}]** ${p.title} (${p.year}) — ${p.abstract?.substring(0, 200)}...`
  ).join('\n\n');

  const trialDetails = trials.slice(0, 3).map((t, i) =>
    `**[T${i+1}] ${t.title}** — Status: ${t.status}${t.phase ? ` | Phase: ${t.phase}` : ''}${t.contact?.email ? ` | Contact: ${t.contact.email}` : ''}`
  ).join('\n\n');

  return `## Condition Overview
Based on your query about "${userQuery}" in the context of ${disease}${patientName}, here is a research-backed overview synthesized from ${publications.length} publications and ${trials.length} clinical trials.

## Research Insights
${pubInsights || 'Research data is being processed. Please refine your query for more specific results.'}

## Clinical Trial Opportunities
${trials.length > 0 ? `Found **${recruitingTrials.length} recruiting** and **${completedTrials.length} completed** trials relevant to ${disease}.\n\n${trialDetails}` : `No clinical trials were found matching your specific query. Try broadening your search terms.`}

## Key Takeaway
The research landscape for ${disease} continues to evolve. ${recruitingTrials.length > 0 ? `There are currently ${recruitingTrials.length} actively recruiting clinical trials you may qualify for.` : 'Consult with a specialist for the most current treatment options.'}

## Important Note
This information is for research purposes only and does not constitute medical advice. Please consult a qualified healthcare professional before making any medical decisions.`;
}
