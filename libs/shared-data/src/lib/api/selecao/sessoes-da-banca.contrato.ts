// Tipos escritos à mão enquanto a API não publica as rotas no contrato OpenAPI; quando o cliente
// gerado as trouxer, estes tipos passam a vir de `./schema`. Campo sem valor vem omitido.

import type { FormaDaSessaoCodigo } from './schema';

export interface FormaDaSessaoDto {
  readonly codigo: `${FormaDaSessaoCodigo}`;
  readonly rotulo: string;
}

/** Banca cuja agenda a pessoa pode abrir, com o que a API permite a ela fazer nas sessões. */
export interface BancaComSessoesDto {
  readonly faseId: string;
  readonly etapaId: string;
  readonly bancaId: string;
  readonly nome: string;
  readonly podeAgendar: boolean;
  readonly podeAbrirLinks: boolean;
  readonly encerrada: boolean;
}

export interface ChamadaDaAgendaDto {
  readonly id: string;
  readonly numero: number;
  /** Ausente quando a banca não declara a forma nesta chamada: nela não se agenda. */
  readonly formaDaSessao?: FormaDaSessaoDto;
  /** Dia `AAAA-MM-DD`, no fuso de Belém. */
  readonly primeiroDiaPermitido?: string;
}

export interface ResumoDasSessoesDaBancaDto {
  readonly chamadas: readonly ChamadaDaAgendaDto[];
}

export interface ParticipanteDaSessaoDto {
  readonly participacaoId: string;
  readonly convocacaoId: string;
  readonly numeroInscricao: string;
}

export interface SessaoAgendadaDto {
  readonly id: string;
  readonly chamadaId: string;
  readonly versaoDaSessao: number;
  /** Instante ISO 8601 com fuso. */
  readonly inicio: string;
  /** Instante ISO 8601 com fuso. */
  readonly termino: string;
  readonly forma: FormaDaSessaoDto;
  /** Só na sessão presencial. */
  readonly local?: string;
  /** Só na sessão por videoconferência, assim como o indicador do link da discussão. */
  readonly linkDaEntrevistaInformado?: boolean;
  readonly linkDaDiscussaoInformado?: boolean;
  readonly precisaRemarcar: boolean;
  readonly participantes: readonly ParticipanteDaSessaoDto[];
  /** Só vem para quem pode agendar. */
  readonly acoes?: AcoesDaSessaoDto;
}

/** O que a API permite fazer; o `motivo` é texto pronto para a tela. */
export interface AcaoDaSessaoDto {
  readonly permitida: boolean;
  readonly motivo?: string;
}

export interface AcoesDaSessaoDto {
  /** Início, término e local. */
  readonly alterarDados: AcaoDaSessaoDto;
  /** Só na videoconferência; o link da discussão muda sempre que há ações. */
  readonly alterarLinkDaEntrevista?: AcaoDaSessaoDto;
  /** Responde por uma pessoa que ainda não esteve na sessão. */
  readonly incluirParticipantes: AcaoDaSessaoDto;
  /** Tirar alguém desta sessão. */
  readonly passarParticipantes: AcaoDaSessaoDto;
}

/** Convocação encaminhada à banca cuja pessoa ainda não tem sessão. */
export interface ConvocacaoSemSessaoDto {
  readonly convocacaoId: string;
  readonly chamadaId: string;
  readonly numeroInscricao: string;
}

export interface ParticipanteDoPedidoDto {
  readonly convocacaoId: string;
  /** Só de quem já está numa sessão e passa para outra. */
  readonly participacaoAnteriorId?: string;
}

/** Na presencial vai o `local`; na videoconferência, os links que já se conhecem. */
export interface AcessoDaSessaoDto {
  readonly local?: string;
  readonly linkDaEntrevista?: string;
  readonly linkDaDiscussao?: string;
}

export interface PeriodoEAcessoDaSessaoDto extends AcessoDaSessaoDto {
  /** Instante ISO 8601 com fuso. */
  readonly inicio: string;
  /** Instante ISO 8601 com fuso. */
  readonly termino: string;
}

export interface PedidoDeAgendamentoDto extends PeriodoEAcessoDaSessaoDto {
  readonly chamadaId: string;
  readonly participantes: readonly ParticipanteDoPedidoDto[];
}

/**
 * Início, término e, na presencial, o local vão sempre, mudados ou não; o link omitido mantém o
 * atual.
 */
export type PedidoDeAlteracaoDto = PeriodoEAcessoDaSessaoDto;

export interface PedidoDeInclusaoDto {
  readonly participantes: readonly ParticipanteDoPedidoDto[];
}

/** A resposta das gravações; o que mudou é lido de novo pelas listas. */
export interface SessaoGravadaDto {
  readonly id: string;
  readonly versaoDaSessao: number;
}

/** Endereços das salas da videoconferência; o que não foi informado vem omitido. */
export interface LinksDaSessaoDto {
  readonly linkDaEntrevista?: string;
  readonly linkDaDiscussao?: string;
}

/** Sessão de que a própria pessoa inscrita participa; não identifica a banca nem quem avalia. */
export interface SessaoDaInscricaoDto {
  readonly nomeDaEtapa: string;
  /** Instante ISO 8601 com fuso. */
  readonly inicio: string;
  /** Instante ISO 8601 com fuso. */
  readonly termino: string;
  readonly forma: FormaDaSessaoDto;
  /** Só na videoconferência, depois que a unidade o informa. */
  readonly link?: string;
  /** Só na sessão presencial. */
  readonly local?: string;
}
