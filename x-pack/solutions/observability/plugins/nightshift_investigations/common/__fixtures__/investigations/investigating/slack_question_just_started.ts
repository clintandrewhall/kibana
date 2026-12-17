/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import type { FixtureClock, FixtureSpec } from '../types';

export const slackQuestionJustStarted = (_clock: FixtureClock): FixtureSpec => ({
  id: 'slack-question-just-started',
  name: 'Slack question · investigating · title pending',
  description:
    'Someone asked a question in a Slack thread a minute ago. Agent Builder has not titled the conversation yet, so the flyout shows "New investigation". A later reply in the same thread has no trigger type, so the subject list hides it.',
  covers: [
    'Header: title pending, falls back to "New investigation"',
    'Subject: Slack thread with a permalink (manual trigger)',
    'Subject: a second Slack message without a trigger type (hidden)',
    'What happened: skeleton',
    'Slack: started message, titled from the run input',
  ],
  title: "Is order-processing slower since yesterday's deploy?",
  titlePending: true,
  inProgress: true,
  startedMinutesAgo: 1,
  subjects: [
    {
      type: 'slack_thread',
      id: 'slack:T0FIXTURE1:C0FIXTURE1:1790000000.000100',
      summary: "Is order-processing slower since yesterday's deploy?",
      trigger_type: 'manual',
      slack: {
        channel: 'C0FIXTURE1',
        thread_ts: '1790000000.000100',
        status_message_ts: '1790000001.000200',
        permalink: 'https://example.slack.com/archives/C0FIXTURE1/p1790000000000100',
      },
    },
    {
      type: 'slack_thread',
      id: 'slack:T0FIXTURE1:C0FIXTURE1:1790000000.000100:reply',
      summary: 'Also seeing it on the EU cluster.',
      slack: { channel: 'C0FIXTURE1', thread_ts: '1790000000.000100' },
    },
  ],
  notification: { phase: 'started' },
});
