import { isNewer, parseManifest } from '../update';

const sha = 'a'.repeat(64);
const good = {
  version: '1.0.5',
  versionCode: 5,
  notes: 'Edit a spend, past pays.',
  apk: { url: 'https://github.com/almostworkingdev/everyrand/releases/download/v5/everyrand.apk', sha256: sha, bytes: 54000000 },
};

test('accepts a GitHub release manifest', () => {
  expect(parseManifest(good)).toEqual(good);
});

test('rejects downloads not over HTTPS or not from GitHub', () => {
  expect(parseManifest({ ...good, apk: { ...good.apk, url: 'http://github.com/x.apk' } })).toBeNull();
  expect(parseManifest({ ...good, apk: { ...good.apk, url: 'https://evil.example.com/x.apk' } })).toBeNull();
});

test('rejects broken manifests', () => {
  expect(parseManifest(null)).toBeNull();
  expect(parseManifest({ ...good, versionCode: '5' })).toBeNull();
  expect(parseManifest({ ...good, apk: { ...good.apk, sha256: 'xyz' } })).toBeNull();
});

test('only a higher version code is newer', () => {
  const m = parseManifest(good)!;
  expect(isNewer(m, 4)).toBe(true);
  expect(isNewer(m, 5)).toBe(false);
  expect(isNewer(m, 6)).toBe(false);
});
