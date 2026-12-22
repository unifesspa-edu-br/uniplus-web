import { expect, test, type Page } from '@playwright/test';
import { mockPermissoesEfetivas, runAxeWcagAA } from '@uniplus/shared-e2e';
import type { AxeResults } from 'axe-core';
import { irAoPasso } from '../support/navega-passo';
import { instalarPreferencia, temaDoProject } from '../support/tema';
import { OPCOES_DO_RECURSO } from '../fixtures/opcoes-do-recurso';
import { TIPOS_DE_BANCA } from '../fixtures/tipos-de-banca';
import { VOCABULARIOS_DA_COMPROVACAO } from '../fixtures/vocabularios-da-comprovacao';
import { acrescentarBanca, listaDaFase, seletorDoTipo } from '../support/passo-das-bancas';
import { responder, responderCatalogos } from '../support/responder';
import { PERMISSOES_DO_LEANDRO } from '../support/permissoes';
import { TIPOS_DE_DECISAO_DA_API } from '../support/vocabulario-de-tipos-de-decisao';

test.beforeEach(async ({ page }) => {
  await mockPermissoesEfetivas(page, PERMISSOES_DO_LEANDRO);
});

const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, OPTIONS',
  'access-control-allow-headers': 'authorization, accept',
};

const CATALOGO_DE_CONSEQUENCIAS = VOCABULARIOS_DA_COMPROVACAO.filter(([recurso]) =>
  recurso.endsWith('/consequencias-do-descumprimento'),
);

const TIPOS_PROCESSO = [
  {
    id: '01960000-0000-7000-0000-000000000515',
    codigo: 'SISU',
    nome: 'SISU',
    descricao: 'Seleção unificada pelo ENEM.',
    ativo: true,
    criadoEm: '2026-08-11T00:00:00Z',
  },
] as const;

const TIPOS_DE_FASE = [
  {
    id: '01960000-0000-7000-0000-0000000000c2',
    codigo: 'HETEROIDENTIFICACAO',
    nome: 'Heteroidentificação',
    descricao: null,
    unidadeSugerida: null,
    agrupaEtapas: false,
    permitePedidoDeReenvio: false,
    admiteAgruparEtapas: false,
    baseLegal: null,
    coletaInscricao: false,
    origemData: 'NO_EDITAL',
    criadoEm: '2026-08-30T12:00:00Z',
  },
] as const;

const CATEGORIAS_DOCUMENTO = [
  {
    id: '01960000-0000-7000-0000-0000000000d1',
    codigo: 'RACA_ETNIA',
    nome: 'Raça e etnia',
    descricao: null,
    ordem: 1,
    criadoEm: '2026-08-30T12:00:00Z',
  },
  {
    id: '01960000-0000-7000-0000-0000000000d2',
    codigo: 'RENDA',
    nome: 'Renda',
    descricao: null,
    ordem: 2,
    criadoEm: '2026-08-30T12:00:00Z',
  },
] as const;

const TIPOS_ATO = [
  {
    id: '01960000-0000-7000-0000-0000000000a1',
    codigo: 'RESULTADO_PRELIMINAR',
    nome: 'Resultado preliminar',
    congelaConfiguracao: false,
    unicoPorObjeto: false,
    efeitoIrreversivel: false,
    ehResultado: true,
    vigenciaInicio: '2020-01-01',
    vigenciaFim: null,
    baseLegal: null,
    criadoEm: '2026-08-30T12:00:00Z',
  },
  {
    id: '01960000-0000-7000-0000-0000000000a2',
    codigo: 'RESULTADO_DEFINITIVO',
    nome: 'Resultado definitivo',
    congelaConfiguracao: false,
    unicoPorObjeto: false,
    efeitoIrreversivel: false,
    ehResultado: true,
    vigenciaInicio: '2020-01-01',
    vigenciaFim: null,
    baseLegal: null,
    criadoEm: '2026-08-30T12:00:00Z',
  },
] as const;

const REGRAS_RECURSO = [
  {
    codigo: 'RECURSO_PRAZO_CONTADO_DA_PUBLICACAO_DO_ATO',
    versao: 'v1',
    tipo: 'REGRA_PRAZO_RECURSO',
    declaracaoDaRegra: {},
    invariantes: {},
    baseLegal: 'Lei 9.784/1999, art. 59',
    hash: 'a1b2c3',
    modalidadesAdmitidas: null,
  },
] as const;

