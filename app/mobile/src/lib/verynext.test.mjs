import assert from 'node:assert/strict';
import { test } from 'node:test';

import { verynextProfile } from './verynext.ts';

test('demo profiles are stable and vary the goal, photo and journey together', () => {
  const ids = [3000, 3001, 3002, 3003, 3004, 3005];
  const profiles = ids.map(verynextProfile);
  assert.deepEqual(ids.map(verynextProfile), profiles);
  assert.equal(new Set(profiles.map(({ goal }) => goal.title)).size, ids.length);
  assert.equal(new Set(profiles.map(({ goal }) => goal.photo)).size, ids.length);
  const milestones = profiles.flatMap(({ history }) => history.map(({ title }) => title));
  assert.equal(new Set(milestones).size, milestones.length);
  for (const { goal, history } of profiles) {
    assert.ok(goal.raised > 0 && goal.raised < goal.target);
    assert.ok(Date.parse(history[0].when) > Date.parse(history[1].when));
  }
});
