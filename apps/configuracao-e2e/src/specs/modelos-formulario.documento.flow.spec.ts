import type {
  DadoDoCatalogoDto,
  ModeloFormularioView,
  TipoDeCampoCodigo,
} from '@uniplus/shared-data/configuracao';
import type { JsonDaApi } from '@uniplus/shared-e2e';
import { expect, test, type Page, type Route } from '@playwright/test';
import { mockarVocabularioDeTiposDeCampo } from '../support/api-do-vocabulario-de-tipos-de-campo';
import { mockConfiguracaoRuntimeConfig } from '../support/runtime-config';

const IDENTIFICADOR = '01960000-0000-7000-0000-0000000000a1';
const CABECALHOS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'access-control-allow-headers': 'authorization, content-type, accept, idempotency-key',
};
const OPCOES = [
  ['RG', 'RG'],
  ['CIN', 'CIN'],
  ['CNH', 'CNH'],
  ['CARTEIRA_DE_TRABALHO', 'Carteira de trabalho'],
  ['CARTEIRA_DE_CONSELHO_PROFISSIONAL', 'Carteira profissional emitida por conselho'],
  ['PASSAPORTE', 'Passaporte'],
  ['IDENTIDADE_FUNCIONAL', 'Carteira de identificação funcional'],
  ['IDENTIDADE_MILITAR', 'Identidade militar'],
] as const;
const ESCOLHA_UNICA: `${TipoDeCampoCodigo}` = 'ESCOLHA_UNICA';
const PAGINA = {
  codigo: 'DADOS_BASICOS',
  ordem: 0,
  tipo: { codigo: 'SECAO', rotulo: 'Seção' },
  bloco: null,
  apresentacao: { titulo: 'Dados básicos', descricao: null, aviso: null },
  exibicao: null,
} as const;
const REGRAS = {
  exibicao: null,
  obrigatoriedade: { tipo: { codigo: 'SEMPRE', rotulo: 'Sempre obrigatório' }, predicado: null },
  restricoes: [],
  impedimento: null,
} as const;
const DOCUMENTO = {
  dadoCodigo: 'DOCUMENTO_IDENTIFICACAO',
  ordem: 1,
  paginaCodigo: 'DADOS_BASICOS',
  apresentacao: {
    rotulo: 'Documento de identificação',
    tipoDeCampo: { codigo: ESCOLHA_UNICA, rotulo: 'Escolha única' },
    ajuda: null,
    pedirConfirmacao: false,
  },
  regras: REGRAS,
} as const;
const MODELO = {
  id: IDENTIFICADOR,
  codigo: 'INSCRICAO',
  declaracao: { serveAFaseDeInscricao: true, obrigatorio: true },
  descritivo: { nome: 'Inscrição', descricao: null, tipoProcessoCodigo: null },
  ativo: true,
  conteudo: {
    titulo: 'Inscrição',
    paginas: [PAGINA],
    itens: [
      {
        ...DOCUMENTO,
        dadoCodigo: 'NOME',
        ordem: 0,
        apresentacao: {
          ...DOCUMENTO.apresentacao,
          rotulo: 'Nome',
          tipoDeCampo: { codigo: 'TEXTO', rotulo: 'Texto' },
        },
      },
      DOCUMENTO,
    ],
    termos: [],
    pressupostos: [],
    grupos: [],
    conjuntoDeDocumentos: { documentosExigidos: [], gruposDeDocumentos: [] },
  },
} satisfies JsonDaApi<ModeloFormularioView>;

const HIPOTESE_LEGAL = {
  codigo: 'EXECUCAO_POLITICAS_PUBLICAS',
  rotulo: 'Execução de políticas públicas',
} as const;

function valoresDeclarados() {
  return OPCOES.map(([codigo, descricao], ordem) => ({ codigo, descricao, ordem, ativo: true }));
}

function identificacaoDoDado(documento: boolean) {
  const codigo = documento ? 'DOCUMENTO_IDENTIFICACAO' : 'NOME';
  return {
    id: codigo,
    codigo,
    nome: documento ? 'Documento de identificação' : 'Nome',
    descricao: 'Dado do candidato.',
    dominio: documento
      ? ({ codigo: 'OPCAO', rotulo: 'Opção' } as const)
      : ({ codigo: 'TEXTO', rotulo: 'Texto' } as const),
    origem: { codigo: 'DECLARADO', rotulo: 'Declarado' },
    cardinalidade: { codigo: 'VALOR_UNICO', rotulo: 'Um valor' },
  } as const;
}

