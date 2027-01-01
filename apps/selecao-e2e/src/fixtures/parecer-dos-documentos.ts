import type {
  BancaDeAvaliacaoDto,
  CadastroDaBancaDto,
  ItemDeConferenciaDto,
  MotivoOferecidoABancaDto,
  ParecerVigenteDto,
  PedidoDeParecerDto,
  SecaoDeDadosDeclaradosDto,
  SituacaoDoCadastro,
} from '@uniplus/shared-data/selecao';
import type { JsonDaApi } from '@uniplus/shared-e2e';
import type { CadastroAbertoSimulado, ItemSimulado } from './cadastro-da-banca';

export const PROCESSO = '00000000-0000-4000-8000-0000000000c1';
export const FASE = '00000000-0000-4000-8000-0000000000c2';
export const ETAPA = '00000000-0000-4000-8000-0000000000c3';
export const BANCA_DE_ANALISE = '00000000-0000-4000-8000-0000000000c4';
export const ID_DO_PRIMEIRO = '00000000-0000-4000-8000-0000000000d1';

export const URL_DA_ANALISE = `/processo-seletivo/${PROCESSO}/fases/${FASE}/etapas/${ETAPA}/bancas/${BANCA_DE_ANALISE}/analise-documental`;
export const URL_DO_CADASTRO = `${URL_DA_ANALISE}/${ID_DO_PRIMEIRO}`;

export const IDENTIDADE = 'Documento de identificação';
export const CONTRACHEQUE = 'Contracheque, Integrante 1';
export const IMPOSTO = 'Declaração de imposto de renda, Integrante 1';

export const MOTIVO_FAVORAVEL = 'A documentação atende ao edital';
export const MOTIVO_ILEGIVEL = 'Documento ilegível';

export const BANCA: JsonDaApi<BancaDeAvaliacaoDto> = {
  faseId: FASE,
  etapaId: ETAPA,
  bancaId: BANCA_DE_ANALISE,
  nome: 'Banca de análise documental',
  podeConduzir: false,
  papel: 'AVALIA_O_MERITO',
  modoDeDeliberacao: 'ATO_INDIVIDUAL',
};

export const ITENS_DA_CONFERENCIA: readonly JsonDaApi<ItemDeConferenciaDto>[] = [
  { chave: 'c1', texto: 'O documento está legível' },
  { chave: 'c2', texto: 'A renda declarada confere' },
];

/** Um cadastro da banca como o servidor simulado o guarda entre um pedido e outro. */
export interface CadastroSimulado {
  readonly id: string;
  situacao: JsonDaApi<SituacaoDoCadastro>;
  meu: boolean;
  versao: number;
  parecer: JsonDaApi<PedidoDeParecerDto> | null;
  /** A justificativa da última devolução; nulo no cadastro nunca devolvido. */
  devolvidoCom: string | null;
}

export function cadastroSimulado(parcial: Partial<CadastroSimulado> = {}): CadastroSimulado {
  return {
    id: ID_DO_PRIMEIRO,
    situacao: 'EM_ANALISE',
    meu: true,
    versao: 1,
    parecer: null,
    devolvidoCom: null,
    ...parcial,
  };
}

export function cadastroDisponivel(): CadastroSimulado {
  return cadastroSimulado({ situacao: 'DISPONIVEL', meu: false });
}

/** Parecer com o contracheque não aceito, registrado por outra pessoa da banca. */
export function cadastroConcluidoDeOutraPessoa(): CadastroSimulado {
  const aceito = { resultado: 'ACEITO' as const, motivoId: null, texto: null, itensDoEdital: [] };
  const recusado = { resultado: 'NAO_ACEITO' as const, motivoId: 'm-ilegivel' };
  const itens = [
    { itemId: 'i1', ...aceito },
    { itemId: 'i2', ...recusado, texto: 'Não se lê o valor.', itensDoEdital: ['9.14'] },
    { itemId: 'i3', ...aceito },
  ];
  const parecer = { motivoFavoravelId: null, textoDoAceite: null, itens, marcacoes: [] };
  return cadastroSimulado({ situacao: 'CONCLUIDA', meu: false, parecer });
}

