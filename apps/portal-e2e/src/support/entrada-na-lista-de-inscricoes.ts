import { expect, type Page } from '@playwright/test';
import { SENHA_DAS_PERSONAS } from '@uniplus/shared-e2e';
import { keycloakLogin } from './keycloak-login';
import {
  conferirPreferenciaAplicada,
  type PreferenciaDaMatriz,
} from './preferencia-de-acessibilidade';

export async function entrarNaListaDeInscricoes(
  page: Page,
  usuario: string,
  preferencia: PreferenciaDaMatriz,
): Promise<void> {
  await page.goto('/inscricao');
  await keycloakLogin(page, usuario, SENHA_DAS_PERSONAS, {
    expectRedirectTo: /^https?:\/\/[^/]+\/inscricao(?:[?#]|$)/,
  });
  await conferirPreferenciaAplicada(page, preferencia);
  await expect(page.getByRole('heading', { level: 1, name: /^Olá, / })).toBeVisible();
  await expect(page.getByText('Carregando inscrições...')).toHaveCount(0);
  // Simulação que não corresponde ao pedido deixaria a lista vazia ou em erro, e a medição passaria por engano.
  await expect(page.getByRole('alert')).toHaveCount(0);
}
