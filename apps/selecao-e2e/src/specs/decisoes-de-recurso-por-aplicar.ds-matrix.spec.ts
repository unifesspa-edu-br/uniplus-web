import { expect, test, type Locator, type Page, type Route } from '@playwright/test';
import type { JsonDaApi } from '@uniplus/shared-e2e';
import type {
  DecisaoDeRecursoPorAplicar,
  ReenvioDaDecisaoSobreNota,
} from '@uniplus/shared-data/selecao';
import {
  ITEM_DA_CLASSIFICACAO,
  PROCESSO_DA_CLASSIFICACAO,
  mockarApiDaClassificacao,
  novoServidorDaClassificacao,
} from '../support/api-da-classificacao';
import { CORS } from '../support/api-da-unidade-da-fase';
import { tabularAte } from '../support/cenario-das-regras-de-comprovacao';
import { conferirAcessibilidadeDaTela } from '../support/passo-das-bancas';

const APLICADA = '01a0d640-0000-7000-8000-00000000c011';
const IMPEDIDA = '01a0d640-0000-7000-8000-00000000c012';
const CAUSA: JsonDaApi<NonNullable<DecisaoDeRecursoPorAplicar['causa']>> = {
  codigo: 'CONFLITO_DO_INEP',
  rotulo: 'Há conflito no retorno do INEP. Resolva o conflito e reenvie.',
};
const DECISOES: JsonDaApi<DecisaoDeRecursoPorAplicar>[] = [
  {
    decisaoId: APLICADA,
    julgamentoId: '01a0d640-0000-7000-8000-00000000c013',
    decididaEm: '2027-01-02T11:00:00Z',
    situacao: { codigo: 'AGUARDA_APLICACAO_AUTOMATICA', rotulo: 'Aguarda a aplicação automática' },
    causa: null,
  },
  {
    decisaoId: IMPEDIDA,
    julgamentoId: '01a0d640-0000-7000-8000-00000000c014',
    decididaEm: '2027-01-01T13:00:00Z',
    situacao: { codigo: 'PRECISA_DE_ACAO', rotulo: 'Precisa de ação' },
    causa: CAUSA,
  },
];

/** O botão só aceita o comando depois que o reenvio anterior termina. */
async function reenviarPeloTeclado(page: Page, botao: Locator): Promise<void> {
  await expect(botao).not.toHaveAttribute('aria-disabled', 'true');
  await tabularAte(page, botao);
  await page.keyboard.press('Enter');
}

test('decisões são reenviadas pelo teclado e a impedida mantém a causa @ds', async ({ page }) => {
  const registrado: string[] = [];
  page.on('console', (mensagem) => registrado.push(mensagem.text()));
  await page.setViewportSize({ width: 320, height: 720 });
  await mockarApiDaClassificacao(page, novoServidorDaClassificacao());
  let decisoes = [...DECISOES];
  let aguardarReleitura = false;
  let liberarReleitura!: () => void;
  const releitura = new Promise<void>((resolve) => {
    liberarReleitura = resolve;
  });
  const pedidos: { id: string; chave: string; accept: string }[] = [];
  const rota = new RegExp(
    `/calculos-da-classificacao/decisoes-de-recurso-por-aplicar(?:/[^?]*)?(?:\\?.*)?$`,
  );
  await page.route(rota, async (route: Route) => {
    const pedido = route.request();
    if (pedido.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    if (pedido.method() === 'GET') {
      if (aguardarReleitura) await releitura;
      return route.fulfill({ headers: CORS, json: decisoes });
    }
    const id = new URL(pedido.url()).pathname.split('/').at(-2) ?? '';
    pedidos.push({
      id,
      chave: pedido.headers()['idempotency-key'] ?? '',
      accept: pedido.headers()['accept'] ?? '',
    });
    const resultado: JsonDaApi<ReenvioDaDecisaoSobreNota> =
      id === APLICADA
        ? { resultado: { codigo: 'APLICADA', rotulo: 'Decisão aplicada' }, causa: null }
        : {
            resultado: { codigo: 'IMPEDIDA', rotulo: 'Decisão não aplicada: há impedimento' },
            causa: CAUSA,
          };
    if (id === APLICADA) decisoes = decisoes.filter((decisao) => decisao.decisaoId !== id);
    return route.fulfill({ headers: CORS, json: resultado });
  });

  await page.goto(
    `/processo-seletivo/${PROCESSO_DA_CLASSIFICACAO}/classificacao/${ITEM_DA_CLASSIFICACAO}`,
  );
  const tabela = page.getByRole('table', { name: 'Decisões de recurso por aplicar' });
  const primeira = tabela.locator(`tr[data-decisao="${APLICADA}"]`);
  const impedida = tabela.locator(`tr[data-decisao="${IMPEDIDA}"]`);
  await expect(primeira).toContainText('Aguarda a aplicação automática');
  await expect(impedida).toContainText(CAUSA.rotulo);
  await conferirAcessibilidadeDaTela(page);
  const endereco = page.url();

  await reenviarPeloTeclado(
    page,
    primeira.getByRole('button', { name: /Reenviar decisão de 02\/01\/2027.*código 0000c011/ }),
  );
  await expect(page.getByRole('status').filter({ hasText: 'Decisão aplicada' })).toBeVisible();
  await expect(primeira).toHaveCount(0);
  await expect(impedida).toContainText(CAUSA.rotulo);

  const reenviarImpedida = impedida.getByRole('button', {
    name: /Reenviar decisão de 01\/01\/2027.*código 0000c012/,
  });
  const grupoDaTabela = page.locator('sel-lista-de-decisoes .table-responsive');
  await reenviarPeloTeclado(page, reenviarImpedida);
  await expect(
    page.getByRole('status').filter({ hasText: 'Decisão não aplicada: há impedimento' }),
  ).toContainText(CAUSA.rotulo);
  await expect(grupoDaTabela).not.toHaveAttribute('inert', '');
  await expect(impedida).toContainText(CAUSA.rotulo);
  await expect(reenviarImpedida).toBeFocused();
  await expect(reenviarImpedida).not.toHaveAttribute('aria-disabled', 'true');
  aguardarReleitura = true;
  await page.keyboard.press('Enter');
  await expect(grupoDaTabela).toHaveAttribute('inert', '');
  const titulo = page.locator('#decisoes-por-aplicar');
  await titulo.focus();
  liberarReleitura();
  await expect(grupoDaTabela).not.toHaveAttribute('inert', '');
  await expect(impedida).toBeVisible();
  await expect(titulo).toBeFocused();
  expect(pedidos.map((pedido) => pedido.id)).toEqual([APLICADA, IMPEDIDA, IMPEDIDA]);
  expect(pedidos.every((pedido) => pedido.chave.length > 0)).toBe(true);
  expect(pedidos[0].chave).not.toBe(pedidos[1].chave);
  expect(
    pedidos.every(
      (pedido) => pedido.accept === 'application/vnd.uniplus.reenvio-da-decisao-de-recurso.v1+json',
    ),
  ).toBe(true);
  await conferirAcessibilidadeDaTela(page);
  expect(page.url()).toBe(endereco);
  expect(registrado.filter((texto) => /recurso|0000c01/i.test(texto))).toEqual([]);
});