const CHAMADA = { id: 'chamada-1', numero: 1 };
const MODALIDADE = { codigo: 'LB_EP', nome: 'Escola pública, baixa renda' };

export function naLista(cadastro: CadastroSimulado): JsonDaApi<CadastroDaBancaDto> {
  return {
    avaliacaoId: cadastro.id,
    numeroInscricao: '2027000001',
    nome: 'Pessoa Candidata 1',
    modalidade: MODALIDADE,
    chamada: CHAMADA,
    situacao: cadastro.situacao,
    atribuidaAMim: cadastro.meu,
  };
}

export interface RegrasDaBanca {
  readonly limite: number | null;
  readonly analiseComecaEm: string | null;
  readonly permiteAssumir: boolean;
}

export function resumoDaBanca(
  regras: RegrasDaBanca,
  minhasEmAnalise: number,
  podeConduzir: boolean,
) {
  return {
    minhasEmAnalise,
    podeConduzir,
    modalidades: [MODALIDADE],
    chamadas: [{ ...CHAMADA, ...regras }],
  };
}

interface DocumentoSimulado {
  readonly itemId: string;
  readonly nome: string;
  readonly formato: string;
  readonly integrante: boolean;
}

const ENTREGUE_E_OBRIGATORIO = {
  formularioCodigo: 'F',
  obrigatoria: true,
  dispensada: false,
  indefinida: false,
  soParaConferir: false,
  situacao: { codigo: 'ENTREGUE', rotulo: 'Entregue' },
} as const;

function documento({ itemId, nome, formato, integrante }: DocumentoSimulado): ItemSimulado {
  const arquivo = { arquivoId: `arquivo-${itemId}`, rotulo: 'Arquivo 1', tamanhoBytes: 482_113 };
  const pessoa = { grupoCodigo: 'MEMBROS', ocorrenciaId: 'membro-2', rotulo: 'Integrante 1' };
  return {
    itemId,
    exigencia: { id: `exigencia-${itemId}`, nome },
    ...(integrante ? { pessoa } : {}),
    ...ENTREGUE_E_OBRIGATORIO,
    formatosAceitos: [],
    arquivos: [{ ...arquivo, formato: { codigo: formato, rotulo: formato } }],
  };
}

const DOCUMENTOS: readonly ItemSimulado[] = [
  documento({ itemId: 'i1', nome: IDENTIDADE, formato: 'PDF', integrante: false }),
  documento({ itemId: 'i2', nome: 'Contracheque', formato: 'PDF', integrante: true }),
  documento({
    itemId: 'i3',
    nome: 'Declaração de imposto de renda',
    formato: 'ZIP',
    integrante: true,
  }),
];

function motivo(
  id: string,
  descricao: string,
  sentido: 'FAVORAVEL' | 'DESFAVORAVEL',
): JsonDaApi<MotivoOferecidoABancaDto> {
  return {
    motivoDeDecisaoId: id,
    tipo: { codigo: 'ANALISE_DOCUMENTAL', rotulo: 'Análise documental' },
    codigo: id,
    descricao,
    sentido: { codigo: sentido, rotulo: sentido },
  };
}

const MOTIVOS: readonly JsonDaApi<MotivoOferecidoABancaDto>[] = [
  motivo('m-favoravel', MOTIVO_FAVORAVEL, 'FAVORAVEL'),
  motivo('m-ilegivel', MOTIVO_ILEGIVEL, 'DESFAVORAVEL'),
  motivo('m-periodo', 'Documento fora do período pedido', 'DESFAVORAVEL'),
];

const DADOS: readonly JsonDaApi<SecaoDeDadosDeclaradosDto>[] = [
  {
    formularioCodigo: 'F',
    codigo: 'FAMILIA',
    titulo: 'Composição familiar',
    itens: [],
    grupos: [],
  },
];

type CamposDoParecerLido = Pick<
  JsonDaApi<ParecerVigenteDto>,
  'motivoFavoravelId' | 'textoDoAceite' | 'itens' | 'marcacoes'
>;

