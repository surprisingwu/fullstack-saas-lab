export interface ApiEnvironment {
  PORT: number;
  WEB_ORIGIN: string;
}

export function validateEnv(input: Record<string, unknown>): ApiEnvironment {
  const rawPort = input.PORT ?? '3001';
  const port = Number(rawPort);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535');
  }

  if (input.WEB_ORIGIN !== undefined && typeof input.WEB_ORIGIN !== 'string') {
    throw new Error('WEB_ORIGIN must be a valid HTTP(S) URL');
  }
  const webOrigin = input.WEB_ORIGIN ?? 'http://localhost:3000';
  let parsedOrigin: URL;
  try {
    parsedOrigin = new URL(webOrigin);
  } catch {
    throw new Error('WEB_ORIGIN must be a valid HTTP(S) URL');
  }
  if (!['http:', 'https:'].includes(parsedOrigin.protocol)) {
    throw new Error('WEB_ORIGIN must be a valid HTTP(S) URL');
  }

  return { PORT: port, WEB_ORIGIN: webOrigin };
}
