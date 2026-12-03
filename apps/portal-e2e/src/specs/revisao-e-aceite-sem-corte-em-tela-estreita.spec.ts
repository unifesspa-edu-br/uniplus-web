import { expect, test, type Page } from '@playwright/test';
import { assertReflowContract, runAxeWcagAA, SENHA_DAS_PERSONAS } from '@uniplus/shared-e2e';

import { type Persona, PROCESSO_ID } from '../support/persona-da-inscricao';
import { abrirInscricaoComo } from '../support/passos-da-inscricao';
import {
  conferirPreferenciaAplicada,
  instalarPreferencia,
  type TemaDaMatriz,
} from '../support/preferencia-de-acessibilidade';
import {
  escolher,
  preencherDadosDoCandidato,
  preencherEtapasDaInscricao,
} from '../support/preenchimento-da-inscricao';

const CANDIDATO: Persona = {
  usuario: 'breno.novaes',
  senha: SENHA_DAS_PERSONAS,
  nome: 'Breno Lucca Samuel Novaes',
  nomeSocial: null,
  cpfMascarado: '***.284.887-**',
  nascimento: '1970-02-02',
  rg: '12.868.927-4',
  mae: 'Maria Exemplo',
  pai: 'Joaquim Exemplo',
  email: 'breno.novaes-uniplus-dev@unifesspa.edu.br',
  celular: '(67) 99490-8277',
  cep: '79096730',
  numero: '743',
  uf: 'Mato Grosso do Sul',
  cidade: 'Campo Grande',
};

async function elementosAlemDaJanela(page: Page): Promise<string[]> {
  return page.getByRole('main').evaluate((principal) =>
    Array.from(principal.querySelectorAll('*'))
      .filter((elemento) => elemento.getClientRects().length > 0)
      .filter((elemento) => elemento.getBoundingClientRect().right > window.innerWidth)
      .map((elemento) => `${elemento.tagName.toLowerCase()}.${elemento.classList.value}`),
  );
}

async function abrirRevisaoEAceite(page: Page): Promise<void> {
  await abrirInscricaoComo(page, CANDIDATO.usuario);
  await preencherDadosDoCandidato(page, CANDIDATO);
  await escolher(page, 'Deseja usar nome social', 'Não');
  await preencherEtapasDaInscricao(page);
  await expect(page.getByRole('heading', { level: 3, name: 'Revisão e aceite' })).toBeVisible();
  await expect(
    page.getByRole('button', { name: /Conferir Fator de Atenuação/ }).first(),
  ).toBeVisible();
}

async function conferirRevisaoNaLargura(page: Page, largura: number): Promise<void> {
  await page.setViewportSize({ width: largura, height: 720 });
  await assertReflowContract(page);
  expect(await elementosAlemDaJanela(page)).toEqual([]);
  const resultado = await runAxeWcagAA(page, { exclude: ['vlibras-widget, [vw]'] });
  expect(resultado.violations).toEqual([]);
}

for (const tema of ['light', 'dark', 'contrast'] satisfies TemaDaMatriz[]) {
  test(`Revisão e aceite cabe em telas estreitas no tema ${tema}`, async ({ page }) => {
    test.setTimeout(180_000);
    expect(PROCESSO_ID, 'Informe E2E_PROCESSO_ID com o processo de teste.').not.toBe('');
    const preferencia = { tema, fonte: 'default' } as const;
    await instalarPreferencia(page, preferencia);
    await abrirRevisaoEAceite(page);
    await conferirPreferenciaAplicada(page, preferencia);
    for (const largura of [320, 640]) await conferirRevisaoNaLargura(page, largura);
  });
}
