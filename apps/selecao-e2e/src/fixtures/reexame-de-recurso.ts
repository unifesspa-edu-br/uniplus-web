import type {
  ItemDoReexameDto,
  PedidoDeReexameDto,
  ReexameAbertoDto,
  ReexameNaListaDto,
} from '@uniplus/shared-data/selecao';
import type { JsonDaApi } from '@uniplus/shared-e2e';
import { MOTIVO_ILEGIVEL, URL_DA_ANALISE } from './parecer-dos-documentos';

export const RECURSO = '00000000-0000-4000-8000-0000000000e1';
export const URL_DO_REEXAME = `${URL_DA_ANALISE}/reexames/${RECURSO}`;
export const INSCRICAO = '2027000007';
export const NOME = 'Leandro Teste';
export const IDENTIDADE_REENVIADA = 'Documento de identificação';
export const CONTRACHEQUE_REENVIADO = 'Contracheque, Marlene';
const CHAMADA = '00000000-0000-4000-8000-0000000000c1';
const MOTIVO = '00000000-0000-4000-8000-0000000000d1';

interface IdsDoDocumento {
  readonly itemId: string;
  readonly exigencia: string;
  readonly arquivo: string;
}

export const DOC_DE_IDENTIDADE: IdsDoDocumento = {
  itemId: '00000000-0000-4000-8000-0000000000f1',
  exigencia: '00000000-0000-4000-8000-0000000000a1',
  arquivo: '00000000-0000-4000-8000-0000000000b1',
};
export const DOC_DO_CONTRACHEQUE: IdsDoDocumento = {
  itemId: '00000000-0000-4000-8000-0000000000f2',
  exigencia: '00000000-0000-4000-8000-0000000000a2',
  arquivo: '00000000-0000-4000-8000-0000000000b2',
};
export const CONCLUIDO_EM = '2027-02-12T14:20:00Z';
export const RECUSA_DO_PARECER = 'A primeira folha não se lê.';

/** O que o recurso diz e o reexame não mostra, mesmo que venha junto na resposta. */
export const CONTEUDO_DO_RECURSO = {
  justificativaDoRecurso: 'Peço que o documento reenviado seja visto de novo.',
  respostaDoRecurso: 'Anexei a versão legível.',
  documentoComplementar: 'Declaração complementar',
} as const;

type Pedido = JsonDaApi<PedidoDeReexameDto>;
type Decisao = NonNullable<Pedido['itens']>[number];
type Item = JsonDaApi<ItemDoReexameDto>;
type Situacao = JsonDaApi<ReexameAbertoDto>['situacao'];

const PENDENTE: Situacao = { codigo: 'PENDENTE', rotulo: 'Pendente' };
const AGUARDANDO: Situacao = {
  codigo: 'AGUARDANDO_VERIFICACAO',
  rotulo: 'Aguardando verificação',
};
const CONCLUIDO: Situacao = { codigo: 'CONCLUIDO', rotulo: 'Concluído' };

const ACEITO = { resultado: 'ACEITO', motivoId: null, texto: null, itensDoEdital: [] } as const;

/** Só o documento de identificação decidido: o contracheque ainda está em verificação. */
export const DECIDIDO_EM_PARTE: Pedido = {
  itens: [{ itemId: DOC_DE_IDENTIDADE.itemId, ...ACEITO }],
};
export const TUDO_DECIDIDO: Pedido = {
  itens: [
    { itemId: DOC_DE_IDENTIDADE.itemId, ...ACEITO },
    { itemId: DOC_DO_CONTRACHEQUE.itemId, ...ACEITO },
  ],
};

const MOTIVO_CITADO = {
  motivoDeDecisaoId: MOTIVO,
  codigo: 'm-ilegivel',
  descricao: MOTIVO_ILEGIVEL,
};

const MOTIVOS: JsonDaApi<ReexameAbertoDto>['motivos'] = [
  {
    ...MOTIVO_CITADO,
    tipo: { codigo: 'ANALISE_DOCUMENTAL', rotulo: 'Análise documental' },
    sentido: { codigo: 'DESFAVORAVEL', rotulo: 'Desfavorável' },
  },
];

const FAMILIAR = { grupoCodigo: 'MEMBROS', ocorrenciaId: 'membro-2', rotulo: 'Marlene' };

