import type { Server } from 'node:net';

export function portaDoServidor(servidor: Server, mensagemDeErro: string): number {
  const endereco = servidor.address();
  if (!endereco || typeof endereco === 'string') throw new Error(mensagemDeErro);
  return endereco.port;
}
