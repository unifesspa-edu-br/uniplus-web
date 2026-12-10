import { once } from 'node:events';
import { HOST_PROXY_LOCAL } from './ambiente';
import type { Server } from 'node:net';

export function portaDoServidor(servidor: Server, mensagemDeErro: string): number {
  const endereco = servidor.address();
  if (!endereco || typeof endereco === 'string') throw new Error(mensagemDeErro);
  return endereco.port;
}

export function fecharServidor(servidor: Server): Promise<void> {
  return new Promise((resolve, reject) =>
    servidor.close((erro) => (erro ? reject(erro) : resolve())),
  );
}

export async function escutarServidor(servidor: Server, host = HOST_PROXY_LOCAL): Promise<number> {
  servidor.listen(0, host);
  await once(servidor, 'listening');
  return portaDoServidor(servidor, 'Porta indisponível.');
}
