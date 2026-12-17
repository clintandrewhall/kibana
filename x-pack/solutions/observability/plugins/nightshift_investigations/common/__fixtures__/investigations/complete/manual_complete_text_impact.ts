/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import { timeChart, evidence, hypothesis, proposal, ASSIGNEES } from '../builders';
import type { FixtureClock, FixtureSpec } from '../types';

export const manualCompleteTextImpact = ({
  iso,
  timeSeries,
  annotation,
}: FixtureClock): FixtureSpec => ({
  id: 'manual-complete-text-impact',
  name: 'Manual question · complete · text-only impact, time tags',
  description:
    'Someone asked why cache latency rises every night. The impact is a table with no chart, and the summary carries the `<time>` tags the findings recorder writes.',
  covers: [
    'Subject: manual question (manual trigger)',
    'What happened: `<time>` tags (TimeAwareMarkdown in the flyout, plain text in Slack)',
    'Impact: text-only evidence (Markdown table)',
    'Hypothesis reason with **Tested:** and **Result:** sections (Slack keeps the result)',
    'Chart: range annotation on a line chart',
    'Severity: medium',
  ],
  title: 'Nightly batch saturates the cache-service connection pool',
  severity: 'medium',
  assignees: [ASSIGNEES.platform],
  startedMinutesAgo: 610,
  durationMinutes: 10,
  summary: `cache-service P99 latency rises from 2ms to 40ms every night between <time datetime="${iso(
    630
  )}">02:00</time> and <time datetime="${iso(610)}">02:20</time> UTC.`,
  verdict:
    'The nightly price-sync batch opens 400 connections to cache-service and exhausts its pool. Online traffic queues behind it for about 20 minutes.',
  subjects: [
    {
      type: 'manual',
      id: 'manual-cache-latency',
      summary: 'Why does cache latency rise every night at 02:00?',
      trigger_type: 'manual',
    },
  ],
  hypotheses: [
    hypothesis(
      'price-sync batch exhausts the connection pool',
      0.78,
      'confirmed',
      '**Tested:** compared connection counts with the batch schedule over the last 7 nights.\n**Result:** the pool hits its limit of 400 only while price-sync runs, and P99 latency follows.',
      evidence(
        'Open connections hit the pool limit of **400** while the batch runs, and P99 latency follows.',
        timeChart({
          title: 'cache-service open connections',
          yLabel: 'Connections',
          unit: 'number',
          series: [
            timeSeries('Open connections', 600, [42, 45, 44, 400, 400, 400, 400, 60, 41, 44]),
          ],
          annotations: [annotation(630, 'price-sync batch', 610)],
        })
      )
    ),
    hypothesis('Redis RDB snapshot at 02:00', 0.1, 'dismissed', 'Snapshots run at 04:00.'),
  ],
  proposals: [
    proposal(
      'Limit price-sync to 50 connections',
      'medium',
      'low',
      'Keeps headroom for online traffic.'
    ),
  ],
  impact: {
    summary:
      'For about 20 minutes each night, cart and pricing reads from cache-service slow from 2ms to 40ms P99. It is a low-traffic hour, so few shoppers notice, and there are no errors.',
    evidence: evidence(
      'P99 latency on cache-service during the batch window:\n\n| Window | P99 latency |\n| --- | --- |\n| 01:40–02:00 | 2ms |\n| 02:00–02:20 | 40ms |\n| 02:20–02:40 | 3ms |'
    ),
  },
  notification: { phase: 'completed' },
});
