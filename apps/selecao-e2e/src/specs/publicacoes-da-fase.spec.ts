import { expect, test, type Locator, type Page } from '@playwright/test';
import type { CapacidadesNaBancaDto } from '@uniplus/shared-data/selecao';
import { SENHA_DAS_PERSONAS } from '@uniplus/shared-e2e';

import { idDoDocumentoEnviado } from '../fixtures/envio-de-anexos';
import { PROCESSO_ID } from '../fixtures/processo-da-revisao';
import { NOME_DO_EDITAL, NOME_DO_PROCESSO, nomeDaLista } from '../fixtures/publicacoes-da-fase';
import {
  conferirTelaEmCadaLargura,
  entrarEAbrir,
  PublicacoesSimuladas,
  recusarPorInscricao,
} from '../support/api-das-publicacoes-da-fase';
import { CORS_HEADERS } from '../support/api-da-revisao';
import { tabularAte } from '../support/cenario-das-regras-de-comprovacao';
import { comecaAbaixo } from '../support/empilhamento';
import { arquivoPdf, conferirArquivosVerificados } from '../support/envio-de-arquivos-na-tela';
import { resetPasswords } from '../support/keycloak-login';
import { marcarOpcao } from '../support/opcoes-do-design-system';
import { conferirFocoVisivel } from '../support/teclado-do-rascunho-acessivel';
import { responder } from '../support/responder';
import { instalarPreferencia } from '../support/tema';

/**
 * Publicações do processo para quem publica pela unidade da fase, com o login real e a API
 * simulada: nada depende do que está gravado no ambiente.
 */

const ROTA = `/processo-seletivo/${PROCESSO_ID}/publicacoes`;
const ROTA_DAS_CAPACIDADES = new RegExp(
  `/processos-seletivos/${PROCESSO_ID}/capacidades-na-banca$`,
);
/** O que a API responde a quem não atua em banca do processo. */
const SEM_ATUACAO_EM_BANCA: CapacidadesNaBancaDto = {
  gerarEnvioAoInep: false,
  importarRetornoDoInep: false,
  consultarRetornoDoInep: false,
  consultarEnviosDoInep: false,
  resolverConflitoDoInep: false,
  decidirHomologacao: false,
  bancasDeHomologacao: [],
  bancasDeAvaliacao: [],
  emitirParecerDaClassificacao: false,
  bancasDaClassificacao: [],
  bancasDeRecurso: [],
  bancasComSessoes: [],
};
const SO_A_DA_FASE = ['selecao:documentos-da-fase:publicar'];
const AS_DUAS = [...SO_A_DA_FASE, 'selecao:processos:publicar'];

const SEM_PERMISSAO =
  'Você não tem permissão para publicar os documentos desta fase. Quem publica é a unidade responsável por ela.';
const SEM_UNIDADE =
  'A configuração publicada do processo não informa a unidade responsável por esta fase, e por isso os documentos dela não podem ser publicados.';
const SEM_FASE =
  'Estas etapas não estão ligadas a uma fase, e por isso os documentos delas não podem ser publicados aqui.';
const MOTIVO_DA_RECUSA = 'Quem tem inscrição no processo seletivo não atua nele.';

test.beforeAll(async () => {
  await resetPasswords([{ username: 'admin', password: SENHA_DAS_PERSONAS }]);
});

async function abrir(
  page: Page,
  permissoes: readonly string[],
  rota = ROTA,
): Promise<PublicacoesSimuladas> {
  const api = new PublicacoesSimuladas(permissoes);
  await api.instalar(page);
  await entrarEAbrir(page, rota);
  return api;
}

const fase = (page: Page, nome: string) => page.getByRole('region', { name: nome, exact: true });

const acoes = (area: Page | Locator) => area.getByRole('button', { name: /^(Publicar|Corrigir)/ });

const botoesDeArquivo = (page: Page) => page.getByRole('button', { name: /\.pdf/ });

const listaDeAtos = (page: Page) => page.locator('sel-atos-do-processo');

const botaoDe = (area: Page | Locator, nome: string) => area.getByRole('button', { name: nome });

test('quem publica pela fase chega às publicações pelo ícone da lista', async ({ page }) => {
  await abrir(page, SO_A_DA_FASE, '/processo-seletivo');

  await page.getByRole('link', { name: `Publicações de ${NOME_DO_PROCESSO}` }).click();

  await expect(page).toHaveURL(new RegExp(`${ROTA}$`));
  await expect(page.getByRole('heading', { level: 1, name: 'Publicações' })).toBeVisible();
});

