// Smoke test: exercises the renderers offline, then (optionally) the live API.
// Run: node src/smoke.js                         (offline only)
//      WPGOLDMINE_API_BASE=http://127.0.0.1:8099 node src/smoke.js --live
import { renderOpportunities, renderPlugin, renderPresets } from './render.js';

let failures = 0;
function check(name, cond) {
  if (cond) {
    console.log(`  ok   ${name}`);
  } else {
    failures++;
    console.error(`  FAIL ${name}`);
  }
}

console.log('renderPresets:');
const presets = renderPresets({
  data: [{ preset: 'abandoned-plugins', title: 'Abandoned Plugins', description: 'desc' }],
});
check('lists preset key', presets.includes('abandoned-plugins'));
check('empty handled', renderPresets({ data: [] }) === 'No presets available.');

console.log('renderOpportunities:');
const opp = renderOpportunities({
  data: [
    { name: 'Easy Google Fonts', slug: 'easy-google-fonts', active_installs: 100000, rating: 92, opportunity_score: 5.8, last_updated: '2021-07-23', wpgoldmine_url: 'https://wpgoldmine.io/plugin/easy-google-fonts' },
  ],
  meta: { returned: 1, total: 331, capped: true, preset: 'abandoned-plugins' },
  upsell: { message: 'Showing 1 of 331...', url: 'https://wpgoldmine.io/database' },
});
check('shows total', opp.includes('of 331'));
check('shows score', opp.includes('score 5.8'));
check('shows url', opp.includes('/plugin/easy-google-fonts'));
check('shows upsell', opp.includes('Showing 1 of 331'));
check('empty handled', renderOpportunities({ data: [], meta: {} }).includes('No matching plugins'));

console.log('renderPlugin:');
const plug = renderPlugin({
  data: { name: 'Easy Google Fonts', slug: 'easy-google-fonts', ecosystem: 'wordpress', active_installs: 100000, rating: 92, num_ratings: 218, last_updated: '2021-07-23', opportunity_score: 5.8, tags: ['fonts', 'typography'], short_description: 'Adds google fonts.' },
  upsell: { url: 'https://wpgoldmine.io/plugin/easy-google-fonts' },
});
check('shows name', plug.includes('Easy Google Fonts'));
check('shows rating', plug.includes('92/100'));
check('shows tags', plug.includes('fonts'));
check('missing data handled', renderPlugin({}) === 'No plugin data returned.');

if (failures) {
  console.error(`\n${failures} offline check(s) failed.`);
  process.exit(1);
}
console.log('\nAll offline checks passed.');

if (process.argv.includes('--live')) {
  const { listPresets, findOpportunities, getPlugin } = await import('./api.js');
  const base = process.env.WPGOLDMINE_API_BASE || 'https://wpgoldmine.io';
  console.log(`\nLive API: ${base}/api/v1`);
  try {
    const presetsLive = await listPresets();
    console.log(`  presets: ${presetsLive.data?.length ?? 0}`);
    const oppLive = await findOpportunities({ preset: 'abandoned-plugins' });
    console.log(`  opportunities: ${oppLive.meta?.returned}/${oppLive.meta?.total}`);
    const first = oppLive.data?.[0]?.slug;
    if (first) {
      const detail = await getPlugin(first);
      console.log(`  plugin: ${detail.data?.name}`);
    }
    console.log('  live checks ok.');
  } catch (e) {
    console.error(`  live error: ${e.message}`);
    process.exit(1);
  }
}
