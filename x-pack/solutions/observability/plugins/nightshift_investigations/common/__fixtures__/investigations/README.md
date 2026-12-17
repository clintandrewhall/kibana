# Investigation fixtures

Representative Nightshift investigations, built as the `Investigation` the investigation query API returns and the investigation flyout reads, with the Slack lifecycle message each one is sent as.

Most come from `nightshift/scripts/seed_nightshift_investigations.ts`. The rest add the flyout and Slack states those scenarios leave out: title pending, findings pending while a run continues, grouped and Alerting v2 alerts, every proposal status, and lists and text at their limits. Each fixture is named by trigger, state and what sets it apart, and lists what it covers.

```ts
import { createInvestigationFixtures } from '<plugin>/common/__fixtures__/investigations';

// Timestamps count back from `now`; pass a fixed time for stable output.
const fixtures = createInvestigationFixtures(Date.parse('2026-12-15T02:00:00Z'));
```

Tests, stories and scripts can import them. Shipped plugin code can't: `__fixtures__` is classified as test code.

## Layout

- `complete/`, `investigating/`, `ended/`: one file per fixture, grouped by where its run stands.
- `builders.ts`: charts, evidence, hypotheses, entities and proposals, and `createFixtureClock` for what takes a timestamp.
- `to_fixture.ts`: fills in ids, timestamps and the pending action count.
- `index.ts`: the list, in display order.

## Adding a fixture

Add a file to the folder for its state, exporting `(clock: FixtureClock) => FixtureSpec`, and list it in `index.ts`. `common/investigation_fixtures.test.ts` checks that every fixture renders as a Slack message, and that the fixtures together reach every status, severity, subject type, hypothesis status, proposal status, chart type, axis and unit.
