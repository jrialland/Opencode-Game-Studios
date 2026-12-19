import test from 'node:test';
import assert from 'node:assert/strict';
import { BlockError, shouldRethrow } from '../errors.ts';

test('only intentional BlockError rethrows; internal errors fail open', () => {
  assert.equal(shouldRethrow(new BlockError('BLOCKED: bad json')), true);
  assert.equal(shouldRethrow(new Error('unexpected fs crash')), false);
  assert.equal(shouldRethrow(new TypeError('cannot read property')), false);
});
