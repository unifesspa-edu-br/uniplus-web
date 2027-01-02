import type { Page, Route } from '@playwright/test';
import type { JsonDaApi } from '@uniplus/shared-e2e';
import type { DocumentoDoResultadoDto } from '@uniplus/shared-data/selecao';

import { CONFERENCIA_DA_CHAMADA } from '../fixtures/resultado-preliminar';
import { abrirComoQuemPublica, CHAMADA } from './api-do-resultado-preliminar';
import { CORS, problema, recusar } from './api-da-unidade-da-fase';
import { AssinadosSimulados } from './envio-dos-assinados';

/** A lista da chamada simulada: o fechamento, a geração, o arquivo e o assinado. */

type Lista = JsonDaApi<DocumentoDoResultadoDto>;

export const ARQUIVO_DA_LISTA = 'lista-da-chamada.pdf';
const ENDERECO_DO_ARQUIVO = `https://armazenamento.invalid/${ARQUIVO_DA_LISTA}`;
const DOCUMENTOS = /\/resultado-preliminar\/documentos-do-resultado$/;
const DOCUMENTO = /\/resultado-preliminar\/documentos-do-resultado\/lista-1$/;
const ACESSO = /\/documentos-do-resultado\/lista-1\/arquivos\/arquivo-1\/acesso$/;
/** A lista que abre com a tela e a que o novo fechamento gera. */
const CAMINHO_DA_LISTA = '/resultado-preliminar/documentos-do-resultado/lista-[12]';
const ACESSO_DO_ASSINADO = /\/arquivos\/arquivo-1\/assinado\/([^/]+)\/acesso$/;
const ASSINADO = 'lista-da-chamada-assinada.pdf';
const ENDERECO_DO_ASSINADO = `https://armazenamento.invalid/${ASSINADO}`;

const ARQUIVO: Lista['arquivos'][number] = {
  id: 'arquivo-1',
  nome: ARQUIVO_DA_LISTA,
  anexo: { codigo: 'CLASSIFICACAO', rotulo: 'Lista da habilitação' },
  parte: 1,
  totalDePartes: 1,
  tamanhoEmBytes: 2048,
  formato: { codigo: 'PDF', rotulo: 'PDF' },
  assinado: null,
  assinadoConfirmado: null,
  colunas: [],
};

const documento = (situacao: Lista['situacao'], id = 'lista-1'): Lista => ({
  id,
  calculoId: null,
  situacao,
  falha: null,
  pedidoEm: '2027-02-06T12:00:00Z',
  geradoEm: null,
  contaPodeAbrirArquivos: true,
  arquivos: situacao.codigo === 'PRONTO' ? [ARQUIVO] : [],
  assinantes: [],
});

const EM_GERACAO = documento({ codigo: 'EM_GERACAO', rotulo: 'Em geração' });
export const LISTA_PRONTA = documento({ codigo: 'PRONTO', rotulo: 'Pronto' });
const LISTA_NOVA = documento(LISTA_PRONTA.situacao, 'lista-2');

export const LISTA_VELHA = {
  codigo: 'uniplus.selecao.documento_do_resultado.documento_desatualizado',
  mensagem: 'As avaliações mudaram depois do fechamento da lista.',
};

export const RECUSAS_DO_FECHAMENTO = [
  {
    code: 'uniplus.selecao.resultado_da_chamada.avaliacao_pendente',
    message: 'Há 2 avaliações pendentes.',
  },
  {
    code: 'uniplus.selecao.resultado_da_chamada.encaminhamento_pendente',
    message: 'Há 1 pessoa sem banca.',
  },
];

export interface CenarioDaLista {
  readonly lista?: Lista;
  readonly impedimentos?: readonly object[];
  readonly contaPodeAbrirArquivos?: boolean;
  /** Como a API responde ao pedido de fechamento. */
  readonly fechamento?: 'aceita' | 'recusa' | 'sem-resposta';
  /** A lista já tem um assinado confirmado quando a tela abre. */
  readonly jaAssinada?: boolean;
}

export interface PedidosDaLista {
  /** A `Idempotency-Key` de cada pedido de fechamento, na ordem. */
  readonly chaves: string[];
  readonly assinados: AssinadosSimulados;
  /** O identificador de cada assinado aberto, na ordem. */
  readonly abertos: string[];
}

interface Estado extends PedidosDaLista {
  lista: Lista | null;
}

