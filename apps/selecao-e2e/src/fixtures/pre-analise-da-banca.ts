import type {
  BancaDeAvaliacaoDto,
  ArquivoDoDocumentoDto,
  CadastroAbertoDto,
  CadastroDaBancaDto,
  DadoDeclaradoDto,
  ItemDeConferenciaDto,
  ItemDoCadastroDto,
  SecaoDeDadosDeclaradosDto,
  MotivoDaPreAnaliseDto,
  ParecerPreliminarDoRascunhoDto,
  ParecerPreliminarDto,
  PedidoDeReenvioFeitoDto,
  PedidoNoRascunhoDto,
  RespostaDaConferencia,
  SituacaoDoCadastro,
} from '@uniplus/shared-data/selecao';
import type { JsonDaApi } from '@uniplus/shared-e2e';

import { numeroDaInscricao } from './lista-da-banca';

export const PROCESSO = '00000000-0000-4000-8000-0000000000a1';
export const FASE = '00000000-0000-4000-8000-0000000000a2';
export const ETAPA = '00000000-0000-4000-8000-0000000000a3';
export const BANCA_DA_PRE_ANALISE = '00000000-0000-4000-8000-0000000000a4';
export const ID_DA_TATIANA = '00000000-0000-4000-8000-0000000000b1';
export const ID_DO_SEGUNDO = '00000000-0000-4000-8000-0000000000b2';

export const URL_DA_LISTA = `/processo-seletivo/${PROCESSO}/fases/${FASE}/etapas/${ETAPA}/bancas/${BANCA_DA_PRE_ANALISE}/pre-analise`;
export const URL_DA_TATIANA = `${URL_DA_LISTA}/${ID_DA_TATIANA}`;

export const FIM_DO_PRAZO = '2027-02-05T15:00:00Z';
export const FORMULARIO = 'HABILITACAO';
export const PRAZO_EM_BELEM = /05\/02\/2027\D+12:00, horário de Belém/;
export const PRAZO_ENCERRADO = 'uniplus.selecao.pre_analise.prazo_encerrado';
export const MENSAGEM_DO_PRAZO = 'O prazo do formulário já terminou.';

export const ILEGIVEL: JsonDaApi<MotivoDaPreAnaliseDto> = {
  motivoId: 'm1',
  codigo: 'ILEGIVEL',
  descricao: 'Documento ilegível',
};
export const INCOMPLETO: JsonDaApi<MotivoDaPreAnaliseDto> = {
  motivoId: 'm2',
  codigo: 'INCOMPLETO',
  descricao: 'Documento incompleto',
};

export const BANCA: JsonDaApi<BancaDeAvaliacaoDto> = {
  faseId: FASE,
  etapaId: ETAPA,
  bancaId: BANCA_DA_PRE_ANALISE,
  nome: 'Banca de pré-análise',
  podeConduzir: false,
  papel: 'CONFERE_E_PEDE_REENVIO',
  modoDeDeliberacao: 'ATO_INDIVIDUAL',
};

export const ITENS_DA_LISTA: readonly ItemDeConferenciaDto[] = [
  { chave: 'c1', texto: 'O documento está legível' },
  { chave: 'c2', texto: 'A renda declarada confere' },
  { chave: 'c3', texto: 'O documento é do mês pedido' },
];

/** Um cadastro da banca como o servidor simulado o guarda entre um pedido e outro. */
export interface CadastroSimulado {
  readonly id: string;
  readonly modalidade: string;
  situacao: JsonDaApi<SituacaoDoCadastro>;
  meu: boolean;
  respostas: Record<string, JsonDaApi<RespostaDaConferencia>>;
  versaoDasMarcacoes: number;
  versaoDoCadastro: number;
  /** Os pedidos em preparo, que a conclusão entrega. */
  pedidosNoRascunho: JsonDaApi<PedidoNoRascunhoDto>[];
  parecerNoRascunho: JsonDaApi<ParecerPreliminarDoRascunhoDto> | null;
  pareceres: JsonDaApi<ParecerPreliminarDto>[];
  /** Os pedidos entregues de cada documento ou dado, pelo identificador dele. */
  pedidos: Record<string, JsonDaApi<PedidoDeReenvioFeitoDto>[]>;
  reenvioParaRever: boolean;
}

