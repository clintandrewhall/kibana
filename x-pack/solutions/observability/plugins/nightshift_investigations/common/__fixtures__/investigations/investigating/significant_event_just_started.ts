/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import { viaAutomation } from '../builders';
import type { FixtureClock, FixtureSpec } from '../types';

export const significantEventJustStarted = (_clock: FixtureClock): FixtureSpec => ({
  id: 'significant-event-just-started',
  name: 'Significant event · investigating · nothing recorded yet',
  description:
    'The agent started a minute ago and has written nothing. The flyout shows the live "Investigating" state and a summary skeleton. There is no severity yet.',
  covers: [
    'Header: live "Investigating" state, no severity tile, no assignees',
    'What happened: skeleton (in progress, no summary)',
    'Proposed actions: hidden while loading',
    'Slack: started message',
  ],
  title: 'DNS resolution failures in us-east-1 AZ-b',
  inProgress: true,
  startedMinutesAgo: 3,
  subjects: [
    {
      type: 'significant_event',
      id: 'evt-004',
      summary: 'DNS resolver — intermittent resolution failures',
      trigger_type: 'automatic',
      via: viaAutomation('Network health'),
    },
  ],
  notification: { phase: 'started', automationName: 'Network health' },
});
