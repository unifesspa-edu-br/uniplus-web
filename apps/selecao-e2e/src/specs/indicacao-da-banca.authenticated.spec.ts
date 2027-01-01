import { expect, test, type Page } from '@playwright/test';
import { mockPermissoesEfetivas } from '@uniplus/shared-e2e';
import {
  ROTA_DA_INDICACAO,
  ROTA_DA_OUTRA_ANALISE,
  servidorDaIndicacao,
  simularAIndicacao,
  type ServidorDaIndicacao,
} from '../support/api-da-indicacao';
import { isolarDaApi } from '../support/isolar-da-api';
import { conferirAcessibilidadeDaTela } from '../support/passo-das-bancas';

/** A unidade indica a banca de quem concluiu o envio; a API é simulada. */

const caixa = (page: Page, nome: string) =>
  page.locator('label.checkbox').filter({ hasText: nome });
const janela = (page: Page) => page.getByRole('dialog', { name: 'Indicar a banca' });

async function abrir(page: Page, servidor: ServidorDaIndicacao): Promise<void> {
  await simularAIndicacao(page, servidor);
  await page.goto(ROTA_DA_INDICACAO);
  await expect(page.getByText('Total na análise: 2 pessoas.')).toBeVisible();
}

async function selecionarTodas(page: Page): Promise<void> {
  await caixa(page, 'Selecionar todas desta página').click();
  await page.getByRole('button', { name: 'Indicar banca para 2 pessoas' }).click();
}

/** Como o Voltar do navegador: a rota muda e a tela continua a mesma, sem recarregar. */
async function navegarSemRecarregar(page: Page, rota: string): Promise<void> {
  await page.evaluate((destino) => {
    history.pushState(null, '', destino);
    dispatchEvent(new PopStateEvent('popstate'));
  }, rota);
}

const ROTULO_DA_ANALISE = 'Banca de análise dos documentos';

test.describe('Indicação da banca pela unidade', () => {
  test('mostra os motivos de entrevista em tela estreita', async ({ page }) => {
    const servidor = servidorDaIndicacao();
    servidor.pessoas[0] = {
      ...servidor.pessoas[0],
      motivosDaEsperaPorEntrevista: [
        {
          codigo: 'SEM_HORARIO_LIVRE',
          rotulo: 'Sem horário livre',
        },
        {
          codigo: 'SEM_DURACAO_NA_ANALISE',
          rotulo: 'Sem duração da entrevista na análise',
        },
      ],
      motivosParaRemarcarEntrevista: [
        {
          codigo: 'BANCA_INCOMPLETA',
          rotulo: 'Banca incompleta no horário da entrevista',
        },
        {
          codigo: 'ENVIO_PRORROGADO',
          rotulo: 'Envio prorrogado para depois do dia marcado',
        },
      ],
    };
    await page.setViewportSize({ width: 320, height: 720 });
    await abrir(page, servidor);
    const celula = page.locator('[data-label="Situação"]').first();
    await expect(celula).toContainText(
      'Sem entrevista marcada: Sem horário livre; Sem duração da entrevista na análise',
    );
    await expect(celula).toContainText(
      'Precisa de outro horário: Banca incompleta no horário da entrevista; Envio prorrogado para depois do dia marcado',
    );
    await conferirAcessibilidadeDaTela(page);
  });

  test('confirma a banca e a quantidade, grava e tira as pessoas da lista', async ({ page }) => {
    const servidor = servidorDaIndicacao();
    await abrir(page, servidor);

    await selecionarTodas(page);
    await expect(janela(page)).toContainText('Indicar 2 pessoas da chamada 1 para a Banca 1?');
    await expect(janela(page)).toContainText('Banca 2: a composição não está confirmada');
    await janela(page).getByRole('button', { name: 'Confirmar indicação' }).click();

    await expect(janela(page)).toBeHidden();
    await expect(page.getByRole('cell', { name: 'Com banca' })).toHaveCount(2);
    await expect(page.getByRole('heading', { name: ROTULO_DA_ANALISE })).toBeFocused();
    expect(servidor.indicacoes).toHaveLength(1);
  });

  test('mostra os horários da chamada na escolha e na confirmação', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    await abrir(page, servidorDaIndicacao());
    await selecionarTodas(page);
    const escolha = janela(page).locator('ui-escolha-com-explicacao');
    const confirmacao = janela(page).locator('p.indicacao__descricao');
    await expect(escolha).toContainText('01/02/2027 às 09:00 a 01/02/2027 às 11:00');
    await expect(escolha).not.toContainText('02/02/2027');
    await expect(confirmacao).toContainText('01/02/2027 às 09:00 a 01/02/2027 às 11:00');
    for (const texto of [escolha, confirmacao]) {
      expect(await texto.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
    }
    await conferirAcessibilidadeDaTela(page);
  });

  test('na recusa diz que nada foi gravado, quem já tem banca, e atualiza a lista', async ({
    page,
  }) => {
    const servidor = servidorDaIndicacao();
    await abrir(page, servidor);
    servidor.outraIndicou = true;

    await selecionarTodas(page);
    await janela(page).getByRole('button', { name: 'Confirmar indicação' }).click();

    await expect(janela(page)).toContainText('Nada foi gravado.');
    await expect(janela(page)).toContainText(
      'Inscrição 2027000001, chamada 1: Já tem banca nesta análise.',
    );
    await expect(janela(page)).toContainText('Indicar 1 pessoa da chamada 1 para a Banca 1?');
    await janela(page).getByRole('button', { name: 'Cancelar' }).click();
    await expect(caixa(page, 'Inscrição 2027000001')).toHaveCount(0);
  });

  test('trocar de análise não leva a seleção junto', async ({ page }) => {
    await abrir(page, servidorDaIndicacao());
    await caixa(page, 'Selecionar todas desta página').click();
    await expect(page.getByText('2 pessoas selecionadas.')).toBeVisible();

    await navegarSemRecarregar(page, ROTA_DA_OUTRA_ANALISE);

    await expect(page.getByText('Banca da segunda análise')).toBeVisible();
    await expect(page.getByText('2 pessoas selecionadas.')).toHaveCount(0);
    await expect(caixa(page, 'Inscrição 2027000001').locator('input')).not.toBeChecked();
    await expect(page.getByRole('button', { name: /Indicar banca para/ })).toHaveCount(0);
  });

  test('a busca vai no corpo do pedido, e nunca no endereço', async ({ page }) => {
    const servidor = servidorDaIndicacao();
    await abrir(page, servidor);

    await page.getByRole('searchbox', { name: /Buscar por nome/ }).fill('ágata');

    await expect(page.getByText('1 pessoa encontrada.')).toBeVisible();
    await expect(page.getByRole('cell', { name: 'Bruno Exemplo de Souza' })).toHaveCount(0);
    expect(servidor.consultas.at(-1)?.busca).toBe('ágata');
    expect(decodeURIComponent(servidor.consultas.at(-1)?.url ?? '')).not.toContain('ágata');
    expect(decodeURIComponent(page.url())).not.toContain('ágata');
    await conferirAcessibilidadeDaTela(page);
  });

  test('sem a permissão de indicar, o endereço leva ao acesso negado', async ({ page }) => {
    await isolarDaApi(page);
    await mockPermissoesEfetivas(page, ['selecao:bancas:consultar']);

    await page.goto(ROTA_DA_INDICACAO);

    await expect(page).toHaveURL(/\/acesso-negado/);
  });
});