test('quem só publica pela fase chega às publicações pelo atalho do acompanhamento', async ({
  page,
}) => {
  const api = new PublicacoesSimuladas(SO_A_DA_FASE);
  await api.instalar(page);
  await responder(page, ROTA_DAS_CAPACIDADES, SEM_ATUACAO_EM_BANCA, CORS_HEADERS);
  await entrarEAbrir(page, `/acompanhamento/processos/${PROCESSO_ID}`);
  const atalho = page.getByRole('link', { name: 'Publicações', exact: true });
  await expect(atalho).toBeVisible();
  await expect(page.getByRole('link', { name: 'Editar processo' })).toHaveCount(0);

  await atalho.click();

  await expect(page).toHaveURL(new RegExp(`${ROTA}$`));
});

test('quem só publica pela fase age na fase da unidade e só nela', async ({ page }) => {
  await abrir(page, SO_A_DA_FASE);
  const inscricao = fase(page, 'Inscrição');

  await expect(inscricao).toContainText(
    'Unidade responsável: CEPS — Centro de Processos Seletivos',
  );
  await expect(botaoDe(inscricao, 'Publicar Resultado da inscrição')).toBeVisible();
  await expect(botaoDe(inscricao, 'Corrigir Lista da inscrição')).toBeVisible();
  await expect(acoes(page)).toHaveCount(2);
  await expect(botoesDeArquivo(page)).toHaveCount(1);
  await expect(listaDeAtos(page)).toContainText(NOME_DO_EDITAL);
  await expect(botaoDe(page, 'Publicar documento')).toHaveCount(0);
});

const FASES_SEM_ACAO = [
  { onde: 'na fase de outra unidade', regiao: 'Homologação das inscrições', motivo: SEM_PERMISSAO },
  { onde: 'na fase sem unidade responsável', regiao: 'Habilitação', motivo: SEM_UNIDADE },
  { onde: 'na etapa sem fase', regiao: 'Etapas fora de uma fase', motivo: SEM_FASE },
];

for (const { onde, regiao, motivo } of FASES_SEM_ACAO) {
  test(`não oferece ação ${onde}, mesmo a quem tem as duas permissões`, async ({ page }) => {
    await abrir(page, AS_DUAS);

    await expect(fase(page, regiao)).toHaveAccessibleDescription(motivo);
    await expect(fase(page, regiao).getByText(motivo)).toBeVisible();
    await expect(acoes(fase(page, regiao))).toHaveCount(0);
  });
}

test('mostra a unidade responsável só na fase que a informa', async ({ page }) => {
  await abrir(page, SO_A_DA_FASE);

  await expect(fase(page, 'Homologação das inscrições')).toContainText(
    'Unidade responsável: CRCA — Centro de Registro e Controle Acadêmico',
  );
  await expect(fase(page, 'Habilitação')).toBeVisible();
  await expect(fase(page, 'Habilitação')).not.toContainText('Unidade responsável:');
});

test('quem só publica pela fase publica o item dela, com o arquivo pela rota da fase', async ({
  page,
}) => {
  const api = await abrir(page, SO_A_DA_FASE);
  const inscricao = fase(page, 'Inscrição');

  await publicarResultado(page, inscricao);

  await conferirPublicacaoConcluida(page, inscricao);
  expect(api.pedidos).toEqual([expect.objectContaining(PEDIDO_ESPERADO)]);
  expect(api.envios.rotasIniciadas).toEqual([
    expect.stringMatching(/\/fases\/[^/]+\/documentos-a-publicar$/),
  ]);
});

const PEDIDO_ESPERADO = {
  assinante: 'Pró-reitoria de Ensino',
  documentoPrincipalId: idDoDocumentoEnviado(0),
  politicaDeDivulgacaoConfirmada: true,
};

async function conferirPublicacaoConcluida(page: Page, inscricao: Locator): Promise<void> {
  await expect(page.locator('#pub-form')).toBeHidden();
  await expect(botaoDe(inscricao, 'Corrigir Resultado da inscrição')).toBeVisible();
  await expect(botaoDe(inscricao, 'Publicar Resultado da inscrição')).toHaveCount(0);
  await expect(listaDeAtos(page)).toContainText('resultado-publicado-agora.pdf');
}

async function publicarResultado(page: Page, inscricao: Locator): Promise<void> {
  await botaoDe(inscricao, 'Publicar Resultado da inscrição').click();
  await page.locator('#pub-assinante').fill(PEDIDO_ESPERADO.assinante);
  await page.locator('#pub-principal').setInputFiles(arquivoPdf('resultado-ficticio.pdf'));
  await conferirArquivosVerificados(page, 'Documento principal', 1);
  await marcarOpcao(page, page.locator('#pub-politica'));
  await page.locator('button[form="pub-form"]').click();
  await page.locator('dialog[open] [data-testid="confirm-dialog-confirm"]').click();
}