/** A API omite os campos sem valor em vez de mandá-los nulos. */
function semNulos(dados: JsonDaApi<PedidoDeParecerDto>): CamposDoParecerLido {
  return JSON.parse(JSON.stringify(dados, (_campo, valor) => valor ?? undefined));
}

function parecerVigente({ parecer }: CadastroSimulado) {
  if (!parecer) return {};
  const recusado = parecer.itens.some((item) => item.resultado === 'NAO_ACEITO');
  return {
    parecerVigente: {
      ...semNulos(parecer),
      parecerId: 'parecer-1',
      numero: 1,
      resultado: recusado ? ('INDEFERIDA' as const) : ('DEFERIDA' as const),
      registradoEm: '2027-02-03T14:20:00Z',
    },
  };
}

/** A consulta traz em cada item a marcação do parecer registrado, como a API. */
function comAsMarcacoes(
  { parecer }: CadastroSimulado,
  itens: readonly JsonDaApi<ItemDeConferenciaDto>[] = ITENS_DA_CONFERENCIA,
): readonly JsonDaApi<ItemDeConferenciaDto>[] {
  return itens.map((item) => {
    const marcada = parecer?.marcacoes.find((marcacao) => marcacao.chave === item.chave);
    return marcada ? { ...item, resposta: marcada.resposta } : item;
  });
}

export interface CondicoesDoCadastro {
  /** A exigência do contracheque declara prazo de emissão e validade. */
  readonly contrachequeComDatas?: boolean;
  /** Quem lê conduz a banca e recebe o que a devolução pede. */
  readonly podeConduzir?: boolean;
  /** A banca decide por votação: a consulta não traz os motivos do parecer. */
  readonly porVotacao?: boolean;
  /** A lista de conferência da banca; sem ela, a lista padrão. */
  readonly itensDeConferencia?: readonly JsonDaApi<ItemDeConferenciaDto>[];
}

export const MOTIVO_DE_OUTRA_PESSOA =
  'O cadastro está com outra pessoa ou voltou para a lista da banca.';

function registroDoParecer({ meu }: CadastroSimulado, porVotacao: boolean) {
  if (porVotacao) return { podeRegistrarParecer: false };
  const codigo = 'uniplus.selecao.avaliacao.nao_atribuida_a_voce';
  const impedimentos = meu ? [] : [{ codigo, mensagem: MOTIVO_DE_OUTRA_PESSOA }];
  return { podeRegistrarParecer: meu, impedimentosDoParecer: impedimentos };
}

function itens(comDatas = false): readonly ItemSimulado[] {
  const datas = { pedeDataDeEmissao: comDatas, pedeDataDeVencimento: comDatas };
  return DOCUMENTOS.map((item) => (item.itemId === 'i2' ? { ...item, ...datas } : item));
}

function acoes(cadastro: CadastroSimulado, condicoes: CondicoesDoCadastro) {
  const { podeConduzir = false, porVotacao = false } = condicoes;
  const registro = registroDoParecer(cadastro, porVotacao);
  if (!podeConduzir) return registro;
  const podeDevolver = cadastro.situacao === 'CONCLUIDA';
  return { ...registro, podeDevolver, impedimentosDaDevolucao: [] };
}

function ultimaDevolucao({ devolvidoCom }: CadastroSimulado) {
  if (devolvidoCom === null) return {};
  const devolvidaEm = '2027-02-04T14:20:00Z';
  return { ultimaDevolucao: { justificativa: devolvidoCom, devolvidaEm } };
}

const CONTEUDO = {
  enviadoEm: '2027-01-30T14:20:00Z',
  dadosDeclarados: DADOS,
  dadosCalculados: [],
  motivosDeDecisao: MOTIVOS,
};

export function aberto(
  cadastro: CadastroSimulado,
  condicoes: CondicoesDoCadastro,
): CadastroAbertoSimulado {
  return {
    ...naLista(cadastro),
    atribuidaA: undefined,
    ...CONTEUDO,
    itens: itens(condicoes.contrachequeComDatas),
    itensDeConferencia: comAsMarcacoes(cadastro, condicoes.itensDeConferencia),
    ...acoes(cadastro, condicoes),
    ...parecerVigente(cadastro),
    ...ultimaDevolucao(cadastro),
  };
}
