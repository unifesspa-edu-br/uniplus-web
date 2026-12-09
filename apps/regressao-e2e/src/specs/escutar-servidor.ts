import { once } from 'node:events';
import type { Server } from 'node:net';
import { HOST_PROXY_LOCAL } from '../config/ambiente';
import { portaDoServidor } from '../config/servidor-local';

export async function escutarServidor(servidor: Server, host = HOST_PROXY_LOCAL): Promise<number> {
  servidor.listen(0, host);
  await once(servidor, 'listening');
  return portaDoServidor(servidor, 'Porta indisponível.');
}
