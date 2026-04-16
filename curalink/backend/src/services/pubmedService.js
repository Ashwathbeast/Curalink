import axios from 'axios';
import { XMLParser } from 'fast-xml-parser';

const PUBMED_BASE = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils';
const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@_' });

/**
 * Search PubMed and return a broad candidate pool, then return top results.
 * @param {string} query - expanded search query
 * @param {number} fetchCount - how many IDs to retrieve (broad pool)
 * @returns {Array} publications array
 */
export async function fetchPubMedPublications(query, fetchCount = 80) {
  try {
    // Step 1: Search — get IDs
    const searchUrl = `${PUBMED_BASE}/esearch.fcgi`;
    const searchResp = await axios.get(searchUrl, {
      params: {
        db: 'pubmed',
        term: query,
        retmax: fetchCount,
        sort: 'pub date',
        retmode: 'json',
        email: process.env.PUBMED_EMAIL || 'curalink@research.ai',
        tool: 'curalink'
      },
      timeout: 15000
    });

    const idList = searchResp.data?.esearchresult?.idlist || [];
    if (idList.length === 0) return [];

    // Step 2: Fetch full details in batches of 20
    const batchSize = 20;
    const allArticles = [];

    for (let i = 0; i < Math.min(idList.length, 60); i += batchSize) {
      const batch = idList.slice(i, i + batchSize);
      const fetchUrl = `${PUBMED_BASE}/efetch.fcgi`;
      
      try {
        const fetchResp = await axios.get(fetchUrl, {
          params: {
            db: 'pubmed',
            id: batch.join(','),
            retmode: 'xml',
            email: process.env.PUBMED_EMAIL || 'curalink@research.ai',
            tool: 'curalink'
          },
          timeout: 20000
        });

        const parsed = parser.parse(fetchResp.data);
        const articles = parsed?.PubmedArticleSet?.PubmedArticle;
        
        if (!articles) continue;
        
        const articleArray = Array.isArray(articles) ? articles : [articles];
        
        for (const article of articleArray) {
          const medline = article?.MedlineCitation;
          const articleData = medline?.Article;
          if (!articleData) continue;

          const pmid = medline?.PMID?.['#text'] || medline?.PMID || '';
          const title = articleData?.ArticleTitle?.['#text'] || 
                        articleData?.ArticleTitle || '';
          
          // Extract abstract
          let abstract = '';
          const abstractObj = articleData?.Abstract?.AbstractText;
          if (typeof abstractObj === 'string') {
            abstract = abstractObj;
          } else if (Array.isArray(abstractObj)) {
            abstract = abstractObj.map(a => {
              const label = a?.['@_Label'] ? `${a['@_Label']}: ` : '';
              const text = a?.['#text'] || a || '';
              return `${label}${text}`;
            }).join(' ');
          } else if (typeof abstractObj === 'object' && abstractObj?.['#text']) {
            abstract = abstractObj['#text'];
          }

          // Extract authors
          const authorList = articleData?.AuthorList?.Author;
          let authors = [];
          if (authorList) {
            const authorArray = Array.isArray(authorList) ? authorList : [authorList];
            authors = authorArray.slice(0, 5).map(a => {
              const last = a?.LastName || '';
              const fore = a?.ForeName || a?.Initials || '';
              return fore ? `${last} ${fore}` : last;
            }).filter(Boolean);
          }

          // Extract year
          const pubDate = articleData?.Journal?.JournalIssue?.PubDate;
          const year = pubDate?.Year || pubDate?.MedlineDate?.substring(0, 4) || '';
          
          // Journal
          const journal = articleData?.Journal?.Title || 
                          articleData?.Journal?.ISOAbbreviation || '';

          if (title && pmid) {
            allArticles.push({
              id: `pubmed_${pmid}`,
              pmid: String(pmid),
              title: String(title),
              abstract: abstract || 'Abstract not available.',
              authors,
              year: String(year),
              journal,
              source: 'PubMed',
              url: `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`,
              relevanceScore: 0 // will be scored later
            });
          }
        }
      } catch (batchErr) {
        console.error(`PubMed batch error (batch ${i}):`, batchErr.message);
      }
      
      // Small delay to respect NCBI rate limits
      await sleep(350);
    }

    return allArticles;
  } catch (err) {
    console.error('PubMed fetch error:', err.message);
    return [];
  }
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}
