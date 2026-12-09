import * as http from 'node:http';
import * as net from 'node:net';
import type { Duplex } from 'node:stream';
import { HOST_PROXY_LOCAL, validarHostPermitido } from './ambiente';
import type { AmbienteRegressao } from './tipos';

interface ContextoProxy {
  ambiente: AmbienteRegressao;
  registrarRecusa: () => void;
}

interface ProxySeguro {
  servidor: string;
  fechar: () => Promise<void>;
}

export function validarDestinoDoProxy(url: string, ambiente: AmbienteRegressao): URL {
  const destino = new URL(url);
  if (!['http:', 'https:'].includes(destino.protocol) || destino.username || destino.password) {
    throw new Error('Destino inválido.');
  }
  validarHostPermitido('Destino da tela', destino.href, ambiente);
  return destino;
}

function encaminharHttp(
  entrada: http.IncomingMessage,
  saida: http.ServerResponse,
  contexto: ContextoProxy,
): void {
  let destino: URL;
  try {
    destino = validarDestinoDoProxy(entrada.url ?? '', contexto.ambiente);
    if (destino.protocol !== 'http:') throw new Error('Protocolo inválido.');
  } catch {
    recusarHttp(saida, contexto);
    return;
  }
  enviarRequisicaoHttp(entrada, saida, destino);
}

function recusarHttp(saida: http.ServerResponse, contexto: ContextoProxy): void {
  contexto.registrarRecusa();
  saida.writeHead(403).end();
}

function enviarRequisicaoHttp(
  entrada: http.IncomingMessage,
  saida: http.ServerResponse,
  destino: URL,
): void {
  const requisicao = http.request(
    destino,
    { method: entrada.method, headers: { ...entrada.headers, host: destino.host } },
    (resposta) => encaminharRespostaHttp(resposta, saida),
  );
  requisicao.on('error', () => saida.destroy());
  acompanharInterrupcaoHttp(entrada, saida, requisicao);
  entrada.pipe(requisicao);
}

function acompanharInterrupcaoHttp(
  entrada: http.IncomingMessage,
  saida: http.ServerResponse,
  requisicao: http.ClientRequest,
): void {
  entrada.on('error', () => requisicao.destroy());
  entrada.on('aborted', () => requisicao.destroy());
  saida.on('error', () => requisicao.destroy());
  saida.on('close', () => {
    if (!saida.writableFinished) requisicao.destroy();
  });
}

function encaminharRespostaHttp(resposta: http.IncomingMessage, saida: http.ServerResponse): void {
  resposta.on('error', () => saida.destroy());
  resposta.on('close', () => {
    if (!resposta.complete) saida.destroy();
  });
  saida.on('close', () => {
    if (!saida.writableFinished) resposta.destroy();
  });
  saida.writeHead(resposta.statusCode ?? 502, resposta.headers);
  resposta.pipe(saida);
}

function conectarTunel(
  entrada: http.IncomingMessage,
  cliente: Duplex,
  inicial: Buffer,
  contexto: ContextoProxy,
): void {
  let destino: URL;
  try {
    destino = validarDestinoDoProxy(`https://${entrada.url ?? ''}`, contexto.ambiente);
  } catch {
    recusarTunel(cliente, contexto);
    return;
  }
  abrirConexaoRemota(destino, cliente, inicial);
}

function recusarTunel(cliente: Duplex, contexto: ContextoProxy): void {
  contexto.registrarRecusa();
  cliente.end('HTTP/1.1 403 Forbidden\r\n\r\n');
}

function abrirConexaoRemota(destino: URL, cliente: Duplex, inicial: Buffer): void {
  const remoto = net.connect(Number(destino.port || 443), destino.hostname.replace(/^\[|\]$/g, ''));
  remoto.on('error', () => cliente.destroy());
  cliente.on('error', () => remoto.destroy());
  remoto.on('close', () => {
    if (!remoto.readableEnded) cliente.destroy();
  });
  cliente.on('close', () => {
    if (!cliente.readableEnded) remoto.destroy();
  });
  remoto.on('connect', () => estabelecerTunel(cliente, remoto, inicial));
}

function estabelecerTunel(cliente: Duplex, remoto: net.Socket, inicial: Buffer): void {
  cliente.write('HTTP/1.1 200 Connection Established\r\n\r\n');
  if (inicial.length) remoto.write(inicial);
  cliente.pipe(remoto).pipe(cliente);
}

function fecharProxy(proxy: http.Server, sockets: Set<net.Socket>): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    for (const socket of sockets) socket.destroy();
    proxy.close((erro) => (erro ? reject(erro) : resolve()));
  });
}

function acompanharSocket(socket: net.Socket, sockets: Set<net.Socket>): void {
  sockets.add(socket);
  socket.on('close', () => sockets.delete(socket));
}

async function prepararProxy(
  proxy: http.Server,
  sockets: Set<net.Socket>,
  contexto: ContextoProxy,
): Promise<void> {
  proxy.on('connection', (socket) => acompanharSocket(socket, sockets));
  proxy.on('connect', (entrada, cliente, inicial) =>
    conectarTunel(entrada, cliente, inicial, contexto),
  );
  await new Promise<void>((resolve, reject) => {
    proxy.once('error', reject);
    proxy.listen(0, HOST_PROXY_LOCAL, resolve);
  });
}

export async function iniciarProxySeguro(
  ambiente: AmbienteRegressao,
  registrarRecusa: () => void = () => undefined,
): Promise<ProxySeguro> {
  const sockets = new Set<net.Socket>();
  const contexto = { ambiente, registrarRecusa };
  const proxy = http.createServer((entrada, saida) => encaminharHttp(entrada, saida, contexto));
  await prepararProxy(proxy, sockets, contexto);
  const endereco = proxy.address();
  if (!endereco || typeof endereco === 'string') throw new Error('Falha ao iniciar proxy.');
  return {
    servidor: `http://${HOST_PROXY_LOCAL}:${endereco.port}`,
    fechar: () => fecharProxy(proxy, sockets),
  };
}
