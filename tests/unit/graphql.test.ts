import { describe, expect, it, spyOn } from 'bun:test';
import { queryUser } from '@/github/graphql';

describe('GitHub GraphQL transport', () => {
  it.each(['not JSON', 'null', '123'])(
    'returns a typed failure for invalid response %s',
    async (body) => {
      const spy = spyOn(globalThis, 'fetch').mockResolvedValue(new Response(body));
      try {
        const result = await queryUser('query { user { login } }', 'octocat', 'fixture-token');
        expect(result.isFailure).toBe(true);
        if (result.isFailure) expect(result.error.code).toBe('EXTERNAL_SERVICE_ERROR');
      } finally {
        spy.mockRestore();
      }
    },
  );
});