async function responderComo(route: Route, json: unknown, status = 200): Promise<void> {
  if (route.request().method() === 'OPTIONS') {
    await route.fulfill({ status: 204, headers: CORS });
    return;
  }
  await route.fulfill({ status, headers: CORS, json });
}

async function atenderFechamento(route: Route, estado: Estado, cenario: CenarioDaLista) {
  if (route.request().method() === 'OPTIONS') return responderComo(route, null);
  estado.chaves.push(route.request().headers()['idempotency-key']);
  if (cenario.fechamento === 'sem-resposta') return route.abort('connectionrefused');
  if (cenario.fechamento === 'recusa') {
    const { code } = RECUSAS_DO_FECHAMENTO[0];
    const recusa = problema(422, code, 'A lista não pode ser fechada', RECUSAS_DO_FECHAMENTO);
    return recusar(route, recusa);
  }
  // Fechar de novo devolve outra lista, já pronta.
  estado.lista = estado.lista ? LISTA_NOVA : EM_GERACAO;
  return responderComo(route, estado.lista, 202);
}

async function simularDownload(page: Page, endereco: string, nome: string): Promise<void> {
  await page.route(endereco, (route) =>
    route.fulfill({
      contentType: 'application/pdf',
      headers: { 'content-disposition': `attachment; filename="${nome}"` },
      body: '%PDF-1.4',
    }),
  );
}

const acessoA = (url: string) => ({ url, expiraEm: '2027-02-06T12:20:00Z' });

async function simularArquivo(page: Page): Promise<void> {
  await page.route(ACESSO, (route) => responderComo(route, acessoA(ENDERECO_DO_ARQUIVO)));
  await simularDownload(page, ENDERECO_DO_ARQUIVO, ARQUIVO_DA_LISTA);
}

function atenderAcessoDoAssinado(route: Route, abertos: string[]) {
  const id = ACESSO_DO_ASSINADO.exec(route.request().url())?.[1];
  if (route.request().method() === 'GET' && id) abertos.push(id);
  return responderComo(route, acessoA(ENDERECO_DO_ASSINADO));
}

async function simularAssinados(page: Page, estado: Estado, cenario: CenarioDaLista) {
  // Só a lista que já abre pronta: a outra ainda passa pela geração simulada.
  if (cenario.lista) await estado.assinados.instalar(page);
  await page.route(ACESSO_DO_ASSINADO, (route) => atenderAcessoDoAssinado(route, estado.abertos));
  await simularDownload(page, ENDERECO_DO_ASSINADO, ASSINADO);
}

function novoEstado(cenario: CenarioDaLista): Estado {
  const contaPodeAbrirArquivos = cenario.contaPodeAbrirArquivos ?? true;
  const assinados = new AssinadosSimulados({
    caminho: CAMINHO_DA_LISTA,
    base: () => ({ ...(estado.lista ?? LISTA_PRONTA), contaPodeAbrirArquivos }),
  });
  if (cenario.jaAssinada) assinados.jaConfirmado(ARQUIVO.parte);
  const estado: Estado = { chaves: [], abertos: [], assinados, lista: cenario.lista ?? null };
  return estado;
}

async function simularGeracao(page: Page, estado: Estado, cenario: CenarioDaLista) {
  await page.route(DOCUMENTOS, (route) => atenderFechamento(route, estado, cenario));
  await page.route(DOCUMENTO, (route) => {
    if (route.request().method() === 'GET') estado.lista = LISTA_PRONTA;
    return responderComo(route, LISTA_PRONTA);
  });
}

/** A conferência é lida a cada pedido: traz a lista como ela está no momento. */
function conferenciaCom(estado: Estado, cenario: CenarioDaLista) {
  return () => ({
    ...CONFERENCIA_DA_CHAMADA,
    lista: cenario.lista ? estado.assinados.consultar() : estado.lista,
    contaPodeAbrirArquivos: cenario.contaPodeAbrirArquivos ?? true,
    impedimentos: cenario.impedimentos ?? [],
  });
}

/** Abre a conferência da chamada com a lista como o cenário a descreve. */
export async function abrirConferenciaComLista(
  page: Page,
  cenario: CenarioDaLista = {},
): Promise<PedidosDaLista> {
  const estado = novoEstado(cenario);
  const antesDeAbrir = async () => {
    await simularGeracao(page, estado, cenario);
    await simularArquivo(page);
    await simularAssinados(page, estado, cenario);
  };
  const conferencia = conferenciaCom(estado, cenario);
  await abrirComoQuemPublica(page, CHAMADA, { conferencia, antesDeAbrir });
  return estado;
}