/**
 * Matriz do Uni+ DS para a superfície de configuração por fase.
 *
 * A tela é toda formulário — seletores em laço, caixas de seleção agrupadas,
 * mensagem de erro por campo — e é onde uma violação de rótulo ou de contraste
 * escapa da inspeção do template. O axe roda sobre a superfície preenchida e
 * sobre ela em estado recusado, porque a mensagem de erro tem papel e cor
 * próprios: no tema de contraste, é ali que uma violação passaria sem ser vista.
 *
 * O login usa o Keycloak local preparado; os catálogos que a tela
 * consulta são materializados por rota, o que mantém o cenário determinístico.
 */
test.describe('Configuração por fase — matriz DS @ds', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    await mockarCatalogos(page);
    await instalarPreferencia(page, temaDoProject(testInfo.project.name));
    await page.goto('/processo-seletivo/novo');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    await irAoPasso(page, 'Cronograma', testInfo);
    await acrescentarFase(page);

    // A configuração da fase vive dentro do passo do cronograma, sob a própria fase da
    // linha do tempo — não há mais seletor de "fase a configurar" a atravessar.
    await expect(
      page.getByRole('heading', { name: 'O que esta fase publica', exact: true }),
    ).toBeVisible();
  });

  /**
   * A asserção é sobre a coleção inteira. `impact` é severidade do axe, não
   * nível de conformidade: filtrar por ele deixaria passar violação de WCAG
   * 2.1 AA classificada como moderada, num teste que promete o contrário.
   */
  test('não viola WCAG 2.1 AA com a fase inteira declarada', async ({ page }) => {
    await declararPublicacao(page, 'Resultado definitivo');
    await ligarRecursoComBanca(page);

    const resultado = await runAxeWcagAA(page);

    expect(identificadoresDe(resultado)).toEqual([]);
  });

  /**
   * Estado recusado: a fase publica preliminar sem a definitiva da matéria, e a
   * conferência cobra quem conclui o ciclo recursal. O que interessa aqui é a
   * mensagem — ela precisa existir com papel de alerta e passar no contraste.
   */
  test('não viola WCAG 2.1 AA com a conferência acusando', async ({ page }) => {
    await declararPublicacao(page, 'Resultado preliminar');
    await page.getByText('Cabe recurso do que esta fase publica').click();
    await expect(page.getByRole('alert').first()).toBeVisible();

    const resultado = await runAxeWcagAA(page);

    expect(identificadoresDe(resultado)).toEqual([]);
  });

  /**
   * Todo campo da superfície é alcançável pelo nome que o operador lê. É o que
   * um leitor de tela anuncia e o que o comando de voz precisa casar (SC 2.5.3);
   * um `getByLabel` que não encontra é rótulo solto no DOM.
   */
  test('nomeia cada campo da fase pelo rótulo visível', async ({ page }) => {
    await declararPublicacao(page, 'Resultado definitivo');
    await ligarRecursoComBanca(page);

    await expect(page.getByLabel('Publicação', { exact: true })).toBeVisible();
    await expect(page.getByLabel('Papel', { exact: true })).toBeVisible();
    await expect(prazoDeInterposicao(page).valor).toBeVisible();
    await expect(prazoDeInterposicao(page).unidade).toBeVisible();
    await expect(seletorDoTipo(listaDaFase(page))).toBeVisible();

    // Caixa de seleção: a anatomia do design system esconde o controle nativo e desenha a
    // caixa ao lado, então o que se confere é o par — o controle alcançável pelo nome que
    // o operador lê, e o rótulo visível que ele lê.
    for (const nome of ['Cabe recurso do que esta fase publica', 'Raça e etnia']) {
      await expect(page.getByLabel(nome)).toHaveCount(1);
      await expect(page.getByText(nome)).toBeVisible();
    }
  });

  /**
   * O erro de um campo é anunciado, não só desenhado: `role="alert"` é o que
   * leva a recusa ao leitor de tela sem que ele precise varrer a página.
   */
  test('anuncia a recusa da conferência no campo que a provocou', async ({ page }) => {
    await declararPublicacao(page, 'Resultado preliminar');
    await page.getByText('Cabe recurso do que esta fase publica').click();

    await expect(
      page
        .getByRole('alert')
        .filter({ hasText: 'Responda se o recurso admite instância superior' }),
    ).toBeVisible();
  });

  test('não transborda horizontalmente', async ({ page }) => {
    const medida = await page.evaluate(() => {
      const documento = document.documentElement;
      const scroller = document.querySelector('.wiz-content');
      return {
        documento: documento.scrollWidth - documento.clientWidth,
        scroller: scroller instanceof HTMLElement ? scroller.scrollWidth - scroller.clientWidth : 0,
      };
    });

    expect(medida.documento).toBeLessThanOrEqual(1);
    expect(medida.scroller).toBeLessThanOrEqual(1);
  });
});

