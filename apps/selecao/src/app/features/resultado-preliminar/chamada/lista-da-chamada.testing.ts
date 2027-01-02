import {
  SituacaoDoDocumentoDoResultadoCodigo,
  type ConferenciaDoResultadoPreliminar,
  type DocumentoDoResultadoDto,
} from '@uniplus/shared-data/selecao';

import {
  CAMPOS,
  CAMPOS_DIVULGAVEIS,
  CONFERENCIA,
  ENDERECO_DA_CHAMADA,
  PESSOAS,
  PREVISTOS,
  abrirResultadoPreliminar,
  conferencia,
  pessoaDoResultado,
  type TelaDoResultado,
} from '../resultado-preliminar.testing';

export const DOCUMENTOS = `${CONFERENCIA}/documentos-do-resultado`;
export const DOCUMENTO = `${DOCUMENTOS}/lista-1`;

const { EM_GERACAO, PRONTO, FALHOU, DESCARTADO, SUBSTITUIDO } =
  SituacaoDoDocumentoDoResultadoCodigo;
const ROTULOS = {
  [EM_GERACAO]: 'Em geração',
  [PRONTO]: 'Pronto',
  [FALHOU]: 'Não foi possível gerar',
  [DESCARTADO]: 'Os dados mudaram durante a geração',
  [SUBSTITUIDO]: 'Substituído',
};

export const PRONTA = PRONTO;

type Arquivo = DocumentoDoResultadoDto['arquivos'][number];

export const ARQUIVO_DA_LISTA: Arquivo = {
  id: 'arquivo-1',
  nome: 'lista-da-chamada.pdf',
  anexo: { codigo: 'CLASSIFICACAO' as Arquivo['anexo']['codigo'], rotulo: 'Lista da habilitação' },
  parte: 1,
  totalDePartes: 1,
  tamanhoEmBytes: 2048,
  formato: { codigo: 'PDF' as Arquivo['formato']['codigo'], rotulo: 'PDF' },
  assinado: null,
  assinadoConfirmado: null,
  colunas: [],
};

const PEDIDO_DA_LISTA = {
  id: 'lista-1',
  calculoId: null,
  falha: null,
  pedidoEm: '2027-02-06T12:00:00Z',
  geradoEm: null,
  contaPodeAbrirArquivos: true,
  assinantes: [],
};

export function lista(
  codigo: keyof typeof ROTULOS,
  extra: Partial<DocumentoDoResultadoDto> = {},
): DocumentoDoResultadoDto {
  const situacao = { codigo, rotulo: ROTULOS[codigo] };
  const arquivos = codigo === PRONTO ? [ARQUIVO_DA_LISTA] : [];
  return { ...PEDIDO_DA_LISTA, situacao, arquivos, ...extra };
}

/** A conferência como a API a devolve a quem pode abrir os arquivos. */
export function comLista(
  documento: DocumentoDoResultadoDto | null,
  extra: Partial<ConferenciaDoResultadoPreliminar> = {},
): ConferenciaDoResultadoPreliminar {
  return conferencia({ contaPodeAbrirArquivos: true, lista: documento, ...extra });
}

export async function abrirConferencia(
  resposta: ConferenciaDoResultadoPreliminar = comLista(null),
): Promise<TelaDoResultado> {
  const tela = await abrirResultadoPreliminar(ENDERECO_DA_CHAMADA);
  await tela.responder(PREVISTOS, { nomeDoProcesso: 'Processo seletivo 2027', fases: [] });
  await tela.responder(CONFERENCIA, resposta);
  await tela.responder(CAMPOS, CAMPOS_DIVULGAVEIS);
  await tela.responder(PESSOAS, [pessoaDoResultado()]);
  return tela;
}

export const tituloDaLista = () => document.getElementById('resultado-documento-titulo');
export const andamento = (tela: TelaDoResultado) =>
  tela.raiz().querySelector('#resultado-documento-andamento')?.textContent?.trim();
export const areaDaConferencia = (tela: TelaDoResultado) =>
  tela.raiz().querySelector('section[aria-label="Conferência da chamada"]');
