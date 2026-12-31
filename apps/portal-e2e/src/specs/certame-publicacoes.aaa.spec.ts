import {
  assertAaaVisualContract,
  assertDocumentoSemRolagemVertical,
  assertReflowContract,
  assertTextSpacingResilience,
  runAxeWcagAAAApplicable,
} from '@uniplus/shared-e2e';
import type {
  DocumentoDoEventoResponse,
  CertamePublicoResponse,
  EventoDaLinhaDoTempoResponse,
} from '@uniplus/shared-data/portal';
import type { CertameNaVitrineDto, SituacaoDoCertameCodigo } from '@uniplus/shared-data/selecao';
import { test, expect, type Locator, type Page } from '@playwright/test';
import { conferirPublicacoesCompletas } from '../support/passos-da-vitrine';

type AaaTheme = 'light' | 'dark' | 'contrast';
type AaaFontMode = 'default' | 'legible';

const API_URL = 'http://localhost:5000';
const ISSUER_URL = 'http://localhost:8080/realms/unifesspa';
const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, OPTIONS',
  'access-control-allow-headers': 'authorization, accept',
};

const CERTAME: CertameNaVitrineDto = {
  processoSeletivoId: '01960000-0000-7000-0000-000000000099',
  identificadorLegivel: 'PS-2026-099',
  numero: '020/2026',
  nome: 'Processo Seletivo Simulado — Portão de Acessibilidade',
  tipoProcesso: { codigo: 'EDUCACAO_DO_CAMPO', nome: 'Processo Seletivo Especial do Campo' },
  modalidadesOfertadas: ['AC'],
  inscricoesDe: '2026-01-01T12:00:00Z',
  inscricoesAte: '2026-12-05T23:59:00Z',
  situacao: {
    codigo: 'INSCRICOES_ABERTAS' as SituacaoDoCertameCodigo,
    rotulo: 'Inscrições abertas',
  },
  totalDeVagas: 50,
};

/**
 * `PapelDoDocumento` não é importado como valor: o enum vive junto do schema OpenAPI, cujo
 * módulo carrega o cliente HTTP do Angular — e o processo do Playwright, sem `@angular/compiler`,
 * não consegue compilar os `@Injectable` desse caminho (mesmo racional do `Situacao` em
 * `shell.aaa.spec.ts`).
 */
function documento(papel: 'principal' | 'anexo', nome: string): DocumentoDoEventoResponse {
  return {
    papel: papel as DocumentoDoEventoResponse['papel'],
    nome,
    tipoDeMidia: 'application/pdf',
    tamanhoBytes: 245_000,
    url: `https://acervo.unifesspa.edu.br/editais/${nome}`,
  };
}

/** Edital de abertura com documento principal e um anexo — o ato que "certame completo" exige. */
const EVENTO_COM_DOCUMENTOS: EventoDaLinhaDoTempoResponse = {
  id: '01970000-0000-7000-0000-000000000001',
  data: '2026-01-01',
  titulo: 'Edital de abertura',
  numero: CERTAME.numero,
  ano: 2026,
  tipo: { codigo: 'EDITAL_ABERTURA', nome: 'Edital de abertura' },
  descricao: null,
  documentoUrl: null,
  papel: null,
  documentos: [
    documento('principal', 'edital-020-2026.pdf'),
    documento('anexo', 'anexo-i-cronograma.pdf'),
  ],
};

const AVISO_DA_API =
  'A lista de publicações deste processo seletivo pode estar incompleta no momento. Tente novamente em alguns minutos.';

const CERTAME_COMPLETO: CertamePublicoResponse = {
  identificador: CERTAME.identificadorLegivel,
  nome: CERTAME.nome,
  situacao: 'inscricoesAbertas' as CertamePublicoResponse['situacao'],
  numeroEdital: CERTAME.numero,
  documentoEditalUrl: 'https://acervo.unifesspa.edu.br/editais/edital-020-2026.pdf',
  dataDoAto: '2026-01-01',
  linhaDoTempo: [EVENTO_COM_DOCUMENTOS],
  aviso: null,
};

const URL_DA_RETIFICACAO = 'https://acervo.example/retificacao.pdf';
const CERTAME_COM_PUBLICACOES_CORRIGIDAS: CertamePublicoResponse = {
  ...CERTAME_COMPLETO,
  linhaDoTempo: [
    {
      ...EVENTO_COM_DOCUMENTOS,
      corrigidaPor: {
        atoId: 'retificacao',
        titulo: 'Retificação fictícia',
        natureza: 'retificacao' as NonNullable<
          EventoDaLinhaDoTempoResponse['corrigidaPor']
        >['natureza'],
        documentoUrl: URL_DA_RETIFICACAO,
      },
    },
    {
      ...EVENTO_COM_DOCUMENTOS,
      id: 'errata-original',
      titulo: 'Aviso fictício',
      corrigidaPor: {
        atoId: 'errata',
        titulo: 'Errata fictícia',
        natureza: 'errata' as NonNullable<EventoDaLinhaDoTempoResponse['corrigidaPor']>['natureza'],
        documentoUrl: null,
      },
    },
    {
      ...EVENTO_COM_DOCUMENTOS,
      id: 'substituido',
      titulo: 'Resultado fictício',
      substituidaPor: {
        atoId: 'novo',
        titulo: 'Resultado atualizado',
        data: '2026-10-21',
        documentoUrl: null,
      },
    },
  ],
};

