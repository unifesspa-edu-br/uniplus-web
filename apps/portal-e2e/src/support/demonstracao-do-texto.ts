import { expect, type Page } from '@playwright/test';
import { simularServicos } from './servicos-simulados-sem-login';
import { complemento } from './termos-institucionais';

export async function abrirDemonstracao(page: Page, texto: string): Promise<void> {
  await simularServicos(page);
  await page.route('**/assets/demonstracao/texto-formatado.md', (rota) =>
    rota.fulfill({ contentType: 'text/markdown; charset=utf-8', body: texto + complemento }),
  );
  await page.goto('/demonstracao/texto-formatado');
  await expect(
    page.getByRole('heading', { name: 'Demonstração do texto formatado', level: 1 }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: texto.split('\n')[0].replace(/^#\s+/, ''), level: 2 }),
  ).toBeVisible();
}
