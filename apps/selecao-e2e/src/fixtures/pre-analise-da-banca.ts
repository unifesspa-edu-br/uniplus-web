import type {
  BancaDeAvaliacaoDto,
  CadastroAbertoDto,
  CadastroDaBancaDto,
  DadoDeclaradoDto,
  ItemDeConferenciaDto,
  PedidoDeReenvioFeitoDto,
  RespostaDaConferencia,
  SituacaoDoCadastro,
} from '@uniplus/shared-data/selecao';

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

export const BANCA: BancaDeAvaliacaoDto = {
  faseId: FASE,
  etapaId: ETAPA,
  bancaId: BANCA_DA_PRE_ANALISE,
  nome: 'Banca de pré-análise',
  podeConduzir: false,
  papel: 'CONFERE_E_PEDE_REENVIO',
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
  situacao: SituacaoDoCadastro;
  meu: boolean;
  respostas: Record<string, RespostaDaConferencia>;
  versaoDasMarcacoes: number;
  versaoDoCadastro: number;
  /** Os pedidos de cada documento ou dado, pelo identificador dele. */
  pedidos: Record<string, PedidoDeReenvioFeitoDto[]>;
  reenvioParaRever: boolean;
}

export function cadastroSimulado(parcial: Partial<CadastroSimulado> = {}): CadastroSimulado {
  return {
    id: ID_DA_TATIANA,
    modalidade: 'Ampla concorrência',
    situacao: 'EM_ANALISE',
    meu: true,
    respostas: {},
    versaoDasMarcacoes: 0,
    versaoDoCadastro: 1,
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
  const pedido: PedidoDeReenvioFeitoDto = {
    itemDoPedidoId: 'p1',
    explicacao: 'O arquivo está ilegível.',
    pedidoEm: '2027-02-01T12:00:00Z',
    reenviadoEm: '2027-02-02T13:00:00Z',
  };
  return cadastroSimulado({
    situacao: 'CONCLUIDA',
    pedidos: { x1: [pedido] },
    reenvioParaRever: true,
    respostas: { c1: 'NAO_ATENDIDO', c2: 'ATENDIDO', c3: 'ATENDIDO' },
  });
}

export function naLista(cadastro: CadastroSimulado): CadastroDaBancaDto {
  return {
    avaliacaoId: cadastro.id,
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
    podeRegistrarPedido: !concluida && !prazoEncerrado,
    impedimentosDoPedido: prazo,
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
    ...(concluida ? { concluidaEm: '2027-02-01T13:00:00Z' } : {}),
    temReenvioParaRever: cadastro.reenvioParaRever,
    ...impedimentosDe(cadastro, prazoEncerrado),
  };
}

function arquivoVigente(reenviado: boolean) {
  return {
    arquivoId: reenviado ? 'arquivo-novo' : 'arquivo-antigo',
    rotulo: reenviado ? 'Arquivo reenviado' : 'Arquivo 1',
    formato: { codigo: 'PDF', rotulo: 'PDF' },
    tamanhoBytes: 482_113,
  };
}

function contracheque(cadastro: CadastroSimulado) {
  return {
    itemId: 'i1',
    exigencia: { id: 'x1', nome: 'Contracheque' },
    obrigatoria: true,
    dispensada: false,
    situacao: { codigo: 'ENTREGUE' as const, rotulo: 'Entregue' },
    formularioCodigo: FORMULARIO,
    pedidosDeReenvio: cadastro.pedidos['x1'] ?? [],
    arquivos: [arquivoVigente(cadastro.reenvioParaRever)],
  };
}

const TIPO_TEXTO = {
  codigo: 'TEXTO' as DadoDeclaradoDto['tipo']['codigo'],
  rotulo: 'Texto',
};
const EXIBICAO_PADRAO = {
  codigo: 'PADRAO' as DadoDeclaradoDto['componente']['codigo'],
  rotulo: 'Texto',
};

function renda(cadastro: CadastroSimulado): DadoDeclaradoDto {
  return {
    dadoCodigo: 'RENDA_MEMBRO',
    rotulo: 'Renda mensal',
    descricao: 'Renda mensal da pessoa da família',
    tipo: TIPO_TEXTO,
    componente: EXIBICAO_PADRAO,
    semAcesso: false,
    valor: 'Um salário mínimo',
    formularioCodigo: FORMULARIO,
    pedidosDeReenvio: cadastro.pedidos['RENDA_MEMBRO'] ?? [],
  };
}

function familia(cadastro: CadastroSimulado) {
  const ocorrencia = { id: 'membro-2', titulo: 'Integrante 1', itens: [renda(cadastro)] };
  const grupo = { codigo: 'G', rotulo: 'Pessoas da família', ocorrencias: [ocorrencia] };
  return { codigo: 'FAMILIA', titulo: 'Composição familiar', itens: [], grupos: [grupo] };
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
  };
}

function marcacoesDe(cadastro: CadastroSimulado, itens: readonly ItemDeConferenciaDto[]) {
  const versao = cadastro.versaoDasMarcacoes;
  return {
    itensDeConferencia: itens.map((item) => ({
      ...item,
      resposta: cadastro.respostas[item.chave],
    })),
    ...(versao > 0 ? { rascunhoDaConferencia: rascunho(versao) } : {}),
  };
}

export function aberto(
  cadastro: CadastroSimulado,
  { prazoEncerrado, itens }: CondicoesDoCadastro,
): CadastroAbertoDto {
  return {
    ...naLista(cadastro),
    atribuidaA: undefined,
    ...conteudoDe(cadastro),
    ...marcacoesDe(cadastro, itens),
    preAnalise: preAnaliseDe(cadastro, prazoEncerrado),
  };
}

function rascunho(versao: number) {
  return { versaoDasMarcacoes: `v${versao}`, gravadoEm: '2027-02-01T12:00:00Z' };
}
