import type {
  FatoDoCatalogoDto,
  ModeloFormularioView,
  TipoDeCampoCodigo,
} from '@uniplus/shared-data/configuracao';
import type { JsonDaApi } from '@uniplus/shared-e2e';
import { expect, test, type Locator, type Page, type Route } from '@playwright/test';
import { mockarVocabularioDeTiposDeCampo } from '../support/api-do-vocabulario-de-tipos-de-campo';
import { mockConfiguracaoRuntimeConfig } from '../support/runtime-config';

const IDENTIFICADOR = '01960000-0000-7000-0000-0000000000a1';
const INSTRUCAO =
  'Marque os documentos que o candidato pode apresentar. Nesta seção, só estas opções podem ser alteradas.';
const MENSAGEM = 'As opções escolhidas não são aceitas.';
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
  fatoCodigo: 'DOCUMENTO_IDENTIFICACAO',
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
        fatoCodigo: 'NOME',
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

function identificacaoDoFato(documento: boolean) {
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

function protecaoDoFato() {
  return {
    classificacaoProtecao: { codigo: 'INTERNO', rotulo: 'Interno' },
    hipoteseLegal: HIPOTESE_LEGAL,
    finalidadeTratamento: 'Aplicar a regra do certame.',
    protecaoAprovada: true,
    escopo: { codigo: 'CANDIDATO', rotulo: 'Candidato' },
  } as const;
}

function origemDoFato(codigo: string) {
  return {
    pontoResolucao: 'INSCRICAO',
    binding: `CAMPO_FORMULARIO:${codigo}`,
    fonteValores: null,
    ativo: true,
  };
}

function fatoDoCatalogo(documento: boolean): JsonDaApi<FatoDoCatalogoDto> {
  const identificacao = identificacaoDoFato(documento);
  return {
    fato: {
      ...identificacao,
      valoresDominio: documento ? OPCOES.map(([valor]) => valor) : null,
      valoresDominioDeclarados: documento ? valoresDeclarados() : null,
      ...origemDoFato(identificacao.codigo),
      ...protecaoDoFato(),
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

const RECUSA = {
  type: 'about:blank',
  title: 'Requisição inválida',
  status: 422,
  code: 'uniplus.validacao',
  errors: [
    {
      field: 'itens[0].regras.restricoes[0].entradas[0].valores',
      code: 'uniplus.validacao',
      message: MENSAGEM,
    },
  ],
};

async function atenderModelo(route: Route, corpos: unknown[], recusar: boolean): Promise<void> {
  if (route.request().method() === 'OPTIONS') return responder(route, 204);
  if (route.request().method() !== 'PUT') return responder(route, 200, MODELO);
  corpos.push(route.request().postDataJSON());
  return recusar ? responder(route, 422, RECUSA) : responder(route, 204);
}

const RECURSOS_VAZIOS = [
  'tipos-processo',
  'fases-canonicas',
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
  await page.route('**/api/configuracao/fatos-candidato**', (route) =>
    responder(route, 200, [fatoDoCatalogo(false), fatoDoCatalogo(true)]),
  );
}

async function abrirTela(page: Page): Promise<void> {
  await page.goto(`/modelos-formulario/${IDENTIFICADOR}`);
  const secao = page.getByRole('button', { name: '1. Dados básicos' });
  if ((await secao.getAttribute('aria-expanded')) === 'false') {
    await chegarAOpção(page, secao);
    await page.keyboard.press('Enter');
  }
  await expect(secao).toHaveAttribute('aria-expanded', 'true');
  await expect(grupo(page)).toBeVisible();
}

async function preparar(page: Page, recusar = false): Promise<unknown[]> {
  const corpos: unknown[] = [];
  await prepararConsultas(page);
  await page.route(`**/api/configuracao/admin/modelos-formulario/${IDENTIFICADOR}`, (route) =>
    atenderModelo(route, corpos, recusar),
  );
  await abrirTela(page);
  return corpos;
}

const grupo = (page: Page): Locator =>
  page.getByRole('group', { name: 'Opções do documento de identificação' });
const caixa = (page: Page, nome: string): Locator =>
  grupo(page).getByRole('checkbox', { name: nome, exact: true });

async function chegarAOpção(page: Page, destino: Locator): Promise<void> {
  for (let passo = 0; passo < 100; passo += 1) {
    if (await destino.evaluate((elemento) => elemento === document.activeElement)) break;
    await page.keyboard.press('Tab');
  }
  await expect(destino).toBeFocused();
}

async function conferirFocoVisivel(page: Page, opcao: Locator): Promise<void> {
  const indicador = opcao.locator('~ .checkbox__box');
  const sombraSemFoco = await indicador.evaluate(
    (elemento) => getComputedStyle(elemento).boxShadow,
  );
  await chegarAOpção(page, opcao);
  await expect(indicador).not.toHaveCSS('box-shadow', sombraSemFoco);
}

async function deixarTresOpcoes(page: Page): Promise<void> {
  await chegarAOpção(page, caixa(page, OPCOES[0][1]));
  for (const [indice, [, nome]] of OPCOES.entries()) {
    if (indice > 0) await page.keyboard.press('Tab');
    await expect(caixa(page, nome)).toBeFocused();
    if (indice >= 3) {
      await page.keyboard.press('Space');
      await expect(caixa(page, nome)).not.toBeChecked();
    } else {
      await expect(caixa(page, nome)).toBeChecked();
    }
  }
}

async function salvarPeloTeclado(page: Page): Promise<void> {
  const salvar = page.getByRole('button', { name: 'Salvar modelo' });
  for (let passo = 0; passo < 100; passo += 1) {
    if (await salvar.evaluate((elemento) => elemento === document.activeElement)) break;
    await page.keyboard.press('Shift+Tab');
  }
  await expect(salvar).toBeFocused();
  await page.keyboard.press('Enter');
}

const ITEM_ENVIADO = {
  ...DOCUMENTO,
  apresentacao: { ...DOCUMENTO.apresentacao, tipoDeCampo: ESCOLHA_UNICA },
  regras: {
    ...REGRAS,
    obrigatoriedade: { tipo: 'SEMPRE', predicado: null },
    restricoes: [
      {
        tipo: 'OPCOES_PERMITIDAS',
        entradas: [{ quando: null, valores: ['RG', 'CIN', 'CNH'] }],
      },
    ],
  },
};
const CORPO_ESPERADO = {
  descritivo: MODELO.descritivo,
  conteudo: {
    titulo: MODELO.conteudo.titulo,
    paginas: [{ ...PAGINA, tipo: 'SECAO' }],
    itens: [ITEM_ENVIADO],
    termos: [],
    pressupostos: [],
    grupos: [],
    conjuntoDeDocumentos: { documentosExigidos: [], gruposDeDocumentos: [] },
  },
};

function conferirEnvio(corpo: unknown): void {
  expect(corpo).toEqual(CORPO_ESPERADO);
}

async function conferirControlesBasicos(page: Page): Promise<void> {
  const basicos = page.locator('.editor-formulario__basicos');
  await expect(
    basicos.locator('li').first().locator('input, select, textarea, button, a, [tabindex]'),
  ).toHaveCount(0);
  await expect(basicos.locator('input, select, textarea, button, a, [tabindex]')).toHaveCount(8);
}

test.describe('Modelo de formulário — opções do documento', () => {
  test('teclado alcança a primeira opção com foco visível e alterna sua marcação', async ({
    page,
  }) => {
    await preparar(page);
    const primeira = caixa(page, 'RG');
    await conferirFocoVisivel(page, primeira);
    await page.keyboard.press('Space');
    await expect(primeira).not.toBeChecked();
    await page.keyboard.press('Space');
    await expect(primeira).toBeChecked();
    await conferirControlesBasicos(page);
  });

  test('leitor de tela encontra o grupo, a instrução e as oito opções marcadas', async ({
    page,
  }) => {
    await preparar(page);
    await expect(grupo(page)).toHaveAccessibleDescription(INSTRUCAO);
    for (const [, nome] of OPCOES) await expect(caixa(page, nome)).toBeChecked();
  });

  test('envia somente o documento e a página lida ao salvar pelo teclado', async ({ page }) => {
    const corpos = await preparar(page);
    await deixarTresOpcoes(page);
    await salvarPeloTeclado(page);
    await expect.poll(() => corpos.length).toBe(1);
    conferirEnvio(corpos[0]);
  });

  test('recusa associa a mensagem ao grupo e preserva a escolha', async ({ page }) => {
    await preparar(page, true);
    await deixarTresOpcoes(page);
    await salvarPeloTeclado(page);
    await expect(grupo(page).getByText(MENSAGEM)).toBeVisible();
    await expect(grupo(page)).toHaveAccessibleDescription(`${INSTRUCAO} ${MENSAGEM}`);
    for (const [, nome] of OPCOES)
      await expect(caixa(page, nome)).toHaveAttribute('aria-invalid', 'true');
    for (const [, nome] of OPCOES.slice(0, 3)) await expect(caixa(page, nome)).toBeChecked();
    for (const [, nome] of OPCOES.slice(3)) await expect(caixa(page, nome)).not.toBeChecked();
  });
});
