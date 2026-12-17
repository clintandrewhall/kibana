/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

/**
 * Representative Nightshift investigations, as the investigation query API returns them and the
 * investigation flyout reads them, with the Slack lifecycle message each one is sent as. Most come
 * from `nightshift/scripts/seed_nightshift_investigations.ts`; the rest add the flyout and Slack
 * states those scenarios leave out, so that together they reach every area the flyout renders.
 */

import { createFixtureClock } from './builders';
import { toFixture } from './to_fixture';
import type { FixtureClock, FixtureSpec, InvestigationFixture } from './types';
import { significantEventComplete } from './complete/significant_event_complete';
import { significantEventCompleteMemoryLeak } from './complete/significant_event_complete_memory_leak';
import { significantEventCompleteCategoryChart } from './complete/significant_event_complete_category_chart';
import { significantEventCompleteOpenHypothesis } from './complete/significant_event_complete_open_hypothesis';
import { alertCompleteImpactByService } from './complete/alert_complete_impact_by_service';
import { manualCompleteTextImpact } from './complete/manual_complete_text_impact';
import { universalAlertCompleteUnresolved } from './complete/universal_alert_complete_unresolved';
import { significantEventCompleteActionsDecided } from './complete/significant_event_complete_actions_decided';
import { significantEventCompleteLimits } from './complete/significant_event_complete_limits';
import { significantEventClosedNoAction } from './complete/significant_event_closed_no_action';
import { significantEventJustStarted } from './investigating/significant_event_just_started';
import { slackQuestionJustStarted } from './investigating/slack_question_just_started';
import { alertInvestigatingFindingsPending } from './investigating/alert_investigating_findings_pending';
import { manualInvestigatingPartialFindings } from './investigating/manual_investigating_partial_findings';
import { alertRunFailed } from './ended/alert_run_failed';
import { manualQuestionClosedTimedOut } from './ended/manual_question_closed_timed_out';

export type { FixtureNotification, FixtureSection, InvestigationFixture } from './types';

const FIXTURES: ReadonlyArray<(clock: FixtureClock) => FixtureSpec> = [
  // Finished with findings.
  significantEventComplete,
  significantEventCompleteMemoryLeak,
  significantEventCompleteCategoryChart,
  significantEventCompleteOpenHypothesis,
  alertCompleteImpactByService,
  manualCompleteTextImpact,
  universalAlertCompleteUnresolved,
  significantEventCompleteActionsDecided,
  significantEventCompleteLimits,
  significantEventClosedNoAction,
  // Still running.
  significantEventJustStarted,
  slackQuestionJustStarted,
  alertInvestigatingFindingsPending,
  manualInvestigatingPartialFindings,
  // Ended without findings.
  alertRunFailed,
  manualQuestionClosedTimedOut,
];

/** Builds every fixture with its timestamps counting back from `now`, so "ago" times read naturally. */
export const createInvestigationFixtures = (now: number = Date.now()): InvestigationFixture[] => {
  const clock = createFixtureClock(now);
  return FIXTURES.map((fixture) => toFixture(fixture(clock), clock));
};
