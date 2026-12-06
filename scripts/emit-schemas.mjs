// Writes the JSON Schemas of contract 1.0's files into schemas/.
import { writeFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { zodToJsonSchema } from 'zod-to-json-schema';
import { Manifest, StructureFile, FolderContract, EngineDeclaration, ListingCheckResult, RemoteClientFrame, RemoteServerFrame, BuildList, SignedBuild } from '../dist/index.js';

mkdirSync('schemas', { recursive: true });
for (const f of readdirSync('schemas')) rmSync(`schemas/${f}`);
for (const [name, schema] of [['manifest', Manifest], ['structure', StructureFile], ['contract', FolderContract], ['engine', EngineDeclaration], ['listing-check', ListingCheckResult], ['remote-client-frame', RemoteClientFrame], ['remote-server-frame', RemoteServerFrame], ['build-list', BuildList], ['signed-build', SignedBuild]]) {
  writeFileSync(`schemas/${name}.schema.json`, JSON.stringify(zodToJsonSchema(schema, { name, $refStrategy: 'none' }), null, 2) + '\n');
}
console.log('schemas written');
