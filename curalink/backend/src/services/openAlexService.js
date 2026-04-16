import axios from 'axios';

const OPENALEX_BASE = 'https://api.openalex.org/works';

/**
 * Fetch publications from OpenAlex with broad retrieval then filter.
 * @param {string} query - expanded search query
 * @param {number} totalTarget - broad pool size
 * @returns {Array} publications
 */
export async function fetchOpenAlexPublications(query, totalTarget = 100) {
  const perPage = 50;
  const pages = Math.ceil(totalTarget / perPage);
  const allWorks = [];

  for (let page = 1; page <= pages; page++) {
    try {
      // Fetch by relevance
      const relevanceResp = await axios.get(OPENALEX_BASE, {
        params: {
          search: query,
          'per-page': perPage,
          page,
          sort: 'relevance_score:desc',
          'filter': `from_publication_date:2015-01-01`,
          mailto: process.env.PUBMED_EMAIL || 'curalink@research.ai'
        },
        timeout: 15000
      });

      const works = relevanceResp.data?.results || [];
      
      for (const work of works) {
        const title = work?.title || work?.display_name || '';
        if (!title) continue;

        // Extract abstract from inverted index (OpenAlex format)
        let abstract = '';
        if (work?.abstract_inverted_index) {
          abstract = reconstructAbstract(work.abstract_inverted_index);
        }

        // Authors
        const authors = (work?.authorships || [])
          .slice(0, 5)
          .map(a => a?.author?.display_name || '')
          .filter(Boolean);

        // Year
        const year = work?.publication_year || 
                     work?.publication_date?.substring(0, 4) || '';

        // Journal / source
        const journal = work?.primary_location?.source?.display_name || 
                        work?.host_venue?.display_name || '';

        // URL
        const url = work?.primary_location?.landing_page_url || 
                    work?.doi ? `https://doi.org/${work.doi.replace('https://doi.org/', '')}` :
                    work?.id?.replace('https://openalex.org/', 'https://openalex.org/works/') || '';

        // Citations as quality signal
        const citedByCount = work?.cited_by_count || 0;

        allWorks.push({
          id: work?.id || `openalex_${Math.random()}`,
          title,
          abstract: abstract || 'Abstract not available.',
          authors,
          year: String(year),
          journal,
          source: 'OpenAlex',
          url,
          citedByCount,
          openAccessUrl: work?.open_access?.oa_url || null,
          relevanceScore: 0
        });
      }

      if (works.length < perPage) break; // no more results
    } catch (err) {
      console.error(`OpenAlex page ${page} error:`, err.message);
      break;
    }
  }

  return allWorks;
}

/**
 * Reconstruct abstract from OpenAlex inverted index format.
 * Format: { "word": [position1, position2, ...], ... }
 */
function reconstructAbstract(invertedIndex) {
  if (!invertedIndex || typeof invertedIndex !== 'object') return '';
  
  try {
    const positions = [];
    for (const [word, posArray] of Object.entries(invertedIndex)) {
      for (const pos of posArray) {
        positions.push({ pos, word });
      }
    }
    positions.sort((a, b) => a.pos - b.pos);
    return positions.map(p => p.word).join(' ');
  } catch {
    return '';
  }
}
