import { escutarServidor } from '../config/servidor-local';
import { fecharServidor } from '../config/servidor-local';
import { iniciarProxyParaPorta, portaDoProxy } from './proxy-local';
import { expect, test } from '@playwright/test';
import * as http from 'node:http';
import * as net from 'node:net';
import { once } from 'node:events';
import { argumentoResolucaoHosts, HOST_PROXY_LOCAL, validarDestino } from '../config/ambiente';

test('o proxy permite apenas a porta autorizada para GET e CONNECT', async () => {
  let recebidas = 0;
  const permitido = http.createServer((_req, res) => res.end('permitido'));
  const proibido = http.createServer((_req, res) => {
    recebidas++;
    res.end('proibido');
  });
  proibido.on('connection', () => recebidas++);
  const portaPermitida = await escutarServidor(permitido);
  const portaProibida = await escutarServidor(proibido);
  const proxy = await iniciarProxyParaPorta(portaPermitida);
  const portaProxy = portaDoProxy(proxy);
  try {
    const respostas: string[] = [];
    for (const [metodo, porta] of [
      ['GET', portaPermitida],
      ['GET', portaProibida],
      ['CONNECT', portaProibida],
    ] as const) {
      const requisicao = montarRequisicao(metodo, porta);
      respostas.push(await enviarAoProxy(portaProxy, requisicao, 'HTTP/1.1'));
    }
    expect(respostas[0]).toContain('200');
    expect(respostas[1]).toContain('403');
    expect(respostas[2]).toContain('403');
    expect(recebidas).toBe(0);
  } finally {
    await proxy.fechar();
    await Promise.all([permitido, proibido].map(fecharServidor));
  }
});

test('a resolução de HML permite o endereço do proxy sem permitir destinos locais', () => {
  const regras = argumentoResolucaoHosts('hml').split(', ');
  expect(regras).toContain(`EXCLUDE ${HOST_PROXY_LOCAL}`);
  expect(regras).toContain('--host-resolver-rules=MAP * ~NOTFOUND');
  expect(() => validarDestino('Destino', `https://${HOST_PROXY_LOCAL}/`, 'hml')).toThrow();
});

function montarRequisicao(metodo: 'GET' | 'CONNECT', porta: number): string {
  const destino = `${HOST_PROXY_LOCAL}:${porta}`;
  return `${metodo} ${metodo === 'GET' ? `http://${destino}/` : destino} HTTP/1.1\r\nHost: ${destino}\r\n\r\n`;
}

function conectar(porta: number): net.Socket {
  const socket = net.connect(porta, HOST_PROXY_LOCAL);
  socket.on('error', () => undefined);
  return socket;
}

function aguardarDados(socket: net.Socket, esperado: string): Promise<string> {
  return new Promise((resolve, reject) => {
    let dados = '';
    const limpar = () => {
      clearTimeout(prazo);
      socket.off('data', aoReceber);
      socket.off('close', aoFechar);
      socket.off('error', aoFalhar);
    };
    const aoReceber = (trecho: Buffer) => {
      dados += trecho.toString();
      if (dados.includes(esperado)) {
        limpar();
        resolve(dados);
      }
    };
    const aoFechar = () => {
      limpar();
      reject(new Error(`Conexão encerrada antes de receber: ${esperado}`));
    };
    const aoFalhar = (erro: Error) => {
      limpar();
      reject(erro);
    };
    const prazo = setTimeout(() => {
      limpar();
      reject(new Error(`Tempo esgotado ao aguardar: ${esperado}`));
    }, 5000);
    socket.on('data', aoReceber);
    socket.once('close', aoFechar);
    socket.once('error', aoFalhar);
  });
}

async function enviarAoProxy(porta: number, requisicao: string, esperado: string): Promise<string> {
  const cliente = conectar(porta);
  cliente.write(requisicao);
  const resposta = await aguardarDados(cliente, esperado);
  cliente.destroy();
  return resposta;
}

function exigirSocket(socket: net.Socket | undefined): net.Socket {
  if (!socket) throw new Error('Conexão remota indisponível.');
  return socket;
}

async function interromperConexao(
  lado: 'remoto' | 'cliente',
  cliente: net.Socket,
  remoto: net.Socket,
) {
  if (lado === 'remoto') {
    const fechado = once(cliente, 'close');
    remoto.destroy();
    await fechado;
  } else {
    const fechado = new Promise<void>((resolve) => remoto.once('close', resolve));
    cliente.destroy();
    await fechado;
  }
}

