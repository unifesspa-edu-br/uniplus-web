import { HOST_PROXY_LOCAL } from '../config/ambiente';
import { iniciarProxySeguro } from '../config/proxy-seguro';

export function iniciarProxyParaPorta(porta: number, maquina = HOST_PROXY_LOCAL) {
  return iniciarProxySeguro('local', undefined, new Set([`http://${maquina}:${porta}`]));
}

export function portaDoProxy(proxy: { servidor: string }): number {
  return Number(new URL(proxy.servidor).port);
}
