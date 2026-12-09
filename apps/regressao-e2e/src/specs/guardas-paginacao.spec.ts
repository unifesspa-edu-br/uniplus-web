import { expect, test } from '@playwright/test';
import { tiposDoCatalogo } from '../cliente/modelo-publicacao-dados';

const base = 'https://uniplus-hml.unifesspa.edu.br';
const config = { apiBaseUrl: base, ambiente: 'hml' } as const;
const primeiro = { id: '1', codigo: 'UM', nome: 'Um' };
const segundo = { id: '2', codigo: 'DOIS', nome: 'Dois' };

function resposta(itens: unknown[], link = '', status = 200) {
  return {
    ok: () => status === 200,
    status: () => status,
    json: async () => itens,
    headers: () => ({ link }),
  };
}

test('lê todas as páginas do catálogo pelo cabeçalho Link', async () => {
  const urls: string[] = [];
  const paginas = [
    resposta([primeiro], '</api/configuracao/tipos-documento?pagina=2>; rel="next"'),
    resposta([segundo]),
  ];
  const request = {
    get: async (url: string) => {
      urls.push(url);
      return paginas.shift();
    },
  };
  const tipos = await tiposDoCatalogo(request as never, config as never, 'token');
  expect(tipos).toEqual([primeiro, segundo]);
  expect(urls).toHaveLength(2);
});

test('recusa erro ao consultar página do catálogo', async () => {
  const request = { get: async () => resposta([], '', 503) };
  await expect(tiposDoCatalogo(request as never, config as never, 'token')).rejects.toThrow(
    'Falha ao consultar tipos: HTTP 503.',
  );
});