function documento(ids: IdsDoDocumento, nome: string, pessoa?: typeof FAMILIAR): Item {
  const arquivo = { arquivoId: ids.arquivo, rotulo: 'Arquivo 1', tamanhoBytes: 482_113 };
  const formato = { codigo: 'PDF', rotulo: 'PDF' } as const;
  return {
    itemId: ids.itemId,
    exigencia: { id: ids.exigencia, nome },
    formularioCodigo: 'F',
    ...(pessoa ? { pessoa } : {}),
    situacao: { codigo: 'ENTREGUE', rotulo: 'Entregue' },
    situacaoDoReexame: { codigo: 'PENDENTE', rotulo: 'Pendente' },
    arquivos: [{ ...arquivo, formato, situacao: { codigo: 'VERIFICADO', rotulo: 'Verificado' } }],
    recusa: { motivo: MOTIVO_CITADO, texto: RECUSA_DO_PARECER, itensDoEdital: ['9.14'] },
  };
}

const DOCUMENTOS: readonly Item[] = [
  documento(DOC_DE_IDENTIDADE, IDENTIDADE_REENVIADA),
  documento(DOC_DO_CONTRACHEQUE, 'Contracheque', FAMILIAR),
];

function decidido(item: Item, decisao: Decisao): Item {
  const { resultado, texto = null, itensDoEdital } = decisao;
  const motivo = resultado === 'NAO_ACEITO' ? MOTIVO_CITADO : null;
  return {
    ...item,
    situacaoDoReexame: { codigo: 'CONCLUIDO', rotulo: 'Concluído' },
    conclusao: { resultado, motivo, texto, itensDoEdital: itensDoEdital ?? [] },
  };
}

function emVerificacao(item: Item): Item {
  const situacao = { codigo: 'EM_VERIFICACAO', rotulo: 'Em verificação' } as const;
  return {
    ...item,
    situacaoDoReexame: { codigo: 'AGUARDANDO_VERIFICACAO', rotulo: 'Aguardando verificação' },
    arquivos: (item.arquivos ?? []).map((arquivo) => ({ ...arquivo, situacao })),
  };
}

function itens(pedido: Pedido | null, contrachequeEmVerificacao: boolean): Item[] {
  return DOCUMENTOS.map((item) => {
    const decisao = pedido?.itens?.find(({ itemId }) => itemId === item.itemId);
    if (decisao) return decidido(item, decisao);
    return contrachequeEmVerificacao && item.itemId === DOC_DO_CONTRACHEQUE.itemId
      ? emVerificacao(item)
      : item;
  });
}

function situacaoDoConjunto(documentos: readonly Item[]): Situacao {
  const codigos = documentos.map((item) => item.situacaoDoReexame.codigo);
  if (codigos.includes('PENDENTE')) return PENDENTE;
  return codigos.includes('AGUARDANDO_VERIFICACAO') ? AGUARDANDO : CONCLUIDO;
}

function fimDoReexame(situacao: Situacao) {
  return {
    situacao,
    ...(situacao.codigo === 'CONCLUIDO' ? { concluidoEm: CONCLUIDO_EM } : {}),
    podeConcluir: situacao.codigo === 'PENDENTE',
  };
}

export function reexameAberto(
  pedido: Pedido | null,
  contrachequeEmVerificacao: boolean,
): JsonDaApi<ReexameAbertoDto> {
  const documentos = itens(pedido, contrachequeEmVerificacao);
  return {
    recursoId: RECURSO,
    numeroInscricao: INSCRICAO,
    nome: NOME,
    ...fimDoReexame(situacaoDoConjunto(documentos)),
    impedimentos: [],
    itens: documentos,
    motivos: MOTIVOS,
  };
}

export function reexameNaLista(aberto: JsonDaApi<ReexameAbertoDto>): JsonDaApi<ReexameNaListaDto> {
  return {
    recursoId: RECURSO,
    numeroInscricao: INSCRICAO,
    nome: NOME,
    chamada: { id: CHAMADA, numero: 1 },
    situacao: aberto.situacao,
    prazoEncerradoEm: '2027-02-10T23:59:00Z',
    documentos: aberto.itens.length,
    concluidoEm: aberto.concluidoEm ?? null,
  };
}