const EVENTO_EM_PROCESSAMENTO: EventoDaLinhaDoTempoResponse = {
  ...EVENTO_COM_DOCUMENTOS,
  id: '01970000-0000-7000-0000-000000000002',
  data: '2026-01-15',
  titulo: 'Retificação do edital',
  tipo: { codigo: 'RETIFICACAO', nome: 'Retificação' },
  documentos: [],
};

/** Estado degradado da API: `aviso` preenchido, um ato sem documentos e o cartão não atual. */
const CERTAME_COM_ARQUIVO_EM_DISPONIBILIZACAO: CertamePublicoResponse = {
  ...CERTAME_COMPLETO,
  linhaDoTempo: [EVENTO_COM_DOCUMENTOS, EVENTO_EM_PROCESSAMENTO],
  aviso: AVISO_DA_API,
};

/** Nenhum ato registrado ainda. */
const CERTAME_SEM_ATOS: CertamePublicoResponse = {
  identificador: CERTAME.identificadorLegivel,
  nome: CERTAME.nome,
  situacao: 'inscricoesAbertas' as CertamePublicoResponse['situacao'],
  numeroEdital: CERTAME.numero,
  documentoEditalUrl: null,
  dataDoAto: null,
  linhaDoTempo: [],
  aviso: null,
};

test.describe('Painel de publicações do certame — gate AAA aplicável @aaa', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    const { theme, fontMode } = settingsFromProjectName(testInfo.project.name);
    await installA11yPreference(page, theme, fontMode);
  });

  test('certame completo (atos e edital disponíveis) passa AAA aplicável', async ({
    page,
  }, testInfo) => {
    const { theme, fontMode } = settingsFromProjectName(testInfo.project.name);
    await mockCertame(page, CERTAME_COMPLETO);

    const painel = await abrirPainelDePublicacoes(page, theme, fontMode);

    await conferirPublicacoesCompletas(painel, EVENTO_COM_DOCUMENTOS.documentos[0].url);

    expect(await violacoesDeAcessibilidade(page, fontMode)).toEqual([]);
  });

  test('certame com arquivo ainda sendo disponibilizado (estado degradado) passa AAA aplicável', async ({
    page,
  }, testInfo) => {
    const { theme, fontMode } = settingsFromProjectName(testInfo.project.name);
    await mockCertame(page, CERTAME_COM_ARQUIVO_EM_DISPONIBILIZACAO);

    const painel = await abrirPainelDePublicacoes(page, theme, fontMode);

    await expect(painel.getByText(AVISO_DA_API)).toBeVisible();
    await expect(painel.getByText('O arquivo ainda está sendo disponibilizado.')).toBeVisible();
    await expect(painel.getByRole('heading', { level: 4 })).toHaveCount(2);

    expect(await violacoesDeAcessibilidade(page, fontMode)).toEqual([]);
  });

  test('certame com publicações corrigidas passa AAA aplicável', async ({ page }, testInfo) => {
    const { theme, fontMode } = settingsFromProjectName(testInfo.project.name);
    await mockCertame(page, CERTAME_COM_PUBLICACOES_CORRIGIDAS);
    const painel = await abrirPainelDePublicacoes(page, theme, fontMode);
    await conferirPublicacoesCorrigidas(painel);
    expect(await violacoesDeAcessibilidade(page, fontMode)).toEqual([]);
  });

  test('certame sem os atos registrados passa AAA aplicável', async ({ page }, testInfo) => {
    const { theme, fontMode } = settingsFromProjectName(testInfo.project.name);
    await mockCertame(page, CERTAME_SEM_ATOS);

    const painel = await abrirPainelDePublicacoes(page, theme, fontMode);

    await expect(painel.getByRole('heading', { name: 'Nenhuma publicação ainda' })).toBeVisible();
    await expect(painel.getByRole('listitem')).toHaveCount(0);

    expect(await violacoesDeAcessibilidade(page, fontMode)).toEqual([]);
  });
});

async function abrirPainelDePublicacoes(
  page: Page,
  theme: AaaTheme,
  fontMode: AaaFontMode,
): Promise<Locator> {
  await page.goto('/processos');
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
  await expectFontMode(page, fontMode);

  await expect(page.getByRole('banner')).toBeVisible();
  await expect(page.getByRole('main')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Processos seletivos', level: 1 })).toBeVisible();
  await expect(page.locator('.certames-loading')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: CERTAME.nome, level: 3 })).toBeVisible();

  const botao = page.getByRole('button', { name: `Ver publicações — ${CERTAME.nome}` }).first();
  await botao.click();
  await expect(botao).toHaveAttribute('aria-expanded', 'true');

  const painel = page.getByRole('region', { name: `Ver publicações — ${CERTAME.nome}` }).first();
  await expect(painel.locator('.publicacoes-loading')).toHaveCount(0);
  return painel;
}

