/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import type { FixtureClock, FixtureSpec } from '../types';

export const manualQuestionClosedTimedOut = (_clock: FixtureClock): FixtureSpec => ({
  id: 'manual-question-closed-timed-out',
  name: 'Manual question · closed before findings · timed out',
  description:
    'A long manual question whose run timed out. Someone closed it before the agent recorded anything. In the flyout the long question is truncated with an expand control.',
  covers: [
    'Header: closed status with no findings',
    'Subject: long manual question (truncated, expandable)',
    'Slack: timed-out message with no reason (falls back to the outcome)',
  ],
  title: 'Web frontend 5xx spike',
  status: 'closed',
  startedMinutesAgo: 400,
  subjects: [
    {
      type: 'manual',
      id: 'manual-web-5xx',
      summary:
        'Why did web-frontend return 5xx at 09:10? It lasted about four minutes, mostly on the product detail pages, and it lined up roughly with a CDN config change and a deploy of the recommendations service, so it could be either, or neither. Please check both and anything else that changed around then.',
      trigger_type: 'manual',
    },
  ],
  notification: { phase: 'timed_out' },
});
