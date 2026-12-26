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
}

/** Endereços das salas da videoconferência; o que não foi informado vem omitido. */
export interface LinksDaSessaoDto {
  readonly linkDaEntrevista?: string;
  readonly linkDaDiscussao?: string;
}
