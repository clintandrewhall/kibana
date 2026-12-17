/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import type { FixtureClock, FixtureSpec } from '../types';

export const alertRunFailed = ({ alertSnapshot }: FixtureClock): FixtureSpec => ({
  id: 'alert-run-failed',
  name: 'Alert · run failed · no findings',
  description:
    'The run ended before the agent recorded any findings. Investigations have no failed state, so the flyout shows an open investigation with only its trigger. The Slack message reports the failure.',
  covers: [
    'Overview: subject only, every finding section hidden',
    'Header: open, not running, no severity',
    'Slack: failed message with a reason',
  ],
  title: 'Kafka broker disk usage alert',
  startedMinutesAgo: 200,
  subjects: [
    {
      type: 'alert',
      id: 'alert-kafka-disk',
      summary: 'Kafka broker disk usage above 80%',
      trigger_type: 'automatic',
      snapshot: alertSnapshot(
        'alert-kafka-disk',
        'Kafka broker disk usage above 80%',
        'Disk usage on kafka-broker-2 is 84%, above the threshold of 80%.',
        205
      ),
    },
  ],
  notification: {
    phase: 'failed',
    reason: 'The AI connector returned an error: rate limit exceeded. Try again in a few minutes.',
  },
});