function protecaoDoDado() {
  return {
    classificacaoProtecao: { codigo: 'INTERNO', rotulo: 'Interno' },
    hipoteseLegal: HIPOTESE_LEGAL,
    finalidadeTratamento: 'Aplicar a regra do certame.',
    protecaoAprovada: true,
    dependencias: [],
    escopo: { codigo: 'CANDIDATO', rotulo: 'Candidato' },
  } as const;
}

function origemDoDado(codigo: string) {
  return {
    pontoResolucao: 'INSCRICAO',
    binding: `CAMPO_FORMULARIO:${codigo}`,
    fonteValores: null,
    ativo: true,
  };
}

function dadoDoCatalogo(documento: boolean): JsonDaApi<DadoDoCatalogoDto> {
  const identificacao = identificacaoDoDado(documento);
  return {
    dado: {
      ...identificacao,
      valoresDominio: documento ? OPCOES.map(([valor]) => valor) : null,
      valoresDominioDeclarados: documento ? valoresDeclarados() : null,
      ...origemDoDado(identificacao.codigo),
      ...protecaoDoDado(),
    },
    operadoresAdmitidos: documento ? [{ codigo: 'IGUAL', rotulo: 'é' }] : [],
  };
}

async function responder(route: Route, status: number, corpo?: unknown): Promise<void> {
  await route.fulfill({
    status,
    headers: CABECALHOS,
    ...(corpo === undefined
      ? {}
      : {
          contentType: status >= 400 ? 'application/problem+json' : 'application/json',
          body: JSON.stringify(corpo),
        }),
  });
}

async function atenderModelo(route: Route, corpos: unknown[]): Promise<void> {
  if (route.request().method() === 'OPTIONS') return responder(route, 204);
  if (route.request().method() !== 'PUT') return responder(route, 200, MODELO);
  const corpo = route.request().postDataJSON();
  corpos.push(corpo);
  return responder(route, 204);
}

const RECURSOS_VAZIOS = [
  'tipos-processo',
  'tipos-de-fase',
  'tipos-documento',
  'termos-consentimento',
  'vocabularios/tipos-restricao-valor',
];

async function prepararConsultas(page: Page): Promise<void> {
  await mockConfiguracaoRuntimeConfig(page);
  await mockarVocabularioDeTiposDeCampo(page);
  for (const recurso of RECURSOS_VAZIOS) {
    await page.route(`**/api/configuracao/${recurso}**`, (route) => responder(route, 200, []));
  }
  await page.route('**/api/configuracao/dados-candidato**', (route) =>
    responder(route, 200, [dadoDoCatalogo(false), dadoDoCatalogo(true)]),
  );
}

async function abrirModelo(page: Page, corpos: unknown[]): Promise<void> {
  await prepararConsultas(page);
  await page.route(`**/api/configuracao/admin/modelos-formulario/${IDENTIFICADOR}`, (route) =>
    atenderModelo(route, corpos),
  );
  await page.goto(`/modelos-formulario/${IDENTIFICADOR}`);
  const secao = page.getByRole('button', { name: '1. Dados básicos' });
  if ((await secao.getAttribute('aria-expanded')) === 'false') await secao.click();
}

async function salvarModelo(page: Page): Promise<number> {
  const resposta = page.waitForResponse(
    (r) => r.request().method() === 'PUT' && r.url().includes(IDENTIFICADOR),
  );
  await page.getByRole('button', { name: 'Salvar' }).click();
  return (await resposta).status();
}

test('documento fixo é apresentado como lista e omitido da gravação', async ({ page }) => {
  const corpos: { conteudo: { itens: unknown[]; paginas: unknown[] } }[] = [];
  await abrirModelo(page, corpos);
  const lista = page.getByRole('list', { name: 'Documentos de identificação aceitos' });
  await expect(lista.getByRole('listitem')).toHaveText(['RG', 'CIN']);
  await expect(page.locator('insc-opcoes-do-documento input')).toHaveCount(0);
  await expect(page.getByText(/única para todos os processos/)).toBeVisible();
  expect(await salvarModelo(page)).toBe(204);
  await expect.poll(() => corpos.length).toBe(1);
  expect(corpos[0].conteudo.itens).toEqual([]);
  expect(corpos[0].conteudo.paginas).toEqual([]);
});
