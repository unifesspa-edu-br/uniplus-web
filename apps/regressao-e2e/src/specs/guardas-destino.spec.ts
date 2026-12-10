import { escutarServidor } from '../config/servidor-local';
import { fecharServidor } from '../config/servidor-local';
import { iniciarProxyParaPorta } from './proxy-local';
import { expect } from '@playwright/test';
import { HOST_PROXY_LOCAL, origensPermitidas, validarDestino } from '../config/ambiente';
import * as http from 'node:http';
import { test, usarNavegadorComProxy } from '../config/requisicoes-seguras';

test('valida cada destino HTTP e CONNECT, inclusive IP literal e produção', () => {
  expect(() =>
    validarDestino('Destino', 'https://uniplus-hml.unifesspa.edu.br/x', 'hml'),
  ).not.toThrow();
  for (const url of [
    'https://uniplus.unifesspa.edu.br/',
    'https://203.0.113.1/',
    'http://uniplus-hml.unifesspa.edu.br/',
    'https://uniplus-hml.unifesspa.edu.br:9000/',
  ]) {
    expect(() => validarDestino('Destino', url, 'hml')).toThrow();
  }
});

test('a fixture browser bloqueia porta local não autorizada', async ({ browser }) => {
  let recebidas = 0;
  const servidor = http.createServer((_req, res) => {
    recebidas++;
    res.end('indevido');
  });
  const porta = await escutarServidor(servidor);
  try {
    const page = await browser.newPage();
    await page.goto(`http://${HOST_PROXY_LOCAL}:${porta}/`).catch(() => null);
    expect(recebidas).toBe(0);
  } finally {
    await fecharServidor(servidor);
  }
});

test('restringe origens locais e substitui somente o serviço configurado', () => {
  const padroes = origensPermitidas('local', {});
  expect([...padroes]).toEqual([
    'http://localhost:5000',
    'http://localhost:4202',
    'http://localhost:8080',
    'http://localhost:9000',
  ]);
  const origens = origensPermitidas('local', {
    REGRESSAO_ARQUIVOS_URL: 'http://127.0.0.1:9010/envio',
  });
  expect(origens.has('http://localhost:9000')).toBe(false);
  expect(origens.has('http://127.0.0.1:9010')).toBe(true);
  expect(() =>
    origensPermitidas('local', { REGRESSAO_API_URL: 'http://exemplo.test:5000' }),
  ).toThrow();
  expect(() => validarDestino('Destino', 'http://localhost:5400/', 'local', padroes)).toThrow();
  expect(() =>
    validarDestino('Destino', 'http://usuario@localhost:5000/', 'local', padroes),
  ).toThrow();
  expect(
    validarDestino('Destino', 'http://localhost:5000//exemplo.test/x?q=1', 'local', padroes).href,
  ).toBe('http://localhost:5000//exemplo.test/x?q=1');
  expect(origensPermitidas('hml', { REGRESSAO_API_URL: 'http://localhost:5000' }).size).toBe(5);
});

test('bloqueia redirecionamento para IP não permitido antes de chegar ao destino', async ({
  playwright,
  launchOptions,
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
  const proxy = await iniciarProxyParaPorta(porta);
  try {
    await usarNavegadorComProxy(playwright, launchOptions, proxy.servidor, async (browser) => {
      const page = await browser.newPage();
      await page.goto(`http://${HOST_PROXY_LOCAL}:${porta}/`).catch(() => null);
      expect(origens).toBe(2);
      expect(recebidas).toBe(0);
    });
  } finally {
    await proxy.fechar();
    await Promise.all([origem, proibido].map(fecharServidor));
  }
});