/** Nada preparado: como o cadastro começa e como a conclusão o deixa. */
export function rascunhoVazio() {
  return { versaoDasMarcacoes: 0, pedidosNoRascunho: [], parecerNoRascunho: null };
}

export function cadastroSimulado(parcial: Partial<CadastroSimulado> = {}): CadastroSimulado {
  return {
    id: ID_DA_TATIANA,
    modalidade: 'Ampla concorrência',
    situacao: 'EM_ANALISE',
    meu: true,
    respostas: {},
    versaoDoCadastro: 1,
    ...rascunhoVazio(),
    pareceres: [],
    pedidos: {},
    reenvioParaRever: false,
    ...parcial,
  };
}

export function cadastroDisponivel(): CadastroSimulado {
  return cadastroSimulado({
    id: ID_DO_SEGUNDO,
    modalidade: 'Escola pública',
    situacao: 'DISPONIVEL',
    meu: false,
  });
}

/** Concluído com pedido sobre o contracheque, que a pessoa candidata já reenviou. */
export function cadastroComReenvio(): CadastroSimulado {
  const pedido: JsonDaApi<PedidoDeReenvioFeitoDto> = {
    itemDoPedidoId: 'p1',
    motivo: ILEGIVEL,
    explicacao: 'O arquivo está ilegível.',
    pedidoEm: '2027-02-01T12:00:00Z',
    situacao: { codigo: 'ALTERADO_NO_FORMULARIO', rotulo: 'Alterado no formulário' },
  };
  return cadastroSimulado({
    situacao: 'CONCLUIDA',
    pedidos: { x1: [pedido] },
    reenvioParaRever: true,
    respostas: { c1: 'NAO_ATENDIDO', c2: 'ATENDIDO', c3: 'ATENDIDO' },
  });
}

export function naLista(cadastro: CadastroSimulado): JsonDaApi<CadastroDaBancaDto> {
  const ordem = cadastro.id === ID_DA_TATIANA ? 1 : 2;
  return {
    avaliacaoId: cadastro.id,
    numeroInscricao: numeroDaInscricao(ordem),
    nome: `Pessoa Candidata ${ordem}`,
    modalidade: { codigo: 'AC', nome: cadastro.modalidade },
    chamada: { id: 'c1', numero: 1 },
    situacao: cadastro.situacao,
    atribuidaAMim: cadastro.meu,
    temReenvioParaRever: cadastro.reenvioParaRever,
  };
}

function prazoDoFormulario(prazoEncerrado: boolean) {
  const formulario = { formularioCodigo: FORMULARIO, titulo: 'Habilitação' };
  return { ...formulario, fimDoPrazo: FIM_DO_PRAZO, prazoEncerrado };
}

function impedimentosDe(cadastro: CadastroSimulado, prazoEncerrado: boolean) {
  const prazo = prazoEncerrado ? [{ codigo: PRAZO_ENCERRADO, mensagem: MENSAGEM_DO_PRAZO }] : [];
  const concluida = cadastro.situacao === 'CONCLUIDA';
  return {
    podeConcluir: !concluida,
    impedimentosDaConclusao: [],
    podeReabrir: concluida && cadastro.reenvioParaRever && !prazoEncerrado,
    impedimentosDaReabertura: prazo,
  };
}

function preAnaliseDe(cadastro: CadastroSimulado, prazoEncerrado: boolean) {
  const concluida = cadastro.situacao === 'CONCLUIDA';
  return {
    formularios: [prazoDoFormulario(prazoEncerrado)],
    motivos: [ILEGIVEL, INCOMPLETO],
    ...(concluida ? { concluidaEm: '2027-02-01T13:00:00Z' } : {}),
    temReenvioParaRever: cadastro.reenvioParaRever,
    ...impedimentosDe(cadastro, prazoEncerrado),
  };
}

function arquivoVigente(reenviado: boolean): JsonDaApi<ArquivoDoDocumentoDto> {
  return {
    arquivoId: reenviado ? 'arquivo-novo' : 'arquivo-antigo',
    rotulo: reenviado ? 'Arquivo reenviado' : 'Arquivo 1',
    formato: { codigo: 'PDF', rotulo: 'PDF' },
    tamanhoBytes: 482_113,
  };
}

