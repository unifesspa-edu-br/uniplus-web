import { expect, test } from '@playwright/test';
import * as http from 'node:http';
import * as net from 'node:net';
import { once } from 'node:events';
import { iniciarProxySeguro, validarDestinoDoProxy } from '../config/proxy-seguro';
import { argumentoResolucaoHosts, HOST_PROXY_LOCAL } from '../config/ambiente';

test('a resolução de HML permite o endereço do proxy sem permitir destinos locais', () => {
  const regras = argumentoResolucaoHosts('hml').split(', ');
  expect(regras).toContain(`EXCLUDE ${HOST_PROXY_LOCAL}`);
  expect(regras).toContain('--host-resolver-rules=MAP * ~NOTFOUND');
  expect(() => validarDestinoDoProxy(`https://${HOST_PROXY_LOCAL}/`, 'hml')).toThrow();
});

async function escutar(servidor: net.Server | http.Server): Promise<number> {
  servidor.listen(0, '127.0.0.1');
  await once(servidor, 'listening');
  const endereco = servidor.address();
  if (!endereco || typeof endereco === 'string') throw new Error('Porta indisponível.');
  return endereco.port;
}

function portaDoProxy(proxy: { servidor: string }): number {
  return Number(new URL(proxy.servidor).port);
}

function conectar(porta: number): net.Socket {
  const socket = net.connect(porta, '127.0.0.1');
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

function exigirSocket(socket: net.Socket | undefined): net.Socket {
  if (!socket) throw new Error('Conexão remota indisponível.');
  return socket;
}

async function interromperTunel(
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
  const portaOrigem = await escutar(origem);
  const proxy = await iniciarProxySeguro('local');
  const portaProxy = portaDoProxy(proxy);
  try {
    const cliente = conectar(portaProxy);
    cliente.write(
      `GET http://127.0.0.1:${portaOrigem}/resposta HTTP/1.1\r\nHost: 127.0.0.1\r\n\r\n`,
    );
    const dados = await aguardarDados(cliente, 'parcial');
    expect(dados).toContain('parcial');
    const fechado = once(cliente, 'close');
    remoto?.destroy();
    await fechado;

    const cliente2 = conectar(portaProxy);
    cliente2.write(
      `POST http://127.0.0.1:${portaOrigem}/envio HTTP/1.1\r\nHost: 127.0.0.1\r\nContent-Length: 100\r\n\r\nparcial`,
    );
    await expect.poll(() => recebidas).toBe(2);
    const conexaoRemota = exigirSocket(remoto);
    const fechadoRemoto = new Promise<void>((resolve) => conexaoRemota.once('close', resolve));
    cliente2.destroy();
    await fechadoRemoto;
  } finally {
    await proxy.fechar();
    await new Promise<void>((resolve) => origem.close(() => resolve()));
  }
});

test('interrupções CONNECT nas duas pontas encerram o túnel sem derrubar o proxy', async () => {
  let remoto: net.Socket | undefined;
  const origem = net.createServer((socket) => {
    remoto = socket;
    socket.on('error', () => undefined);
  });
  const portaOrigem = await escutar(origem);
  const proxy = await iniciarProxySeguro('local');
  const portaProxy = portaDoProxy(proxy);
  try {
    for (const lado of ['remoto', 'cliente'] as const) {
      remoto = undefined;
      const cliente = conectar(portaProxy);
      cliente.write(`CONNECT 127.0.0.1:${portaOrigem} HTTP/1.1\r\nHost: 127.0.0.1\r\n\r\n`);
      const dados = await aguardarDados(cliente, '200 Connection Established');
      expect(dados).toContain('200 Connection Established');
      await expect.poll(() => remoto !== undefined).toBe(true);
      await interromperTunel(lado, cliente, exigirSocket(remoto));
    }
  } finally {
    await proxy.fechar();
    await new Promise<void>((resolve) => origem.close(() => resolve()));
  }
});
