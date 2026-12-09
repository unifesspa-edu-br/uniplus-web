import { escutarServidor } from './escutar-servidor';
import { expect } from '@playwright/test';
import { validarDestinoDoProxy } from '../config/proxy-seguro';
import * as http from 'node:http';
import { test } from '../config/requisicoes-seguras';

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
  const portaProibida = await escutarServidor(proibido, '127.0.0.2');
  const origem = http.createServer((req, res) => {
    origens++;
    res
      .writeHead(302, {
        Location: req.url === '/' ? '/salto' : `http://127.0.0.2:${portaProibida}/`,
      })
      .end();
  });
  const porta = await escutarServidor(origem);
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
