import type { components } from './schema';

type Esquemas = components['schemas'];

export type FormaDaSessaoDto = Esquemas['FormaDaSessao'];
export type BancaComSessoesDto = Esquemas['BancaComSessoesDto'];
export type ChamadaDaAgendaDto = Esquemas['ChamadaDaAgendaDto'];
export type MotivoDaFaltaDto = Esquemas['MotivoDaFaltaDto'];
export type ResumoDasSessoesDaBancaDto = Esquemas['ResumoDasSessoesDto'];
export type ParticipanteDaSessaoDto = Esquemas['ParticipanteDaSessaoDto'];
export type PresencaNaSessaoDto = Esquemas['PresencaNaSessaoDto'];
export type AcaoDeRemarcarDto = Esquemas['AcaoDeRemarcarDto'];
export type SessaoAgendadaDto = Esquemas['SessaoAgendadaDto'];
export type AcaoDaSessaoDto = Esquemas['AcaoDaSessaoDto'];
export type AcoesDaSessaoDto = Esquemas['AcoesDaSessaoDto'];
export type ConvocacaoSemSessaoDto = Esquemas['ConvocacaoSemSessaoDto'];
export type ParticipanteDoPedidoDto = Esquemas['ParticipanteDaSessaoRequest'];
export type PedidoDeAgendamentoDto = Esquemas['AgendarSessaoDaBancaRequest'];
export type PedidoDeAlteracaoDto = Esquemas['AlterarSessaoDaBancaRequest'];
export type PedidoDeInclusaoDto = Esquemas['IncluirParticipantesNaSessaoRequest'];
export type PedidoDePresencasDto = Esquemas['RegistrarPresencasRequest'];
export type PedidoDeFaltasDto = Esquemas['RegistrarPresencasDaChamadaRequest'];
export type InformarLinksDaSessaoRequest = Esquemas['InformarLinksDaSessaoRequest'];
export type PresencaNaSessaoRequest = Esquemas['PresencaNaSessaoRequest'];
export type SessaoGravadaDto = Esquemas['SessaoDaBancaGravadaDto'];
export type LinksDaSessaoDto = Esquemas['LinksDaSessaoDto'];
export type SessaoDaInscricaoDto = Esquemas['SessaoDaInscricaoDto'];
/** Início, término e local, como vão no agendamento e na alteração. */
export type PeriodoELocalDaSessaoDto = PedidoDeAlteracaoDto;
