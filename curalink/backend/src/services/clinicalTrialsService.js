import axios from 'axios';

const CLINICAL_TRIALS_BASE = 'https://clinicaltrials.gov/api/v2/studies';

const STATUS_PRIORITY = {
  RECRUITING: 1,
  ENROLLING_BY_INVITATION: 2,
  ACTIVE_NOT_RECRUITING: 3,
  COMPLETED: 4,
  NOT_YET_RECRUITING: 5,
  SUSPENDED: 6,
  TERMINATED: 7,
  WITHDRAWN: 8
};

/**
 * Fetch clinical trials from ClinicalTrials.gov v2 API.
 * @param {string} disease - primary condition
 * @param {string} intervention - optional intervention/query
 * @param {string} location - optional location filter
 * @param {number} pageSize - number to fetch
 */
export async function fetchClinicalTrials(disease, intervention = '', location = '', pageSize = 50) {
  const allTrials = [];
  
  // Build multiple queries for broader coverage
  const queries = buildTrialQueries(disease, intervention, location);
  
  for (const queryParams of queries) {
    try {
      const resp = await axios.get(CLINICAL_TRIALS_BASE, {
        params: {
          ...queryParams,
          pageSize,
          format: 'json',
          fields: [
            'NCTId',
            'BriefTitle',
            'OfficialTitle', 
            'OverallStatus',
            'BriefSummary',
            'DetailedDescription',
            'EligibilityCriteria',
            'MinimumAge',
            'MaximumAge',
            'Sex',
            'Condition',
            'InterventionName',
            'InterventionType',
            'Phase',
            'StudyType',
            'LocationFacility',
            'LocationCity',
            'LocationState',
            'LocationCountry',
            'CentralContactName',
            'CentralContactPhone',
            'CentralContactEMail',
            'StartDate',
            'PrimaryCompletionDate',
            'EnrollmentCount',
            'StudyFirstPostDate',
            'LeadSponsorName'
          ].join('|')
        },
        timeout: 20000
      });

      const studies = resp.data?.studies || [];
      
      for (const study of studies) {
        const proto = study?.protocolSection;
        if (!proto) continue;

        const id = proto?.identificationModule?.nctId || '';
        const title = proto?.identificationModule?.briefTitle || 
                      proto?.identificationModule?.officialTitle || '';
        
        if (!id || !title) continue;

        const status = proto?.statusModule?.overallStatus || 'UNKNOWN';
        const summary = proto?.descriptionModule?.briefSummary || '';
        const eligibility = proto?.eligibilityModule?.eligibilityCriteria || '';
        const minAge = proto?.eligibilityModule?.minimumAge || '';
        const maxAge = proto?.eligibilityModule?.maximumAge || '';
        const sex = proto?.eligibilityModule?.sex || 'ALL';
        const phase = proto?.designModule?.phases?.join(', ') || '';
        const studyType = proto?.designModule?.studyType || '';
        const enrollment = proto?.designModule?.enrollmentInfo?.count || '';
        const sponsor = proto?.sponsorCollaboratorsModule?.leadSponsor?.name || '';
        const startDate = proto?.statusModule?.startDateStruct?.date || '';
        const completionDate = proto?.statusModule?.primaryCompletionDateStruct?.date || '';

        // Interventions
        const interventions = (proto?.armsInterventionsModule?.interventions || [])
          .slice(0, 3)
          .map(i => ({ type: i.type, name: i.name }));

        // Conditions
        const conditions = proto?.conditionsModule?.conditions || [];

        // Locations
        const locations = (proto?.contactsLocationsModule?.locations || [])
          .slice(0, 5)
          .map(loc => ({
            facility: loc.facility,
            city: loc.city,
            state: loc.state,
            country: loc.country
          }));

        // Contacts
        const centralContact = proto?.contactsLocationsModule?.centralContacts?.[0];
        const contact = centralContact ? {
          name: centralContact.name || '',
          phone: centralContact.phone || '',
          email: centralContact.eMail || ''
        } : null;

        allTrials.push({
          id: `trial_${id}`,
          nctId: id,
          title,
          status,
          statusPriority: STATUS_PRIORITY[status] || 9,
          summary,
          eligibility,
          minAge,
          maxAge,
          sex,
          phase,
          studyType,
          enrollment,
          sponsor,
          startDate,
          completionDate,
          interventions,
          conditions,
          locations,
          contact,
          url: `https://clinicaltrials.gov/study/${id}`,
          relevanceScore: 0
        });
      }
    } catch (err) {
      console.error('ClinicalTrials fetch error:', err.message);
    }
  }

  // Deduplicate by NCT ID
  const seen = new Set();
  return allTrials.filter(t => {
    if (seen.has(t.nctId)) return false;
    seen.add(t.nctId);
    return true;
  });
}

function buildTrialQueries(disease, intervention, location) {
  const queries = [];
  
  // Query 1: Disease + intervention, recruiting
  const q1 = { 'query.cond': disease };
  if (intervention) q1['query.intr'] = intervention;
  if (location) q1['query.locn'] = location;
  q1['filter.overallStatus'] = 'RECRUITING';
  queries.push(q1);

  // Query 2: Disease only, all statuses
  const q2 = { 'query.cond': disease };
  if (location) q2['query.locn'] = location;
  q2['filter.overallStatus'] = 'RECRUITING,COMPLETED,ACTIVE_NOT_RECRUITING';
  queries.push(q2);

  // Query 3: Combined term search
  if (intervention) {
    queries.push({
      'query.term': `${disease} ${intervention}`,
      'filter.overallStatus': 'RECRUITING,ACTIVE_NOT_RECRUITING,COMPLETED'
    });
  }

  return queries;
}
