const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');
const asar = require('@electron/asar');
const resources = path.resolve('release/cloud-verificacion-2.0.0/win-unpacked/resources');
const archive = path.join(resources, 'app.asar');
const files = asar.listPackage(archive);
assert(!files.some(f => /\.(db|sqlite|xlsx|migration\.json)$/i.test(f) || /^[/\\](server|backups|scripts|release|docs)[/\\]/.test(f) || /[/\\]\.env(?:$|\.)/.test(f)), 'Private files in archive');
for (const file of ['remote-client.cjs', 'electron-main.cjs', 'preload.cjs', 'database.cjs', 'auth.cjs', 'shared-options.cjs', 'client-links.cjs', 'price-seed.cjs', 'data/precios-iniciales.json']) {
  assert.deepEqual(asar.extractFile(archive, file), fs.readFileSync(file), file);
}
assert.equal(JSON.parse(asar.extractFile(archive, 'package.json')).version, '2.0.0');
assert.deepEqual(JSON.parse(fs.readFileSync(path.join(resources, 'client-config.json'), 'utf8')), { mode: 'cloud', apiUrl: 'https://api-valentina.invalid' });
assert(files.some(f => /[/\\]dist[/\\]index\.html$/.test(f)));
console.log('PASS: cloud package matches source, public configuration only, no database, exports, backend or environment files. Verification build is not for customer installation.');
