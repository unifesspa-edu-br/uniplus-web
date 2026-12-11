import { expect, type Page } from '@playwright/test';
import { avancarParaProximaSecao } from './navegacao-das-secoes';
import { campo, irParaSecao, pergunta } from './preenchimento-da-inscricao';

export async function abrirPendencias(page: Page): Promise<void> {
  const botao = page.locator('#inscricao-pendencias-titulo .recolhivel__alternar');
  if ((await botao.getAttribute('aria-expanded')) === 'false') await botao.click();
}

export async function conferirEnvioRecusadoComObrigatoriosEmBranco(page: Page): Promise<void> {
  await irParaSecao(page, 'Dados do candidato');
  const nacionalidade = pergunta(page, 'Nacionalidade').getByRole('radio');
  await expect(
    nacionalidade.and(page.locator(':checked')),
    'Use um processo novo em E2E_PROCESSO_ID: a nacionalidade já foi respondida.',
  ).toHaveCount(0);
  await avancarParaProximaSecao(page);
  await expect(page.getByRole('button', { name: 'Enviar inscrição' })).toHaveCount(0);
  await expect(nacionalidade.first()).toBeFocused();
}

export async function conferirEnvioRecusadoSemONomeDaMae(page: Page): Promise<void> {
  const mae = campo(page, 'Nome da mãe');
  await mae.fill('');
  await avancarParaProximaSecao(page);
  await expect(page.getByRole('button', { name: 'Enviar inscrição' })).toHaveCount(0);
  await expect(mae).toBeFocused();
  await abrirPendencias(page);
  await expect(page.locator('#inscricao-pendencias-lista')).toContainText('Nome da mãe');
  await avancarParaProximaSecao(page);
  await irParaSecao(page, 'Dados do candidato');
  await expect(mae).toHaveAttribute('aria-invalid', 'true');
  await expect(mae).toHaveAccessibleDescription(/Responda este campo\./);
}