test('interrupções HTTP nas duas pontas encerram a conexão sem derrubar o proxy', async () => {
  let remoto: net.Socket | undefined;
  let recebidas = 0;
  const origem = http.createServer((req, res) => {
    remoto = req.socket;
    remoto.on('error', () => undefined);
    recebidas++;
    if (req.url === '/resposta') {
      res.writeHead(200, { 'Content-Length': '100' });
      res.write('parcial');
    }
  });
  const portaOrigem = await escutarServidor(origem);
  const proxy = await iniciarProxyParaPorta(portaOrigem);
  const portaProxy = portaDoProxy(proxy);
  try {
    const cliente = conectar(portaProxy);
    cliente.write(
      `GET http://${HOST_PROXY_LOCAL}:${portaOrigem}/resposta HTTP/1.1\r\nHost: ${HOST_PROXY_LOCAL}\r\n\r\n`,
    );
    const dados = await aguardarDados(cliente, 'parcial');
    expect(dados).toContain('parcial');
    await interromperConexao('remoto', cliente, exigirSocket(remoto));

    const cliente2 = conectar(portaProxy);
    cliente2.write(
      `POST http://${HOST_PROXY_LOCAL}:${portaOrigem}/envio HTTP/1.1\r\nHost: ${HOST_PROXY_LOCAL}\r\nContent-Length: 100\r\n\r\nparcial`,
    );
    await expect.poll(() => recebidas).toBe(2);
    await interromperConexao('cliente', cliente2, exigirSocket(remoto));
  } finally {
    await proxy.fechar();
    await fecharServidor(origem);
  }
});

test('interrupções CONNECT nas duas pontas encerram o túnel sem derrubar o proxy', async () => {
  let remoto: net.Socket | undefined;
  const origem = net.createServer((socket) => {
    remoto = socket;
    socket.on('error', () => undefined);
  });
  const portaOrigem = await escutarServidor(origem);
  const proxy = await iniciarProxyParaPorta(portaOrigem);
  const portaProxy = portaDoProxy(proxy);
  try {
    for (const lado of ['remoto', 'cliente'] as const) {
      remoto = undefined;
      const cliente = conectar(portaProxy);
      cliente.write(montarRequisicao('CONNECT', portaOrigem));
      const dados = await aguardarDados(cliente, '200 Connection Established');
      expect(dados).toContain('200 Connection Established');
      await expect.poll(() => remoto !== undefined).toBe(true);
      await interromperConexao(lado, cliente, exigirSocket(remoto));
    }
  } finally {
    await proxy.fechar();
    await fecharServidor(origem);
  }
});

test('retira cabeçalhos que valem só até o intermediário e preserva autorização', async () => {
  let recebidos: http.IncomingHttpHeaders = {};
  const origem = http.createServer((req, res) => {
    recebidos = req.headers;
    res.end('ok');
  });
  const porta = await escutarServidor(origem);
  const proxy = await iniciarProxyParaPorta(porta);
  try {
    await enviarAoProxy(
      portaDoProxy(proxy),
      `GET http://${HOST_PROXY_LOCAL}:${porta}/ HTTP/1.1\r\nHost: exemplo\r\nAuthorization: teste\r\nProxy-Authorization: segredo\r\nConnection: x-salto\r\nX-Salto: remover\r\n\r\n`,
      '200 OK',
    );
    expect(recebidos.authorization).toBe('teste');
    expect(recebidos['proxy-authorization']).toBeUndefined();
    expect(recebidos['x-salto']).toBeUndefined();
    expect(recebidos.host).toBe(`127.0.0.1:${porta}`);
  } finally {
    await proxy.fechar();
    await fecharServidor(origem);
  }
});

test('encaminha HTTP para uma origem IPv6 local autorizada', async () => {
  const origem = http.createServer((_req, res) => res.end('ok'));
  const porta = await escutarServidor(origem, '::1');
  const proxy = await iniciarProxyParaPorta(porta, '[::1]');
  try {
    const resposta = await enviarAoProxy(
      portaDoProxy(proxy),
      `GET http://[::1]:${porta}/ HTTP/1.1\r\nHost: [::1]:${porta}\r\n\r\n`,
      '200 OK',
    );
    expect(resposta).toContain('200 OK');
  } finally {
    await proxy.fechar();
    await fecharServidor(origem);
  }
});
