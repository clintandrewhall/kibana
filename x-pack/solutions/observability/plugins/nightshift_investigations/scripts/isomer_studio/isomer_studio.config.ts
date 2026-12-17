/*
 * Copyright Elasticsearch B.V. and/or licensed to Elasticsearch B.V. under one
 * or more contributor license agreements. Licensed under the Elastic License
 * 2.0; you may not use this file except in compliance with the Elastic License
 * 2.0.
 */

import { chartsPack, chartsStudio } from '@elastic/isomer-primitives-charts';
import type { StudioConfig } from '@elastic/isomer-sdk';
import { MAX_INPUT_CHARACTERS, MAX_INPUT_VALUES } from '@elastic/isomer-sdk';
import { createKibanaIsomerRuntime } from '@kbn/isomer';
import { componentsPack } from '@kbn/isomer-components';
import { createInvestigationFixtures } from '../../common/__fixtures__/investigations';

// The `isomer` plugin's runtime, so previews match what Slack is sent.
const runtime = createKibanaIsomerRuntime({
  packs: [componentsPack, chartsPack],
  inputBudget: { values: MAX_INPUT_VALUES, characters: MAX_INPUT_CHARACTERS },
});

export const studioConfig = {
  title: 'Nightshift investigations',
  runtime,
  presets: [chartsStudio],
  apps: [
    {
      id: 'investigations',
      title: 'Investigation fixtures',
      description:
        'Representative Nightshift investigations and the Slack message each is sent as, on every surface.',
      load: async () => ({
        default: (await import('./investigation_fixtures_app')).InvestigationFixturesApp,
      }),
      pages: createInvestigationFixtures().map(({ id, name, section }) => ({
        path: id,
        title: name,
        section,
      })),
    },
  ],
} satisfies StudioConfig;
