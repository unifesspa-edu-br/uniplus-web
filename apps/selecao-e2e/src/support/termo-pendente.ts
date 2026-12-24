import { expect, type Page, type Route } from '@playwright/test';
import { CORS, SEM_CONTEUDO, problema } from './api-da-unidade-da-fase';

const PENDENCIA = {
  tipo: { codigo: 'TERMO_DE_CONFIDENCIALIDADE', rotulo: 'Termo de Confidencialidade' },
  perfis: [{ concessaoId: 'c-1', perfilId: 'p-1', nome: 'Perfil de teste' }],
  versao: {
    id: 'versao-1',
    numero: 1,
    texto: 'Termo de teste.',
    resumo: 'a'.repeat(64),
    ato: 'Resolução fictícia nº 1',
    publicadaEm: '2026-12-01T12:00:00Z',
    vigente: true,
  },
};

const json = (status: number, corpo: unknown, tipo = 'application/json') => ({
  status,
  headers: CORS,
  contentType: tipo,
  body: JSON.stringify(corpo),
});

const RECUSA = problema(
  403,
  'uniplus.auth.aceite_do_termo_de_confidencialidade_pendente',
  'O termo de confidencialidade está pendente.',
);

const atender = (responder: (route: Route) => Promise<void>) => (route: Route) =>
  route.request().method() === 'OPTIONS' ? route.fulfill(SEM_CONTEUDO) : responder(route);

/** A lista de pendências e o registro do aceite, que a esvazia. */
async function simularOAceite(page: Page, termo: { aceito: boolean }): Promise<void> {
  await page.route(
    '**/api/autorizacao/aceites-pendentes',
    atender((route) => route.fulfill(json(200, termo.aceito ? [] : [PENDENCIA]))),
  );
  await page.route(
    '**/api/autorizacao/termos-de-responsabilidade/versoes/*/aceites',
    atender((route) => {
      termo.aceito = true;
      return route.fulfill(json(201, { id: 'aceite-1', versaoId: 'versao-1', numero: 1 }));
    }),
  );
}

/** Termo pendente até a pessoa o aceitar; até lá, `rotaRecusada` responde 403 por ele. */
export async function simularTermoPendente(page: Page, rotaRecusada: RegExp): Promise<void> {
  const termo = { aceito: false };
  await simularOAceite(page, termo);
  await page.route(
    rotaRecusada,
    atender((route) =>
      termo.aceito
        ? route.fallback()
        : route.fulfill(json(403, RECUSA, 'application/problem+json')),
    ),
  );
}

export const janelaDoTermo = (page: Page) =>
  page.getByRole('dialog', { name: 'Termo de Confidencialidade e Responsabilidade' });

export async function continuarSemAsAcoesDoPerfil(page: Page): Promise<void> {
  await janelaDoTermo(page)
    .getByRole('button', { name: 'Continuar sem as ações do perfil protegido' })
    .click();
  await expect(janelaDoTermo(page)).toBeHidden();
}

export async function aceitarOTermo(page: Page): Promise<void> {
  // A caixa nativa fica sob o desenho dela: o clique da pessoa cai no texto ao lado.
  await janelaDoTermo(page).getByText('Li e aceito o termo', { exact: false }).click();
  await janelaDoTermo(page).getByRole('button', { name: 'Aceitar e continuar' }).click();
  await expect(janelaDoTermo(page)).toBeHidden();
}
