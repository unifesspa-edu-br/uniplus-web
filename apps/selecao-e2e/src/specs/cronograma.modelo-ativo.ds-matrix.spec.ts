import { expect, test } from '@playwright/test';
import { mockPermissoesEfetivas, runAxeWcagAA } from '@uniplus/shared-e2e';
import { identificadoresDe } from '../support/medicoes-do-passo';
import {
  abrirCronogramaEmRascunho,
  acrescentarFase,
  exigirDocumento,
} from '../support/passos-do-cronograma';
import { PERMISSOES_DO_LEANDRO } from '../support/permissoes';
import { responder } from '../support/responder';
import { CORS_DE_LEITURA } from '../support/processo-mockado';

const MODELO = {
  nome: 'Modelo de requerimento',
  descricao: null,
  tipoDeDocumento: 'Requerimento',
  codigoDoTipoDeDocumento: 'REQUERIMENTO_NOME_SOCIAL',
  arquivos: [{ formato: 'PDF', tamanhoEmBytes: 1024, endereco: '/modelo.pdf' }],
};

const SITUACOES = [
  { nome: 'ativo', modelos: [MODELO], texto: MODELO.nome, linhasDeFormatos: 1 },
  { nome: 'ausente', modelos: [], texto: /Não há modelo ativo/, linhasDeFormatos: 0 },
];

for (const { nome, modelos, texto, linhasDeFormatos } of SITUACOES) {
  test(`mostra a situação do modelo ${nome} @ds`, async ({ page }, testInfo) => {
    await mockPermissoesEfetivas(page, PERMISSOES_DO_LEANDRO);
    await abrirCronogramaEmRascunho(page, testInfo);
    await responder(page, /\/api\/configuracao\/modelos-documento$/, modelos, CORS_DE_LEITURA);
    await acrescentarFase(page);
    await page.getByRole('button', { name: '1. Inscrição' }).click();
    await exigirDocumento(page);
    const modelo = page.getByRole('region', { name: 'Modelo do documento' });
    await expect(modelo.getByText(texto)).toBeVisible();
    await expect(modelo.getByText(/formatos: PDF/).filter({ visible: true })).toHaveCount(
      linhasDeFormatos,
    );
    expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
  });
}
