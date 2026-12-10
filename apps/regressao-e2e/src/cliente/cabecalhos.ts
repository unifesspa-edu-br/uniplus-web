import { randomUUID } from 'node:crypto';

export function cabecalhosLeitura(token: string, accept?: string): Record<string, string> {
  return { Authorization: `Bearer ${token}`, ...(accept ? { Accept: accept } : {}) };
}

export function cabecalhosEscrita(
  token: string,
  accept?: string,
  etag?: string,
): Record<string, string> {
  return {
    ...cabecalhosLeitura(token, accept),
    ...(etag ? { 'If-Match': etag } : {}),
    'Idempotency-Key': randomUUID(),
  };
}
