import test from 'node:test';
import assert from 'node:assert/strict';
import { periodData } from './history.js';

test('주간·월간·연간 전후 표본은 같은 날짜와 근무일을 집계한다', () => {
  const annual = periodData(2, 0);
  assert.equal(annual.bins.length, 12);
  for (const [mode, length] of [[0, 53], [1, 12]]) {
    let count = 0;
    for (let i = 0; i < length; i++) {
      const {before, after, bins} = periodData(mode, i);
      assert.equal(before.count, after.count);
      assert.equal(bins.reduce((n, b) => n + (b.after?.count || 0), 0), after.count);
      if (mode === 1) assert.deepEqual(after, annual.bins[i].after);
      for (const s of [before, after]) {
        assert(s.score >= 0 && s.score <= 100 && s.grade >= 1 && s.grade <= 5);
      }
      count += after.count;
    }
    assert.equal(count, annual.after.count);
  }
  assert.equal(periodData(0, 52).bins[0].range, '12/31');
});
