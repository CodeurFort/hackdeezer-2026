import assert from 'node:assert/strict';
import test from 'node:test';

// Metro's asset require is not available under Node; the lookup only needs a placeholder ID.
globalThis.require = () => 1;
const { ACCESSORIES, validLook } = await import('./mascot.ts');
delete globalThis.require;

test('an old scarf is dropped without changing Mo’s other wardrobe choices', () => {
  const keep = { skin: 'gold', pose: 'map', face: 'shades', head: 'crown' };
  assert.deepEqual(validLook({ ...keep, neck: 'scarf' }), keep);
  assert.equal(Object.hasOwn(ACCESSORIES, 'scarf'), false);
});