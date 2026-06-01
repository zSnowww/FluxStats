import { describe, it, expect } from 'vitest';
import { success, failure } from '../../src/domain/Result';

describe('Result Monad', () => {
  it('should create a Success instance', () => {
    const res = success('test');
    expect(res.isSuccess).toBe(true);
    expect(res.value).toBe('test');
  });

  it('should create a Failure instance', () => {
    const res = failure('error');
    expect(res.isFailure).toBe(true);
    expect(res.error).toBe('error');
  });
});
