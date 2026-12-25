import type {
  BancaDeAvaliacaoDto,
  ItemDeConferenciaDto,
  LugarNaVotacaoDto,
  MotivoOferecidoABancaDto,
  ParecerVigenteDto,
  VotacaoDto,
} from '@uniplus/shared-data/selecao';

import { DOCUMENTOS, arquivo, cadastroAberto } from './cadastro-da-banca';
import { BANCA, URL_DA_LISTA, cadastroDaBanca } from './lista-da-banca';
import type { JsonDaApi } from '@uniplus/shared-e2e';
import type { CadastroAbertoSimulado } from './cadastro-da-banca';
import type { CadastroSimuladoNaLista } from './lista-da-banca';

export const BANCA_COM_VOTACAO: JsonDaApi<BancaDeAvaliacaoDto> = {
  ...BANCA,
  nome: 'Banca de heteroidentificação',
  modoDeDeliberacao: 'COLEGIADA_COM_VOTACAO',
};

export const URL_DA_VOTACAO = URL_DA_LISTA.replace(/analise-documental$/, 'votacao');
export const ID_EM_VOTACAO = cadastroDaBanca(1).avaliacaoId;
export const URL_DO_CADASTRO_EM_VOTACAO = `${URL_DA_VOTACAO}/${ID_EM_VOTACAO}`;

export const ITEM_DA_VOTACAO: JsonDaApi<ItemDeConferenciaDto> = {
  chave: 'c1',
  texto: 'A autodeclaração foi conferida',
};

function motivo(
  codigo: 'FAVORAVEL' | 'DESFAVORAVEL',
  descricao: string,
): JsonDaApi<MotivoOferecidoABancaDto> {
  return {
    motivoDeDecisaoId: codigo.toLowerCase(),
    tipo: { codigo: 'HETEROIDENTIFICACAO', rotulo: 'Heteroidentificação' },
    codigo,
    descricao,
    sentido: {
      codigo: codigo as JsonDaApi<MotivoOferecidoABancaDto>['sentido']['codigo'],
      rotulo: descricao,
    },
  };
}

export const MOTIVO_FAVORAVEL = 'Autodeclaração confirmada';
export const MOTIVO_DESFAVORAVEL = 'Autodeclaração não confirmada';
const MOTIVOS = [
  motivo('FAVORAVEL', MOTIVO_FAVORAVEL),
  motivo('DESFAVORAVEL', MOTIVO_DESFAVORAVEL),
];

export function cadastroEmVotacao(
  parcial: Partial<CadastroAbertoSimulado> = {},
): CadastroAbertoSimulado {
  return cadastroAberto({
    atribuidaAMim: false,
    itens: DOCUMENTOS.slice(0, 1),
    motivosDeDecisao: MOTIVOS,
    itensDeConferencia: [ITEM_DA_VOTACAO],
    ...parcial,
  });
}

export const PARECER_DA_VOTACAO: JsonDaApi<ParecerVigenteDto> = {
  parecerId: 'p1',
  numero: 1,
  resultado: 'INDEFERIDA',
  motivoId: 'desfavoravel',
  fundamentacao: 'Os aspectos observados não correspondem à autodeclaração.',
  itensDoEdital: ['9.14'],
  itens: [],
  marcacoes: [],
  registradoEm: '2027-02-03T18:00:00Z',
};

function linhaEmVotacao(faltam: number, euVotei: boolean): CadastroSimuladoNaLista {
  const situacao = { codigo: 'ABERTA', rotulo: 'Aberta' } as const;
  return cadastroDaBanca(1, { situacao: 'EM_ANALISE', votacao: { situacao, faltam, euVotei } });
}

export function linhasDaVotacao(presidencia: boolean): CadastroSimuladoNaLista[] {
  return [linhaEmVotacao(presidencia ? 1 : 2, false)];
}

function lugar(
  ordem: number,
  funcao: JsonDaApi<LugarNaVotacaoDto>['funcao'],
  souEu: boolean,
): JsonDaApi<LugarNaVotacaoDto> {
  return { lugarId: `l${ordem}`, funcao, nome: `Pessoa Avaliadora ${ordem}`, souEu };
}

