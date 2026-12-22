import { expect, test, type Page, type Route, type TestInfo } from '@playwright/test';
import { mockPermissoesEfetivas } from '@uniplus/shared-e2e';
import {
  DETALHE_DESEMPATE_POR_AREA,
  PROCESSO_EDICOES_ENEM_ID,
} from '../fixtures/processo-classificado';
import { CORS, problema, recusar } from '../support/api-da-unidade-da-fase';
import { conferirCaixaDaRecusa } from '../support/caixa-da-recusa-do-passo';
import { abrirProcessoDoCenario } from '../support/consulta-da-classificacao';
import { isolarDaApi } from '../support/isolar-da-api';
import { irAoPasso } from '../support/navega-passo';
import { PERMISSOES_DO_LEANDRO } from '../support/permissoes';

const causas = [
  { field: 'opcoes[1].codigo', code: 'ano', message: 'Confira o ano.' },
  { field: 'quantidadeMaximaDeEscolhas', code: 'maximo', message: 'Confira o máximo.' },
  { code: 'geral', message: 'Confira o processo.' },
];
const detalhe = {
  ...DETALHE_DESEMPATE_POR_AREA,
  id: PROCESSO_EDICOES_ENEM_ID,
  situacao: { codigo: 'RASCUNHO', rotulo: 'Rascunho' },
  opcoesDosDados: [
    {
      dadoCodigo: 'EDICOES_DO_ENEM',
      quantidadeMinimaDeEscolhas: 1,
      quantidadeMaximaDeEscolhas: null,
      opcoes: [
        { codigo: '2025', rotulo: 'ENEM 2025' },
        { codigo: '2026', rotulo: 'ENEM 2026' },
      ],
    },
  ],
};

async function responderRecusa(route: Route): Promise<void> {
  if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
  if (route.request().method() !== 'PUT') return route.fallback();
  await recusar(route, problema(422, 'uniplus.validacao', 'Validação', causas));
}

async function abrirNaFormula(page: Page, testInfo: TestInfo): Promise<void> {
  await isolarDaApi(page);
  await mockPermissoesEfetivas(page, PERMISSOES_DO_LEANDRO);
  await abrirProcessoDoCenario(page, testInfo, PROCESSO_EDICOES_ENEM_ID, detalhe);
  const rota = new RegExp(
    `/api/selecao/processos-seletivos/${PROCESSO_EDICOES_ENEM_ID}/dados/EDICOES_DO_ENEM/opcoes$`,
  );
  await page.route(rota, responderRecusa);
  await irAoPasso(page, 'Fórmula e precisão', testInfo);
}

async function gravarEdicoes(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Gravar edições do ENEM' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Gravar edições' }).click();
}

test('lista a recusa das edições do ENEM na caixa do passo, com o foco nela @ds', async ({
  page,
}, testInfo) => {
  await abrirNaFormula(page, testInfo);
  await gravarEdicoes(page);

  const caixa = page.locator('.step-error');
  await expect(caixa.getByRole('listitem')).toHaveText([
    'ENEM 2026: Confira o ano. (código ano)',
    'Quantidade máxima de edições: Confira o máximo. (código maximo)',
    'Confira o processo. (código geral)',
  ]);
  await conferirCaixaDaRecusa(caixa);
  const bloco = page.getByRole('group', { name: 'Edições do ENEM aceitas' });
  await expect(bloco.getByRole('listitem').nth(1)).toContainText('Confira o ano.');
  await expect(bloco.locator('#maximo-edicoes-recusa')).toContainText('Confira o máximo.');
});
