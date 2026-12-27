import { expect, test } from '@playwright/test';
import type { RecursoDaInscricaoDto } from '@uniplus/shared-data/selecao';
import { abrirLista, exigirMensagem, lerCarga } from '../support/recurso-api-real';

test.setTimeout(180_000);

test('mostra o impedimento quando o prazo está encerrado', async ({ page }) => {
  const carga = lerCarga(process.env['E2E_RECURSO_ENCERRADO_JSON']);
  const resposta = page.waitForResponse(
    (r) =>
      r.request().method() === 'GET' &&
      r.url().includes(`/processos-seletivos/${carga.processoId}/inscricao/recursos`) &&
      r.ok(),
  );
  await abrirLista(page, carga, 3);
  const prazos = (await (await resposta).json()) as RecursoDaInscricaoDto[];
  const prazo = prazos.find((item) => item.prazoDeRecursoId === carga.prazoId);
  expect(prazo?.podeApresentar).toBe(false);
  expect(prazo?.impedimento?.codigo).toBe('uniplus.selecao.recurso.fora_do_prazo');
  expect(prazo?.impedimento?.mensagem).toBeTruthy();
  await expect(page.getByRole('link', { name: /^Apresentar recurso ?: .+$/ })).toHaveCount(0);
  const mensagem = exigirMensagem(prazo?.impedimento?.mensagem);
  await expect(page.getByText(mensagem, { exact: true })).toBeVisible();
});
