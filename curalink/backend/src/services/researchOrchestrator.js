import { fetchPubMedPublications } from './pubmedService.js';
import { fetchOpenAlexPublications } from './openAlexService.js';
import { fetchClinicalTrials } from './clinicalTrialsService.js';
import { expandQuery, rankAndFilter, needsReRetrieval, buildContextSummary } from './queryIntelligenceService.js';
import { generateMedicalResponse } from './llmService.js';

/**
 * Main research pipeline orchestrator.
 * Coordinates: query expansion → parallel retrieval → ranking → LLM synthesis
 */
export async function runResearchPipeline({
  userQuery,
  disease,
  patientContext = {},
  sessionMessages = [],
  isFollowUp = false
}) {
  const startTime = Date.now();

  // ── Step 1: Query Expansion ──────────────────────────────────────────────
  const queries = expandQuery(disease, userQuery, patientContext.location);

  console.log(`🔍 Query expansion: "${queries.primary}"`);
  console.log(`📊 PubMed query: "${queries.pubmed}"`);

  // ── Step 2: Check if re-retrieval needed for follow-ups ──────────────────
  let publications = [];
  let trials = [];

  const lastQuery = sessionMessages.filter(m => m.role === 'user').slice(-2)[0]?.content || '';
  const shouldRetrieve = !isFollowUp || needsReRetrieval(userQuery, lastQuery, disease);

  if (shouldRetrieve) {
    // ── Step 3: Parallel retrieval from all sources ──────────────────────
    console.log('🔄 Fetching from PubMed, OpenAlex, ClinicalTrials in parallel...');
    
    const [pubmedResults, openAlexResults, trialsResults] = await Promise.allSettled([
      fetchPubMedPublications(queries.pubmed, 80),
      fetchOpenAlexPublications(queries.openAlex, 100),
      fetchClinicalTrials(
        disease,
        queries.trials.intervention,
        queries.trials.location,
        50
      )
    ]);

    const pubmedPubs = pubmedResults.status === 'fulfilled' ? pubmedResults.value : [];
    const openAlexPubs = openAlexResults.status === 'fulfilled' ? openAlexResults.value : [];
    trials = trialsResults.status === 'fulfilled' ? trialsResults.value : [];

    console.log(`📚 Retrieved: ${pubmedPubs.length} PubMed, ${openAlexPubs.length} OpenAlex, ${trials.length} trials`);

    // ── Step 4: Merge publication pools ─────────────────────────────────
    publications = [...pubmedPubs, ...openAlexPubs];
  }

  // ── Step 5: Rank and filter ──────────────────────────────────────────────
  const { publications: rankedPubs, trials: rankedTrials, stats } = rankAndFilter(
    publications,
    trials,
    disease,
    userQuery,
    8,  // top 8 publications
    6   // top 6 trials
  );

  console.log(`✅ After ranking: ${rankedPubs.length} pubs, ${rankedTrials.length} trials selected from ${stats.pubsCandidates} candidates`);

  // ── Step 6: Build conversation context ──────────────────────────────────
  const contextSummary = buildContextSummary(sessionMessages, patientContext);

  // ── Step 7: LLM synthesis ────────────────────────────────────────────────
  console.log('🤖 Generating LLM response...');
  const llmResult = await generateMedicalResponse({
    userQuery,
    disease,
    patientContext,
    publications: rankedPubs,
    trials: rankedTrials,
    conversationHistory: sessionMessages.slice(-6),
    retrievalStats: stats
  });

  const elapsed = Date.now() - startTime;
  console.log(`⏱️ Pipeline completed in ${elapsed}ms | LLM: ${llmResult.provider}/${llmResult.model}`);

  return {
    response: llmResult.text,
    publications: rankedPubs,
    trials: rankedTrials,
    metadata: {
      llmModel: llmResult.model,
      llmProvider: llmResult.provider,
      processingTimeMs: elapsed,
      retrievalStats: stats,
      query: queries.primary,
      disease,
      timestamp: new Date().toISOString()
    }
  };
}
