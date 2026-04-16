import express from 'express';
import { fetchPubMedPublications } from '../services/pubmedService.js';
import { fetchOpenAlexPublications } from '../services/openAlexService.js';
import { fetchClinicalTrials } from '../services/clinicalTrialsService.js';
import { expandQuery, rankAndFilter } from '../services/queryIntelligenceService.js';

const router = express.Router();

// GET /api/research/publications?query=...&disease=...
router.get('/publications', async (req, res) => {
  try {
    const { query = '', disease = '' } = req.query;
    if (!query) return res.status(400).json({ error: 'query param required' });

    const queries = expandQuery(disease, query);
    
    const [pubmed, openAlex] = await Promise.allSettled([
      fetchPubMedPublications(queries.pubmed, 40),
      fetchOpenAlexPublications(queries.openAlex, 50)
    ]);

    const all = [
      ...(pubmed.status === 'fulfilled' ? pubmed.value : []),
      ...(openAlex.status === 'fulfilled' ? openAlex.value : [])
    ];

    const { publications } = rankAndFilter(all, [], disease, query, 8, 0);
    return res.json({ publications, total: all.length });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// GET /api/research/trials?disease=...&location=...
router.get('/trials', async (req, res) => {
  try {
    const { disease = '', location = '', intervention = '' } = req.query;
    if (!disease) return res.status(400).json({ error: 'disease param required' });

    const trials = await fetchClinicalTrials(disease, intervention, location, 50);
    const { trials: ranked } = rankAndFilter([], trials, disease, disease, 0, 6);
    return res.json({ trials: ranked, total: trials.length });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;
