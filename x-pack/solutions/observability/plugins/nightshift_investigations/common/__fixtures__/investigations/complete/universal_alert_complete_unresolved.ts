/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import { timeChart, evidence, chartEvidence, hypothesis, proposal } from '../builders';
import type { FixtureClock, FixtureSpec } from '../types';

export const universalAlertCompleteUnresolved = ({
  timeSeries,
  annotation,
  alertSnapshot,
}: FixtureClock): FixtureSpec => ({
  id: 'universal-alert-complete-unresolved',
  name: 'Alerting v2 alert · complete · no confirmed hypothesis',
  description:
    'An Alerting v2 alert. The run ended without confirming a cause, so every hypothesis reads as unresolved or dismissed and there is no winner in the hypothesis tree.',
  covers: [
    'Subject: v2 (universal) alert, linked to its episode page',
    'Hypotheses: no confirmed one (Slack shows the leading open one instead)',
    'Hypothesis evidence: before/after settings table',
    'Impact: line chart with a deploy annotation',
  ],
  title: 'Catalog index lag returns empty search facets for new SKUs',
  severity: 'medium',
  startedMinutesAgo: 61,
  durationMinutes: 6,
  summary:
    'The empty-result share on search-api rose after the catalog-service deploy. Only SKUs published after the deploy are affected.',
  verdict:
    'New SKUs are probably invisible to search until the next index refresh, but the run could not confirm whether the deploy or the indexing backlog delays them.',
  subjects: [
    {
      type: 'alert',
      id: 'alert-v2-search-empty-results',
      summary: 'Search empty-result share above 3%',
      trigger_type: 'automatic',
      snapshot: alertSnapshot(
        'alert-v2-search-empty-results',
        'Search empty-result share above 3%',
        'Empty-result share on search-api is 4.4%, above the threshold of 3%.',
        61,
        'universal'
      ),
    },
  ],
  hypotheses: [
    hypothesis(
      'Refresh interval changed in the catalog-service deploy',
      0.62,
      'investigating',
      'Only products created after the deploy are missing.',
      evidence(
        'The catalog index settings changed with the deploy:\n\n| Setting | Before | After |\n| --- | --- | --- |\n| `index.refresh_interval` | `1s` | `15m` |'
      )
    ),
    hypothesis(
      'Indexing backlog in catalog-service',
      0.3,
      'investigating',
      'The indexing queue grew after the deploy, but drained within minutes.'
    ),
    hypothesis(
      'Search cache serving stale facets',
      0.05,
      'dismissed',
      'Cache hit rate on facet queries is unchanged.'
    ),
  ],
  proposals: [
    proposal(
      'Restore the 1s refresh interval',
      'medium',
      'low',
      'New SKUs become searchable again within seconds.',
      { code: 'PUT catalog/_settings\n{ "index.refresh_interval": "1s" }' }
    ),
  ],
  impact: {
    summary:
      'About 340 products published since the deploy do not show up in search for up to 15 minutes. Roughly 4% of searches return no results, up from 1%.',
    evidence: chartEvidence(
      timeChart({
        title: 'Searches with no results',
        yLabel: 'Empty-result share',
        unit: 'percent',
        series: [
          timeSeries(
            'Empty results',
            55,
            [1.0, 1.1, 0.9, 1.0, 3.2, 4.4, 5.1, 2.8, 4.1, 4.9, 2.9, 4.2]
          ),
        ],
        annotations: [annotation(90, 'catalog-service deploy')],
      })
    ),
  },
  notification: { phase: 'completed' },
});