const PRESIDENCIA = { codigo: 'PRESIDENCIA', rotulo: 'Presidência' } as const;
const INTEGRANTE = { codigo: 'INTEGRANTE', rotulo: 'Integrante' } as const;

function lugares(presidencia: boolean): JsonDaApi<LugarNaVotacaoDto>[] {
  return [
    lugar(1, PRESIDENCIA, presidencia),
    lugar(2, INTEGRANTE, !presidencia),
    lugar(3, INTEGRANTE, false),
  ];
}

export const FALTA_UM_VOTO = {
  codigo: 'uniplus.selecao.votacao.faltam_votos',
  mensagem: 'Falta 1 voto para encerrar a votação.',
};

function participacao(presidencia: boolean): JsonDaApi<VotacaoDto>['minhaParticipacao'] {
  return {
    podeVotar: true,
    impedimentosDoVoto: [],
    conduz: presidencia,
    podeEncerrar: false,
    impedimentosDoEncerramento: presidencia ? [FALTA_UM_VOTO] : [],
    podeRegistrarParecer: false,
    impedimentosDoParecer: [],
  };
}

/** A presidência abre com os dois colegas já votados; o integrante, com o voto da presidência. */
export function votacaoAberta(presidencia = false): JsonDaApi<VotacaoDto> {
  const registrados = presidencia ? 2 : 1;
  return {
    numeroDaVotacao: 1,
    situacao: { codigo: 'ABERTA', rotulo: 'Aberta' },
    encerraSozinha: false,
    votosNecessarios: 3,
    votosRegistrados: registrados,
    faltam: 3 - registrados,
    lugares: lugares(presidencia),
    minhaParticipacao: participacao(presidencia),
  };
}

const APURACAO: NonNullable<JsonDaApi<VotacaoDto>['apuracao']> = {
  sentido: { codigo: 'DESFAVORAVEL', rotulo: 'Desfavorável' },
  formaDoResultado: { codigo: 'MAIORIA', rotulo: 'Maioria' },
  favoraveis: 1,
  desfavoraveis: 2,
};

export const APURACAO_FAVORAVEL: NonNullable<JsonDaApi<VotacaoDto>['apuracao']> = {
  sentido: { codigo: 'FAVORAVEL', rotulo: 'Favorável' },
  formaDoResultado: { codigo: 'MAIORIA', rotulo: 'Maioria' },
  favoraveis: 2,
  desfavoraveis: 1,
};

export const OBSERVACAO_DESFAVORAVEL = 'Os traços observados não correspondem.';
const OBSERVACOES: NonNullable<JsonDaApi<VotacaoDto>['observacoes']> = {
  favoraveis: [],
  desfavoraveis: [OBSERVACAO_DESFAVORAVEL],
};

function participacaoApurada(presidencia: boolean): JsonDaApi<VotacaoDto>['minhaParticipacao'] {
  return {
    ...participacao(presidencia),
    podeVotar: false,
    impedimentosDoEncerramento: [],
    podeRegistrarParecer: presidencia,
  };
}

/** Contados os votos, a avaliação aguarda o parecer final. */
export function votacaoApurada(presidencia = false): JsonDaApi<VotacaoDto> {
  const aberta = votacaoAberta(presidencia);
  return {
    ...aberta,
    situacao: { codigo: 'AGUARDA_PARECER', rotulo: 'Aguarda o parecer final' },
    votosRegistrados: 3,
    faltam: 0,
    minhaParticipacao: participacaoApurada(presidencia),
    apuracao: APURACAO,
    ...(presidencia && { observacoes: OBSERVACOES }),
  };
}

/** O cadastro com as imagens que a presidência vê enquanto escreve o parecer. */
export function cadastroComFotos(): CadastroAbertoSimulado {
  const fotos = ['Foto de frente', 'Foto de perfil', 'Foto de corpo inteiro'];
  const itens = fotos.map((nome, indice) => ({
    ...DOCUMENTOS[0],
    itemId: `foto-${indice}`,
    exigencia: { id: `foto-${indice}`, nome },
    formatosAceitos: ['JPEG', 'PNG'] as const,
    arquivos: [arquivo(`foto-${indice}`, 'JPEG')],
    dadosComprovados: [],
  }));
  return cadastroEmVotacao({ itens });
}
