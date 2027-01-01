import { describe, expect, it } from 'vitest';
import { labelChange } from '../src/index.js';
import { fillersOf, pageNetwork, type FolderReader, type PageResolution } from '../src/play/index.js';

const label = (name: string, kind: string, more: object = {}) => ({ name, kind, version: '1.0.0', owner: '@mercerpress', description: `The ${name}.`, engine: '^2', ...more });
const FOLDERS: Record<string, Record<string, object>> = {
  pack: { 'manifest.json': label('harbor-page', 'pack', { asks: { network: ['tiles.example.test'] } }), 'contract.json': { gives: [{ name: 'map', version: 1, description: 'A map.' }, { name: 'panel', version: 2, description: 'A panel.', takes: 'many' }] } },
  chart: { 'manifest.json': label('sea-chart', 'module', { asks: { network: ['charts.example.test'] } }), 'contract.json': { module: './chart.js', fills: [{ slot: 'map', version: 1 }] } },
  atlas: { 'manifest.json': label('atlas', 'module'), 'contract.json': { module: 'atlas.js', fills: [{ slot: 'map', version: 1 }, { slot: 'panel', version: 1 }] } },
  tides: { 'manifest.json': label('tides', 'module'), 'contract.json': { module: 'tides.js', fills: [{ giver: 'harbor-page', slot: 'panel' }, { giver: '@ironwrit/rail-page', slot: 'map' }] } },
  town: { 'manifest.json': label('aldwick', 'module'), 'content.json': { things: [] } },
};
const read: FolderReader = { tree: async (v) => Object.keys(FOLDERS[v] ?? {}).map((path) => ({ path, sha256: `${v}/${path}` })), blob: async (sha) => { const at = sha.indexOf('/'); return new TextEncoder().encode(JSON.stringify(FOLDERS[sha.slice(0, at)]![sha.slice(at + 1)])); } };
const reality: PageResolution = { version: { id: 'r' }, manifest: {}, entry: { ref: '@mercerpress/harbor-page', web: 'index.html' }, uses: [['@mercerpress/harbor-page', 'pack'], ['@ironwrit/sea-chart', 'chart'], ['@mercerpress/atlas', 'atlas'], ['tides', 'tides'], ['@mercerpress/aldwick', 'town']].map(([ref, versionId]) => ({ ref: ref!, versionId: versionId! })) };

describe('who fills the places of a page', () => {
  it('is found in any pack by the place and its version, or in the one pack that is named, in the order they are used', async () => {
    expect((await fillersOf(read, reality)).map((f) => [f.slot, f.item])).toEqual([['map', '@ironwrit/sea-chart'], ['map', '@mercerpress/atlas'], ['panel', 'tides']]);
    expect((await fillersOf(read, reality))[0]).toEqual({ slot: 'map', version: 1, item: '@ironwrit/sea-chart', label: 'sea chart', description: 'The sea-chart.', module: 'uses/@ironwrit/sea-chart/chart.js', folder: 'uses/@ironwrit/sea-chart/' });
  });
  it('is who the person chose where they did, in their order and no others', async () => {
    expect((await fillersOf(read, reality, { map: ['@mercerpress/atlas', '@nobody/gone'] })).filter((f) => f.slot === 'map').map((f) => f.item)).toEqual(['@mercerpress/atlas']);
    expect((await fillersOf(read, reality, { map: [] })).map((f) => f.slot)).toEqual(['panel']);
  });
  it('says every host that the page and its modules ask to reach, once', async () => {
    expect(await pageNetwork(read, reality, ['charts.example.test', 'own.example.test'])).toEqual(['charts.example.test', 'own.example.test', 'tiles.example.test']);
  });
});

it('lets a running Reality\'s label change in what it uses and in nothing else', () => {
  const was = JSON.stringify({ ...label('salt-harbor', 'reality'), uses: { 'harbor-page': '^1' } }), next = (more: object) => JSON.stringify({ ...JSON.parse(was), ...more });
  expect(labelChange(was, next({ uses: { 'harbor-page': '^1', '@mercerpress/aldwick': '^1.0.0' } }))).toBeNull();
  expect(labelChange(was, next({ owner: '@ironwrit' }))).toContain('only what a running Reality uses');
  expect(labelChange(was, next({ asks: { network: ['x.example.test'] } }))).toContain('only what');
  expect(labelChange(was, next({ uses: 'all' }))).toContain('would not hold');
});
