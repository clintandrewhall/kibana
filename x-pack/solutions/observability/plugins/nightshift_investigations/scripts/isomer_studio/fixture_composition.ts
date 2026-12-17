/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import type { Composition, PrimitiveNode } from '@elastic/isomer-sdk';
import { buildInvestigationSlackComposition } from '../../server/lib/notifications/investigation_slack_composition';
import { toNotifiableInvestigation } from '../../server/lib/notifications/to_notifiable_investigation';
import type { InvestigationFixture } from '../../common/__fixtures__/investigations';

/** The lifecycle message composition a fixture's investigation is sent to Slack as. */
export const toFixtureComposition = ({
  investigation,
  notification: { phase, automationName, reason, runTitle, url },
}: InvestigationFixture): Composition<PrimitiveNode> => ({
  type: 'view',
  body: buildInvestigationSlackComposition({
    investigation: toNotifiableInvestigation(investigation, runTitle),
    url,
    automationName,
    phase,
    reason,
  }),
});
