/**
 * Query Intelligence Service
 * Handles query expansion, candidate pool ranking, and result refinement.
 * This is the "brain" of the retrieval pipeline.
 */

const CURRENT_YEAR = new Date().getFullYear();

// ─── Query Expansion ────────────────────────────────────────────────────────

/**
 * Expand a user query intelligently by combining disease + intent.
 * Returns multiple query variants for broad coverage.
 */
export function expandQuery(disease, userQuery, location = '') {
  const normalizedDisease = disease.trim().toLowerCase();
  const normalizedQuery = userQuery.trim().toLowerCase();

  const queries = {
    primary: '',       // Main combined query
    pubmed: '',        // PubMed-optimized (MeSH-like terms)
    openAlex: '',      // OpenAlex free-text
    trials: {
      condition: disease,
      intervention: '',
      location: location || ''
    }
  };

  // If query already contains disease name, use as-is
  const queryContainsDisease = normalizedQuery.includes(normalizedDisease.split(' ')[0]);
  
  if (queryContainsDisease) {
    queries.primary = userQuery;
  } else {
    queries.primary = `${userQuery} ${disease}`;
  }

  // PubMed: use Boolean AND for precision
  queries.pubmed = queryContainsDisease
    ? `(${userQuery}[Title/Abstract]) AND (clinical trial[Publication Type] OR review[Publication Type])`
    : `(${userQuery}[Title/Abstract]) AND (${disease}[MeSH Terms] OR ${disease}[Title/Abstract])`;

  // OpenAlex: natural language
  queries.openAlex = queries.primary;

  // Extract intervention for clinical trials
  queries.trials.intervention = extractIntervention(userQuery, disease);

  return queries;
}

/**
 * Extract likely intervention/treatment from the query.
 */
function extractIntervention(query, disease) {
  const q = query.toLowerCase();
  const treatmentKeywords = [
    'treatment', 'therapy', 'drug', 'medication', 'surgery', 'vaccine',
    'immunotherapy', 'chemotherapy', 'radiation', 'stem cell', 'gene therapy',
    'deep brain stimulation', 'dbs', 'crispr', 'car-t', 'biologics'
  ];

  // If query is about treatment/therapy, use query itself
  for (const kw of treatmentKeywords) {
    if (q.includes(kw)) return query;
  }

  // Otherwise, no specific intervention
  return '';
}

// ─── Relevance Scoring ───────────────────────────────────────────────────────

/**
 * Score a publication based on multiple signals.
 * Returns a 0-100 relevance score.
 */
export function scorePublication(pub, disease, query) {
  let score = 0;
  const titleLower = (pub.title || '').toLowerCase();
  const abstractLower = (pub.abstract || '').toLowerCase();
  const diseaseLower = disease.toLowerCase();
  const queryTerms = query.toLowerCase().split(/\s+/).filter(t => t.length > 3);

  // ── Title relevance (weight: 35) ──
  if (titleLower.includes(diseaseLower)) score += 20;
  
  let titleTermMatches = 0;
  for (const term of queryTerms) {
    if (titleLower.includes(term)) titleTermMatches++;
  }
  score += Math.min(15, titleTermMatches * 5);

  // ── Abstract relevance (weight: 25) ──
  if (abstractLower.includes(diseaseLower)) score += 10;
  
  let abstractTermMatches = 0;
  for (const term of queryTerms) {
    if (abstractLower.includes(term)) abstractTermMatches++;
  }
  score += Math.min(15, abstractTermMatches * 3);

  // ── Recency (weight: 20) ──
  const year = parseInt(pub.year) || 2015;
  if (year >= CURRENT_YEAR - 1) score += 20;
  else if (year >= CURRENT_YEAR - 3) score += 15;
  else if (year >= CURRENT_YEAR - 5) score += 10;
  else if (year >= CURRENT_YEAR - 8) score += 5;

  // ── Source credibility (weight: 10) ──
  if (pub.source === 'PubMed') score += 8;   // Peer-reviewed
  else if (pub.source === 'OpenAlex') score += 5;

  // ── Citation count for OpenAlex (weight: 10) ──
  if (pub.citedByCount !== undefined) {
    if (pub.citedByCount >= 100) score += 10;
    else if (pub.citedByCount >= 50) score += 7;
    else if (pub.citedByCount >= 10) score += 4;
    else score += 2;
  }

  // ── Penalize missing abstract ──
  if (!pub.abstract || pub.abstract === 'Abstract not available.') score -= 10;

  return Math.max(0, Math.min(100, score));
}

/**
 * Score a clinical trial based on relevance signals.
 */
