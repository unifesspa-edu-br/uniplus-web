import { expect } from '@playwright/test';
import { validarDestinoDoProxy } from '../config/proxy-seguro';
import * as http from 'node:http';
import { test } from '../config/requisicoes-seguras';

function obterPorta(servidor: http.Server): number {
  const endereco = servidor.address();
  if (!endereco || typeof endereco === 'string') throw new Error('Porta indisponível.');
  return endereco.port;
}

test('valida cada destino HTTP e CONNECT, inclusive IP literal e produção', () => {
  expect(() =>
    validarDestinoDoProxy('https://uniplus-hml.unifesspa.edu.br/x', 'hml'),
  ).not.toThrow();
  for (const url of [
    'https://uniplus.unifesspa.edu.br/',
    'https://203.0.113.1/',
    'http://uniplus-hml.unifesspa.edu.br/',
  ]) {
    expect(() => validarDestinoDoProxy(url, 'hml')).toThrow();
  }
});

test('bloqueia redirecionamento para IP não permitido antes de chegar ao destino', async ({
  browser,
}) => {
  let recebidas = 0;
  let origens = 0;
  const proibido = http.createServer((_req, res) => {
    recebidas++;
    res.end('indevido');
  });
  await new Promise<void>((resolve, reject) => {
    proibido.once('error', reject);
    proibido.listen(0, '127.0.0.2', resolve);
  });
  const portaProibida = obterPorta(proibido);
  const origem = http.createServer((req, res) => {
    origens++;
    res
      .writeHead(302, {
        Location: req.url === '/' ? '/salto' : `http://127.0.0.2:${portaProibida}/`,
      })
      .end();
  });
  await new Promise<void>((resolve, reject) => {
    origem.once('error', reject);
    origem.listen(0, '127.0.0.1', resolve);
  });
  const porta = obterPorta(origem);
  const page = await browser.newPage();
  try {
    await page.goto(`http://127.0.0.1:${porta}/`).catch(() => null);
    expect(origens).toBe(2);
    expect(recebidas).toBe(0);
  } finally {
    await page.close();
    await Promise.all(
      [origem, proibido].map(
        (servidor) =>
          new Promise<void>((resolve, reject) =>
            servidor.close((erro) => (erro ? reject(erro) : resolve())),
          ),
      ),
    );
  }
});