const AVISOS_DE_LISTA_VAZIA = [
  'Não há documentos previstos para mostrar',
  'Aparecem aqui os documentos previstos no edital que você pode consultar.',
  'Não há documentos publicados para mostrar',
  'Aparecem aqui os documentos publicados que você pode consultar, com a data e a hora da publicação.',
];

test('sem documento a mostrar, diz isso nas duas listas', async ({ page }) => {
  const api = new PublicacoesSimuladas(SO_A_DA_FASE);
  api.semDocumentos = true;
  await api.instalar(page);
  await entrarEAbrir(page, ROTA);

  for (const aviso of AVISOS_DE_LISTA_VAZIA)
    await expect(page.getByText(aviso, { exact: true })).toBeVisible();
  await conferirTelaEmCadaLargura(page);
});

for (const leitura of ['produtos-previstos', 'atos'] as const) {
  test(`quem tem inscrição no processo vai ao acesso negado ao ler ${leitura}`, async ({
    page,
  }) => {
    await new PublicacoesSimuladas(SO_A_DA_FASE).instalar(page);
    await recusarPorInscricao(page, leitura, MOTIVO_DA_RECUSA);

    await entrarEAbrir(page, ROTA);

    await expect(page).toHaveURL(/\/acesso-negado$/);
    await expect(page.getByRole('heading', { name: 'Acesso negado' })).toBeVisible();
    await expect(page.getByText(MOTIVO_DA_RECUSA)).toBeVisible();
  });
}

test('em 320 px, o papel e o arquivo do item previsto ficam abaixo do valor anterior', async ({
  page,
}) => {
  await abrir(page, SO_A_DA_FASE);
  await page.setViewportSize({ width: 320, height: 800 });
  const linha = fase(page, 'Inscrição')
    .locator('tbody tr')
    .filter({ hasText: 'Lista da inscrição' });
  const nome = linha.getByText('Lista da inscrição', { exact: true });
  const publicadoEm = linha.getByText(/^Publicado em/);

  const papel = linha.getByText('Resultado Preliminar');
  const arquivo = linha.getByText(nomeDaLista(1));

  // O desenho assenta depois da troca de largura: a medida se repete até valer.
  await expect.poll(() => comecaAbaixo(nome, papel)).toBe(true);
  await expect.poll(() => comecaAbaixo(publicadoEm, arquivo)).toBe(true);
});

const PERFIS = [
  { quem: 'quem só publica pela fase', permissoes: SO_A_DA_FASE },
  { quem: 'quem tem as duas permissões', permissoes: AS_DUAS },
];
const CENARIOS_DE_ACESSIBILIDADE = PERFIS.flatMap((perfil) =>
  (['light', 'contrast'] as const).map((tema) => ({ ...perfil, tema })),
);

for (const { quem, permissoes, tema } of CENARIOS_DE_ACESSIBILIDADE) {
  test(`atende à acessibilidade no tema ${tema} para ${quem}`, async ({ page }) => {
    await instalarPreferencia(page, tema);
    await abrir(page, permissoes);
    await expect(fase(page, 'Inscrição')).toBeVisible();
    await expect(listaDeAtos(page)).toContainText(NOME_DO_EDITAL);
    await expect(page.locator('html')).toHaveAttribute('data-theme', tema);

    await conferirTelaEmCadaLargura(page);
  });
}

async function conferirFocoEmCadaUm(page: Page, alvos: readonly Locator[]): Promise<void> {
  for (const alvo of alvos) {
    await tabularAte(page, alvo);
    await conferirFocoVisivel(page);
  }
}

const voltar = (page: Page) => page.getByRole('link', { name: 'Voltar aos processos' });

test('pelo teclado, quem só publica pela fase volta à lista com foco visível', async ({ page }) => {
  await abrir(page, SO_A_DA_FASE);
  await expect(fase(page, 'Inscrição')).toBeVisible();

  await conferirFocoEmCadaUm(page, [voltar(page)]);
  await expect(voltar(page)).toBeFocused();
});

test('pelo teclado, quem tem as duas permissões chega a cada ação com foco visível', async ({
  page,
}) => {
  await abrir(page, AS_DUAS);
  const inscricao = fase(page, 'Inscrição');

  await conferirFocoEmCadaUm(page, [
    voltar(page),
    botaoDe(page, 'Publicar documento'),
    botaoDe(inscricao, 'Publicar Resultado da inscrição'),
    inscricao.getByRole('button', { name: new RegExp(nomeDaLista(1)) }),
    botaoDe(inscricao, 'Corrigir Lista da inscrição'),
  ]);
  await expect(botaoDe(inscricao, 'Corrigir Lista da inscrição')).toBeFocused();
});
