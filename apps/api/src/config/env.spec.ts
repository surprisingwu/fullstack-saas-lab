import { validateEnv } from './env';

describe('validateEnv', () => {
  it('provides local development defaults', () => {
    expect(validateEnv({})).toEqual({
      PORT: 3001,
      WEB_ORIGIN: 'http://localhost:3000',
    });
  });

  it('accepts valid overrides', () => {
    expect(
      validateEnv({ PORT: '4100', WEB_ORIGIN: 'https://example.com' }),
    ).toEqual({
      PORT: 4100,
      WEB_ORIGIN: 'https://example.com',
    });
  });

  it.each(['0', '65536', 'not-a-port'])('rejects invalid port %s', (PORT) => {
    expect(() => validateEnv({ PORT })).toThrow('PORT');
  });

  it('rejects a non-http origin', () => {
    expect(() => validateEnv({ WEB_ORIGIN: 'file:///tmp/app' })).toThrow(
      'WEB_ORIGIN',
    );
  });
});
