import type { Page, Route } from '@playwright/test';
import type { JsonDaApi } from '@uniplus/shared-e2e';
import type { DocumentoDoResultadoDto } from '@uniplus/shared-data/selecao';

import { CONFERENCIA_DA_CHAMADA } from '../fixtures/resultado-preliminar';
import { abrirComoQuemPublica, CHAMADA } from './api-do-resultado-preliminar';
import { CORS, problema, recusar } from './api-da-unidade-da-fase';

/** A lista da chamada simulada: o fechamento, a geração e o arquivo. */

type Lista = JsonDaApi<DocumentoDoResultadoDto>;

export const ARQUIVO_DA_LISTA = 'lista-da-chamada.pdf';
const ENDERECO_DO_ARQUIVO = `https://armazenamento.invalid/${ARQUIVO_DA_LISTA}`;
const DOCUMENTOS = /\/resultado-preliminar\/documentos-do-resultado$/;
const DOCUMENTO = /\/resultado-preliminar\/documentos-do-resultado\/lista-1$/;
const ACESSO = /\/documentos-do-resultado\/lista-1\/arquivos\/arquivo-1\/acesso$/;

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

const documento = (situacao: Lista['situacao']): Lista => ({
  id: 'lista-1',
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
}

export interface PedidosDaLista {
  /** A `Idempotency-Key` de cada pedido de fechamento, na ordem. */
  readonly chaves: string[];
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
  estado.lista = EM_GERACAO;
  return responderComo(route, EM_GERACAO, 202);
}

async function simularArquivo(page: Page): Promise<void> {
  await page.route(ACESSO, (route) =>
    responderComo(route, { url: ENDERECO_DO_ARQUIVO, expiraEm: '2027-02-06T12:20:00Z' }),
  );
  await page.route(ENDERECO_DO_ARQUIVO, (route) =>
    route.fulfill({
      contentType: 'application/pdf',
      headers: { 'content-disposition': `attachment; filename="${ARQUIVO_DA_LISTA}"` },
      body: '%PDF-1.4',
    }),
  );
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
    lista: estado.lista,
    contaPodeAbrirArquivos: cenario.contaPodeAbrirArquivos ?? true,
    impedimentos: cenario.impedimentos ?? [],
  });
}

/** Abre a conferência da chamada com a lista como o cenário a descreve. */
export async function abrirConferenciaComLista(
  page: Page,
  cenario: CenarioDaLista = {},
): Promise<PedidosDaLista> {
  const estado: Estado = { chaves: [], lista: cenario.lista ?? null };
  await abrirComoQuemPublica(page, CHAMADA, { conferencia: conferenciaCom(estado, cenario) });
  await simularGeracao(page, estado, cenario);
  await simularArquivo(page);
  return estado;
}
