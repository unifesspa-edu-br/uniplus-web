import * as http from 'node:http';
import * as net from 'node:net';
import type { Duplex } from 'node:stream';
import { HOST_PROXY_LOCAL, origensPermitidas, validarDestinoDaTela } from './ambiente';
import type { AmbienteRegressao } from './tipos';
import { escutarServidor, fecharServidor, portaDoServidor } from './servidor-local';

interface ContextoProxy {
  ambiente: AmbienteRegressao;
  registrarRecusa: () => void;
  origens: ReadonlySet<string>;
}

interface ProxySeguro {
  servidor: string;
  fechar: () => Promise<void>;
}

function validarDestinoProxy(url: string, contexto: ContextoProxy): URL {
  return validarDestinoDaTela(url, contexto.ambiente, contexto.origens);
}

function encaminharHttp(
  entrada: http.IncomingMessage,
  saida: http.ServerResponse,
  contexto: ContextoProxy,
): void {
  let destino: URL;
  try {
    destino = validarDestinoProxy(entrada.url ?? '', contexto);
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

function eCabecalhoAteIntermediario(nome: string, conexao: string[]): boolean {
  return (
    conexao.includes(nome) ||
    nome.startsWith('proxy-') ||
    ['connection', 'keep-alive', 'te', 'trailer', 'transfer-encoding', 'upgrade'].includes(nome)
  );
}

function cabecalhosPermitidos(
  entrada: http.IncomingMessage,
  destino: URL,
): http.OutgoingHttpHeaders {
  const cabecalhos: http.OutgoingHttpHeaders = { ...entrada.headers };
  const conexao =
    entrada.headers.connection?.split(',').map((item) => item.trim().toLowerCase()) ?? [];
  for (const nome of Object.keys(cabecalhos)) {
    if (eCabecalhoAteIntermediario(nome, conexao)) delete cabecalhos[nome];
  }
  cabecalhos.host = destino.host;
  return cabecalhos;
}

function hostnameParaConexao(destino: URL): string {
  return destino.hostname.replace(/^\[|\]$/g, '');
}

function opcoesHttp(entrada: http.IncomingMessage, destino: URL): http.RequestOptions {
  return {
    hostname: hostnameParaConexao(destino),
    port: destino.port,
    path: destino.pathname + destino.search,
    method: entrada.method,
    headers: cabecalhosPermitidos(entrada, destino),
  };
}

function enviarRequisicaoHttp(
  entrada: http.IncomingMessage,
  saida: http.ServerResponse,
  destino: URL,
): void {
  const requisicao = http.request(opcoesHttp(entrada, destino), (resposta) =>
    encaminharRespostaHttp(resposta, saida),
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
    destino = destinoDoTunel(entrada.url ?? '', contexto);
  } catch {
    recusarTunel(cliente, contexto);
    return;
  }
  abrirConexaoRemota(destino, cliente, inicial);
}

function destinoDoTunel(endereco: string, contexto: ContextoProxy): URL {
  for (const protocolo of ['https', 'http']) {
    try {
      return validarDestinoProxy(`${protocolo}://${endereco}`, contexto);
    } catch {
      continue;
    }
  }
  throw new Error('Destino do túnel não autorizado.');
}

function recusarTunel(cliente: Duplex, contexto: ContextoProxy): void {
  contexto.registrarRecusa();
  cliente.end('HTTP/1.1 403 Forbidden\r\n\r\n');
}

function abrirConexaoRemota(destino: URL, cliente: Duplex, inicial: Buffer): void {
  const remoto = net.connect(
    Number(destino.port || (destino.protocol === 'https:' ? 443 : 80)),
    hostnameParaConexao(destino),
  );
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
  await escutarServidor(proxy);
}

function descreverProxy(proxy: http.Server, sockets: Set<net.Socket>): ProxySeguro {
  const porta = portaDoServidor(proxy, 'Falha ao iniciar proxy.');
  return {
    servidor: `http://${HOST_PROXY_LOCAL}:${porta}`,
    fechar: async () => {
      for (const socket of sockets) socket.destroy();
      await fecharServidor(proxy);
    },
  };
}

export async function iniciarProxySeguro(
  ambiente: AmbienteRegressao,
  registrarRecusa: () => void = () => undefined,
  origens: ReadonlySet<string> = origensPermitidas(ambiente),
): Promise<ProxySeguro> {
  const sockets = new Set<net.Socket>();
  const contexto = { ambiente, registrarRecusa, origens };
  const proxy = http.createServer((entrada, saida) => encaminharHttp(entrada, saida, contexto));
  await prepararProxy(proxy, sockets, contexto);
  return descreverProxy(proxy, sockets);
}
