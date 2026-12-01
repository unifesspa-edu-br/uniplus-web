import { expect, type Locator, type Page } from '@playwright/test';
import { mockApi } from './api-simulada-das-escritas-dos-dados';

/** Uma só recusa 422 que traz o aviso das citações e o aviso do campo sem controle na tela. */
export const RECUSA_COM_CITACAO_E_CAMPO_SEM_CONTROLE = {
  type: 'about:blank',
  title: 'Requisição inválida',
  status: 422,
  code: 'uniplus.validation_failed',
  traceId: 'e2e',
  errors: [
    {
      field: 'citacoes.regrasPadrao.REGRA_DE_EXEMPLO',
      code: 'uniplus.configuracao.dado_candidato.alteracao_quebra_regra_padrao_de_outro_dado',
      message: 'A regra padrão de outro dado usa este dado.',
    },
    {
      field: 'fonteValores',
      code: 'uniplus.configuracao.dado_candidato.fonte_valores_fora_de_categorico',
      message: 'Só dado categórico declara a fonte dos seus valores.',
    },
  ],
};

/** Abre o painel do dado de exemplo e expande o bloco "Definição", que começa recolhido. */
export async function abrirADefinicaoDoDado(page: Page): Promise<Locator> {
  await page.goto('/dados-candidato');
  await page.getByRole('button', { name: 'Editar o dado TRABALHA' }).click();
  const painel = page.getByRole('dialog', { name: 'Dado do candidato' });
  await expect(painel).toBeVisible();
  await painel.getByRole('button', { name: 'Definição', exact: true }).click();
  await expect(painel.getByRole('button', { name: 'Salvar definição' })).toBeVisible();
  return painel;
}

/** Salva a definição com a API recusando como na constante acima e espera os dois avisos. */
export async function salvarADefinicaoRecusada(page: Page): Promise<Locator> {
  const { liberar } = await mockApi(page, {
    status: 422,
    corpo: RECUSA_COM_CITACAO_E_CAMPO_SEM_CONTROLE,
  });
  const painel = await abrirADefinicaoDoDado(page);
  await painel.getByRole('button', { name: 'Salvar definição' }).click();
  liberar();
  await expect(page.locator('#cfg-dado-def-citacoes')).toBeVisible();
  await expect(page.locator('#cfg-dado-def-recusa')).toBeVisible();
  return painel;
}