export function scoreTrial(trial, disease, query) {
  let score = 0;
  const titleLower = (trial.title || '').toLowerCase();
  const summaryLower = (trial.summary || '').toLowerCase();
  const diseaseLower = disease.toLowerCase();
  const queryTerms = query.toLowerCase().split(/\s+/).filter(t => t.length > 3);

  // Title match
  if (titleLower.includes(diseaseLower)) score += 25;
  for (const term of queryTerms) {
    if (titleLower.includes(term)) score += 8;
  }

  // Summary match
  for (const term of queryTerms) {
    if (summaryLower.includes(term)) score += 4;
  }

  // Status priority (recruiting = most useful)
  score += Math.max(0, (10 - trial.statusPriority) * 5);

  // Phase relevance (phase 3 > phase 2 > phase 1)
  const phase = (trial.phase || '').toLowerCase();
  if (phase.includes('phase 3') || phase.includes('phase3')) score += 15;
  else if (phase.includes('phase 2') || phase.includes('phase2')) score += 10;
  else if (phase.includes('phase 1') || phase.includes('phase1')) score += 5;
  else if (phase.includes('4')) score += 18;

  // Has contact info (useful for patients)
  if (trial.contact?.email || trial.contact?.phone) score += 8;

  // Location match
  if (query.toLowerCase().includes(trial.locations?.[0]?.country?.toLowerCase() || '')) {
    score += 5;
  }

  return Math.min(100, score);
}

// ─── Ranking Pipeline ────────────────────────────────────────────────────────

/**
 * Full ranking pipeline: score → sort → deduplicate → top-K
 */
export function rankAndFilter(publications, trials, disease, query, topPubs = 8, topTrials = 6) {
  // Score publications
  const scoredPubs = publications.map(pub => ({
    ...pub,
    relevanceScore: scorePublication(pub, disease, query)
  }));

  // Score trials
  const scoredTrials = trials.map(trial => ({
    ...trial,
    relevanceScore: scoreTrial(trial, disease, query)
  }));

  // Sort by score descending
  scoredPubs.sort((a, b) => b.relevanceScore - a.relevanceScore);
  scoredTrials.sort((a, b) => b.relevanceScore - a.relevanceScore);

  // Deduplicate pubs by title similarity
  const dedupedPubs = deduplicateByTitle(scoredPubs);

  // Return top K
  return {
    publications: dedupedPubs.slice(0, topPubs),
    trials: scoredTrials.slice(0, topTrials),
    stats: {
      pubsCandidates: publications.length,
      trialsCandidates: trials.length,
      pubsReturned: Math.min(topPubs, dedupedPubs.length),
      trialsReturned: Math.min(topTrials, scoredTrials.length)
    }
  };
}

/**
 * Remove near-duplicate publications by title similarity.
 */
function deduplicateByTitle(pubs) {
  const seen = new Set();
  return pubs.filter(pub => {
    // Normalize title for comparison
    const normalized = pub.title
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .substring(0, 80); // Compare first 80 chars
    
    if (seen.has(normalized)) return false;
    seen.add(normalized);
    return true;
  });
}

// ─── Context Awareness ───────────────────────────────────────────────────────

/**
 * Determine if re-retrieval is needed for a follow-up query.
 */
export function needsReRetrieval(currentQuery, previousQuery, previousDisease) {
  const current = currentQuery.toLowerCase();
  const previous = previousQuery.toLowerCase();

  // Signals that indicate we need fresh data
  const needsFreshData = [
    'latest', 'recent', 'new', 'current', 'updated',
    'clinical trial', 'treatment', 'study', 'research',
    'drug', 'therapy', 'surgery'
  ];

  for (const signal of needsFreshData) {
    if (current.includes(signal)) return true;
  }

  // If query is very different from previous, re-retrieve
  const currentWords = new Set(current.split(/\s+/));
  const previousWords = new Set(previous.split(/\s+/));
  const overlap = [...currentWords].filter(w => previousWords.has(w)).length;
  const similarity = overlap / Math.max(currentWords.size, previousWords.size);

  return similarity < 0.3; // Less than 30% overlap = new topic
}

/**
 * Build context summary from conversation history for LLM.
 */
export function buildContextSummary(messages, patientContext) {
  const recentMessages = messages.slice(-6); // Last 3 turns
  
  const contextParts = [];
  
  if (patientContext?.name) contextParts.push(`Patient: ${patientContext.name}`);
  if (patientContext?.disease) contextParts.push(`Primary condition: ${patientContext.disease}`);
  if (patientContext?.location) contextParts.push(`Location: ${patientContext.location}`);

  const conversationSummary = recentMessages.map(m => 
    `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content.substring(0, 200)}`
  ).join('\n');

  return {
    patientInfo: contextParts.join(' | '),
    recentConversation: conversationSummary,
    currentDisease: patientContext?.disease || extractDiseaseFromHistory(recentMessages)
  };
}

function extractDiseaseFromHistory(messages) {
  // Look back through messages for disease context
  for (const msg of [...messages].reverse()) {
    if (msg.metadata?.disease) return msg.metadata.disease;
  }
  return '';
}