/** Acrescenta a única fase do catálogo à linha do tempo. */
async function acrescentarFase(page: Page): Promise<void> {
  await page.getByLabel('Fase do catálogo').selectOption({ label: 'Heteroidentificação' });
  await page.getByRole('button', { name: 'Acrescentar à linha do tempo' }).click();

  // A fase entra fechada — a linha do tempo mostra os cabeçalhos, e configurar é abrir.
  await page.locator('.fase-alternar').first().click();
}

/** Declara uma publicação da fase aberta, com o papel que o nome do ato indica. */
async function declararPublicacao(page: Page, ato: string): Promise<void> {
  await page.getByRole('button', { name: 'Acrescentar publicação' }).click();
  await page.getByLabel('Publicação', { exact: true }).selectOption({ label: ato });
  await page.getByLabel('Papel', { exact: true }).selectOption({
    label: ato === 'Resultado preliminar' ? 'Resultado preliminar' : 'Resultado definitivo',
  });
}

/** O valor e a unidade do prazo de interposição, que o grupo com esse nome reúne. */
function prazoDeInterposicao(page: Page) {
  const grupo = page.getByRole('group', { name: 'Prazo de interposição' });
  return {
    valor: grupo.getByLabel('Valor', { exact: true }),
    unidade: grupo.getByLabel('Unidade', { exact: true }),
  };
}

/** Liga o recurso e requer uma banca com competência definida — o estado mais cheio da tela. */
async function ligarRecursoComBanca(page: Page): Promise<void> {
  // O controle nativo é escondido pela anatomia do design system — quem recebe o clique
  // é o rótulo, como acontece com quem usa a tela.
  await page.getByText('Cabe recurso do que esta fase publica').click();
  await prazoDeInterposicao(page).valor.fill('2');
  await prazoDeInterposicao(page).unidade.selectOption('DIAS_UTEIS');

  await acrescentarBanca(listaDaFase(page), 'Banca de heteroidentificação');
  await page.getByText('Raça e etnia').click();
}

/** Falhar por id diz qual regra caiu; a coleção crua não. */
function identificadoresDe(resultado: AxeResults): string[] {
  return resultado.violations.map((violacao) => violacao.id);
}

/**
 * Os catálogos que a linha do tempo e a superfície da fase consultam. Vazio
 * onde a tela não precisa da lista, com conteúdo onde ela é o que se exercita.
 */
async function mockarCatalogos(page: Page): Promise<void> {
  await responder(
    page,
    /\/api\/configuracao\/tipos-processo(\?.*)?$/,
    TIPOS_PROCESSO,
    CORS_HEADERS,
  );
  await responder(page, /\/api\/configuracao\/tipos-de-fase(\?.*)?$/, TIPOS_DE_FASE, CORS_HEADERS);
  await responder(page, /\/api\/configuracao\/precedencias-fase(\?.*)?$/, [], CORS_HEADERS);
  await responder(page, /\/api\/organizacao\/unidades(\?.*)?$/, [], CORS_HEADERS);
  await responder(page, /\/api\/configuracao\/tipos-banca(\?.*)?$/, TIPOS_DE_BANCA, CORS_HEADERS);
  await responder(
    page,
    /\/api\/configuracao\/categorias-documento(\?.*)?$/,
    CATEGORIAS_DOCUMENTO,
    CORS_HEADERS,
  );
  await responder(page, /\/api\/configuracao\/tipos-etapa(\?.*)?$/, [], CORS_HEADERS);
  await responder(page, /\/api\/configuracao\/tipos-documento(\?.*)?$/, [], CORS_HEADERS);
  await responder(page, /\/api\/configuracao\/dados-candidato(\?.*)?$/, [], CORS_HEADERS);
  await responder(page, /\/api\/publicacoes\/tipos-ato(\?.*)?$/, TIPOS_ATO, CORS_HEADERS);
  await responder(page, /\/api\/selecao\/regras-catalogo(\?.*)?$/, REGRAS_RECURSO, CORS_HEADERS);
  await responderCatalogos(page, OPCOES_DO_RECURSO, CORS_HEADERS);
  await responderVocabulariosDaFase(page);
}

async function responderVocabulariosDaFase(page: Page): Promise<void> {
  await responderCatalogos(
    page,
    [TIPOS_DE_DECISAO_DA_API, ...CATALOGO_DE_CONSEQUENCIAS],
    CORS_HEADERS,
  );
}