async function conferirPublicacoesCorrigidas(painel: Locator): Promise<void> {
  const link = painel.getByRole('link', {
    name: /^Retificado por Retificação fictícia\s*, abre em nova aba$/,
  });
  await expect(link).toHaveAttribute('href', URL_DA_RETIFICACAO);
  await expect(link).toHaveAttribute('target', '_blank');
  await expect(painel.getByText('Teve errata: Errata fictícia')).toBeVisible();
  await expect(
    painel.getByText('O documento de Errata fictícia está em processamento.'),
  ).toBeVisible();
  await expect(painel.getByText('Publicado novamente em 21/10/2026')).toBeVisible();
}

async function violacoesDeAcessibilidade(page: Page, fontMode: AaaFontMode) {
  const { violations } = await runAxeWcagAAAApplicable(page);
  await assertAaaVisualContract(page, { fontMode });
  await assertReflowContract(page);
  await assertDocumentoSemRolagemVertical(page);
  await assertTextSpacingResilience(page);
  return violations;
}

/**
 * Simula o `runtime-config.json`, `GET /api/selecao/certames` com um único certame aberto, e a
 * página pública dele na Portal API — o contrato que a `ptl-certame-publicacoes` lê ao abrir o
 * painel.
 */
async function mockCertame(page: Page, publicacoes: CertamePublicoResponse): Promise<void> {
  await page.route(/\/assets\/runtime-config\.json(\?.*)?$/, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        apiUrl: API_URL,
        oidc: {
          issuerUrl: ISSUER_URL,
          clientId: 'portal-web',
          antecedenciaDaRenovacaoEmSegundos: 60,
          periodoMaximoDaSessaoEmSegundos: 86400,
        },
      }),
    }),
  );

  // O `check-sso` do início da app consulta o provedor OIDC em silêncio; sem resposta a app
  // oscila entre aviso de autenticação indisponível e a vitrine, e o portão mediria o aviso.
  await page.route(`${ISSUER_URL}/protocol/openid-connect/3p-cookies/step1.html`, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'text/html',
      body: '<script>parent.postMessage("supported", "*");</script>',
    }),
  );
  await page.route(`${ISSUER_URL}/protocol/openid-connect/auth?*`, (route) => {
    const url = new URL(route.request().url());
    const retorno = url.searchParams.get('redirect_uri') ?? '';
    const estado = url.searchParams.get('state') ?? '';
    return route.fulfill({
      status: 302,
      headers: { location: `${retorno}#error=login_required&state=${estado}` },
    });
  });

  await page.route(/\/api\/selecao\/certames(\?.*)?$/, (route) => {
    if (route.request().method() === 'OPTIONS') {
      return route.fulfill({ status: 204, headers: CORS_HEADERS });
    }
    return route.fulfill({
      status: 200,
      contentType: 'application/vnd.uniplus.certame.v1+json',
      headers: CORS_HEADERS,
      body: JSON.stringify([CERTAME]),
    });
  });

  await page.route(/\/api\/portal\/certames\/[^/?]+(\?.*)?$/, (route) => {
    if (route.request().method() === 'OPTIONS') {
      return route.fulfill({ status: 204, headers: CORS_HEADERS });
    }
    return route.fulfill({
      status: 200,
      contentType: 'application/vnd.uniplus.certame-publico.v1+json',
      headers: CORS_HEADERS,
      body: JSON.stringify(publicacoes),
    });
  });
}

async function installA11yPreference(
  page: Page,
  theme: AaaTheme,
  fontMode: AaaFontMode,
): Promise<void> {
  await page.addInitScript(
    ({ theme: dsTheme, fontMode: dsFontMode }) => {
      window.localStorage.setItem(
        'uniplus.a11y',
        JSON.stringify({
          theme: dsTheme === 'contrast' ? 'auto' : dsTheme,
          contrast: dsTheme === 'contrast',
          fontMode: dsFontMode,
        }),
      );
    },
    { theme, fontMode },
  );
}

async function expectFontMode(page: Page, fontMode: AaaFontMode): Promise<void> {
  if (fontMode === 'legible') {
    await expect(page.locator('html')).toHaveAttribute('data-font-mode', 'legible');
    return;
  }

  await expect(page.locator('html')).not.toHaveAttribute('data-font-mode', 'legible');
}

function settingsFromProjectName(projectName: string): {
  theme: AaaTheme;
  fontMode: AaaFontMode;
} {
  const parts = projectName.split('-');
  return {
    theme: parts[2] === 'dark' || parts[2] === 'contrast' ? parts[2] : 'light',
    fontMode: parts[3] === 'legible' ? 'legible' : 'default',
  };
}
