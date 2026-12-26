import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { after, before, test } from 'node:test';

const TEST_DATA_DIR = path.resolve(
  process.cwd(),
  `.tmp-welfare-test-${process.pid}-${Date.now()}`,
);
process.env.PORTAL_DATA_DIR = TEST_DATA_DIR;
process.env.PORTAL_SCHEDULER_ENABLED = 'false';

const { createApiApp } = await import('../apiApp.ts');
const {
  evaluateOpportunityEligibility,
  normalizeProfileInput,
} = await import('../eligibilityEngine.ts');
const {
  CITIZEN_WELFARE_CATEGORIES,
  ensureOfficialCatalogSeeded,
} = await import('../officialCatalog.ts');
const { ingestionScheduler } = await import('../scheduler.ts');
const { getStoreStats, listStoredOpportunities } = await import('../store.ts');

let server: http.Server;
let baseUrl = '';

before(async () => {
  fs.mkdirSync(TEST_DATA_DIR, { recursive: true });
  ensureOfficialCatalogSeeded();
  const app = createApiApp();
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = server.address() as { port: number };
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

after(async () => {
  ingestionScheduler.stop();
  await new Promise<void>((resolve) => server.close(() => resolve()));
  fs.rmSync(TEST_DATA_DIR, { recursive: true, force: true });
});

test('1. ensureOfficialCatalogSeeded populates all 10 welfare categories and preserves independent tracks', () => {
  const stats = getStoreStats();
  assert.ok(stats.byType.scheme >= 35, 'Expected comprehensive scheme catalog');
  assert.ok(stats.byType.scholarship >= 5, 'Scholarships remain independent');
  assert.ok(stats.byType.internship >= 3, 'Internships remain independent');
  assert.ok(stats.byType.apprenticeship >= 4, 'Apprenticeships remain independent');

  for (const cat of CITIZEN_WELFARE_CATEGORIES) {
    assert.ok(
      (stats.bySchemeCategory[cat] ?? 0) >= 2,
      `Expected >=2 schemes in "${cat}", got ${stats.bySchemeCategory[cat] ?? 0}`,
    );
  }

  const allItems = listStoredOpportunities({ verifiedOnly: true, limit: 500 });
  const rurban = allItems.find((item) =>
    item.name.includes('Rurban Mission'),
  );
  assert.ok(rurban, 'Historical scheme record should be present');
  assert.equal(rurban?.source_trust_status, 'Historical');
  assert.equal(rurban?.status, 'closed');
});

test('2. Eligibility engine checks farmer status, occupation, district, and historical status', () => {
  const allItems = listStoredOpportunities({ verifiedOnly: true, limit: 500 });
  const pmKisan = allItems.find((item) => item.name.includes('PM-KISAN'));
  assert.ok(pmKisan, 'PM-KISAN should exist');

  const farmerEval = evaluateOpportunityEligibility(
    pmKisan!,
    normalizeProfileInput({
      age: '38',
      state: 'Madhya Pradesh',
      district: 'Bhopal',
      occupation: 'Farmer',
      farmerStatus: 'Yes',
    }),
  );
  assert.equal(farmerEval.eligibility_status, 'Eligible');
  assert.ok(
    farmerEval.validated_conditions.some((c) => /Farmer/i.test(c)),
  );

  const nonFarmerEval = evaluateOpportunityEligibility(
    pmKisan!,
    normalizeProfileInput({
      age: '21',
      state: 'Madhya Pradesh',
      occupation: 'Student',
      farmerStatus: 'No',
    }),
  );
  assert.equal(nonFarmerEval.eligibility_status, 'Not Eligible');

  const rurban = allItems.find((item) =>
    item.name.includes('Rurban Mission'),
  );
  assert.ok(rurban);
  const historicalEval = evaluateOpportunityEligibility(
    rurban!,
    normalizeProfileInput({
      age: '30',
      state: 'Madhya Pradesh',
    }),
  );
  assert.equal(historicalEval.eligibility_status, 'Not Eligible');
});

test('3. /api/opportunities and /api/recommendations filter cleanly by scheme_category and citizen profile', async () => {
  const oppRes = await fetch(
    `${baseUrl}/api/opportunities?scheme_category=${encodeURIComponent('Farmers & Agriculture')}`,
  );
  assert.equal(oppRes.status, 200);
  const oppBody = (await oppRes.json()) as {
    items: Array<{ name: string; scheme_category?: string }>;
    total: number;
  };
  assert.ok(oppBody.items.length >= 6);
  for (const item of oppBody.items) {
    assert.equal(item.scheme_category, 'Farmers & Agriculture');
  }

  const recRes = await fetch(`${baseUrl}/api/recommendations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      opportunityType: 'schemes',
      schemeCategory: 'Farmers & Agriculture',
      profile: {
        age: '40',
        state: 'Madhya Pradesh',
        district: 'Sehore',
        occupation: 'Farmer',
        farmerStatus: 'Yes',
      },
    }),
  });
  assert.equal(recRes.status, 200);
  const recBody = (await recRes.json()) as {
    opportunities: Array<{
      opportunity: { name: string; scheme_category?: string };
      eligibility_status: string;
    }>;
  };
  assert.ok(recBody.opportunities.length >= 5);
  assert.ok(
    recBody.opportunities.some((item) =>
      item.opportunity.name.includes('PM-KISAN'),
    ),
  );
  assert.ok(
    recBody.opportunities.some((item) =>
      item.opportunity.name.includes('Mukhyamantri Kisan Kalyan'),
    ),
  );
});
