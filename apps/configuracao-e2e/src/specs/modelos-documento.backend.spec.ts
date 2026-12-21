import { expect, test, type Page } from '@playwright/test';
import {
  abrirModelos,
  cadastrarModelo,
  prepararCenarioDoModelo,
  confirmarDialogo,
  ESPERA_DO_ARQUIVO_ENVIADO_MS,
  enviarArquivo,
  escolherArquivo,
  lerModelo,
  PDF_DE_TESTE,
  ROTA,
} from '../support/modelos-documento-reais';

async function conferirFormatoRepetido(pagina: Page, id: string): Promise<void> {
  await escolherArquivo(pagina, 'Acrescentar arquivo', PDF_DE_TESTE);
  const resposta = pagina.waitForResponse(
    (r) => r.url().endsWith(`/modelos-documento/${id}/arquivos`) && r.request().method() === 'POST',
  );
  await enviarArquivo(pagina);
  const recusa = await resposta;
  expect(recusa.status()).toBeGreaterThanOrEqual(400);
  expect(recusa.status()).toBeLessThan(500);
  const problema = (await recusa.json()) as { title: string };
  expect(problema.title).toBeTruthy();
  await expect(pagina.getByRole('alert').filter({ hasText: problema.title })).toBeVisible();
}

test.describe('Modelos de documento na API real', () => {
  const preparo = prepararCenarioDoModelo();

  test('cadastra, envia arquivo, ativa e inativa o modelo', async ({ browser }) => {
    test.setTimeout(180_000);
    const pagina = await abrirModelos(browser, `${ROTA}/novo`);
    try {
      await cadastrarModelo(pagina, preparo.cenario());
      const modeloId = preparo.identificar(pagina);
      expect(modeloId).toBeTruthy();
      await conferirFormatoRepetido(pagina, modeloId as string);
      await pagina.getByRole('button', { name: 'Retirar arquivo PDF' }).click();
      await confirmarDialogo(pagina, 'Retirar arquivo', 'Retirar');
      await expect(pagina.getByText('Nenhum arquivo.').first()).toBeVisible();
      await escolherArquivo(pagina, 'Acrescentar arquivo', {
        name: 'invalido.txt',
        mimeType: 'text/plain',
        buffer: Buffer.from('Texto'),
      });
      await expect(
        pagina.getByRole('alert').filter({
          hasText:
            'Este arquivo não está em um formato aceito. Envie um arquivo em PDF, DOCX, XLSX, ODT ou ODS, ou converta o arquivo atual para um desses formatos.',
        }),
      ).toBeVisible();
      await escolherArquivo(pagina, 'Acrescentar arquivo', PDF_DE_TESTE);
      await enviarArquivo(pagina);
      await expect(pagina.getByRole('button', { name: 'Abrir arquivo PDF' })).toBeVisible({
        timeout: ESPERA_DO_ARQUIVO_ENVIADO_MS,
      });
      await pagina.getByRole('button', { name: 'Ativar modelo' }).click();
      await confirmarDialogo(pagina, 'Ativar modelo', 'Ativar');
      await expect(pagina.getByText('Situação: Ativo', { exact: true }).first()).toBeVisible();
      await pagina.getByRole('button', { name: 'Inativar modelo' }).click();
      await confirmarDialogo(pagina, 'Inativar modelo', 'Inativar');
      await expect(pagina.getByText('Situação: Inativo', { exact: true }).first()).toBeVisible();
      const lido = await lerModelo(modeloId as string);
      expect(lido.status).toBe(200);
      expect(lido.corpo.nome).toBe(preparo.cenario().nome);
      expect(lido.corpo.situacao.codigo).toBe('INATIVO');
      expect(lido.corpo.arquivos.map((arquivo) => arquivo.formato.codigo)).toContain('PDF');
    } finally {
      await pagina.context().close();
    }
  });
});