function contracheque(cadastro: CadastroSimulado): JsonDaApi<ItemDoCadastroDto> {
  return {
    itemId: 'i1',
    exigencia: { id: 'x1', nome: 'Contracheque' },
    formatosAceitos: [],
    obrigatoria: true,
    dispensada: false,
    indefinida: false,
    soParaConferir: false,
    situacao: { codigo: 'ENTREGUE', rotulo: 'Entregue' },
    formularioCodigo: FORMULARIO,
    pedidosDeReenvio: cadastro.pedidos['x1'] ?? [],
    arquivos: [arquivoVigente(cadastro.reenvioParaRever)],
  };
}

const TIPO_TEXTO: JsonDaApi<DadoDeclaradoDto['tipo']> = { codigo: 'TEXTO', rotulo: 'Texto' };
const EXIBICAO_PADRAO: JsonDaApi<DadoDeclaradoDto['componente']> = {
  codigo: 'PADRAO',
  rotulo: 'Texto',
};

function renda(cadastro: CadastroSimulado): JsonDaApi<DadoDeclaradoDto> {
  return {
    dadoCodigo: 'RENDA_MEMBRO',
    rotulo: 'Renda mensal',
    descricao: 'Renda mensal da pessoa da família',
    tipo: TIPO_TEXTO,
    componente: EXIBICAO_PADRAO,
    semAcesso: false,
    valor: 'Um salário mínimo',
    pedidosDeReenvio: cadastro.pedidos['RENDA_MEMBRO'] ?? [],
  };
}

function familia(cadastro: CadastroSimulado): JsonDaApi<SecaoDeDadosDeclaradosDto> {
  const ocorrencia = { id: 'membro-2', titulo: 'Integrante 1', itens: [renda(cadastro)] };
  const grupo = { codigo: 'G', rotulo: 'Pessoas da família', ocorrencias: [ocorrencia] };
  const secao = { formularioCodigo: FORMULARIO, codigo: 'FAMILIA', titulo: 'Composição familiar' };
  return { ...secao, itens: [], grupos: [grupo] };
}

export interface CondicoesDoCadastro {
  readonly prazoEncerrado: boolean;
  readonly itens: readonly ItemDeConferenciaDto[];
}

function conteudoDe(cadastro: CadastroSimulado) {
  return {
    enviadoEm: '2027-01-30T14:20:00Z',
    itens: [contracheque(cadastro)],
    dadosDeclarados: [familia(cadastro)],
    motivosDeDecisao: [],
    dadosCalculados: [],
    impedimentosDoParecer: [],
  };
}

function rascunhoDe(cadastro: CadastroSimulado, { prazoEncerrado, itens }: CondicoesDoCadastro) {
  const versao = cadastro.versaoDasMarcacoes;
  return {
    itensDeConferencia: itens.map((item) => ({
      ...item,
      resposta: cadastro.respostas[item.chave],
    })),
    ...(versao > 0 ? { rascunhoDaConferencia: rascunho(cadastro, prazoEncerrado) } : {}),
  };
}

export function aberto(
  cadastro: CadastroSimulado,
  condicoes: CondicoesDoCadastro,
): JsonDaApi<CadastroAbertoDto> {
  return {
    ...naLista(cadastro),
    atribuidaA: undefined,
    ...conteudoDe(cadastro),
    ...rascunhoDe(cadastro, condicoes),
    pareceresPreliminares: cadastro.pareceres,
    preAnalise: preAnaliseDe(cadastro, condicoes.prazoEncerrado),
  };
}

function rascunho(cadastro: CadastroSimulado, prazoEncerrado: boolean) {
  const parecer = cadastro.parecerNoRascunho;
  return {
    ...(parecer ? { parecerPreliminar: parecer } : {}),
    versaoDasMarcacoes: `v${cadastro.versaoDasMarcacoes}`,
    gravadoEm: '2027-02-01T12:00:00Z',
    pedidos: cadastro.pedidosNoRascunho.map((pedido) => ({
      ...pedido,
      motivoId: pedido.motivoId ?? '',
      formularioCodigo: FORMULARIO,
      prazoEncerrado,
    })),
  };
}
