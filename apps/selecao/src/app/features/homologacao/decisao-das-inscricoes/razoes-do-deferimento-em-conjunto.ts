import type { RazaoDaIndisponibilidade } from '../../processo-seletivo/wizard/shared/motivo-da-indisponibilidade/primeiro-motivo-ativo';
import type { IdentificadoresDasRazoesDoParecer } from './razoes-do-parecer';

export interface EstadoDasRazoesDoDeferimentoEmConjunto {
  ocupado: () => boolean;
  incerta: () => boolean;
  interrompidoSemIncerteza: () => boolean;
  carregando: () => boolean;
  falhaNaLeitura: () => boolean;
  semMotivo: () => boolean;
  motivoVazio: () => boolean;
}

export type IdentificadoresDasRazoesDoDeferimentoEmConjunto = IdentificadoresDasRazoesDoParecer & {
  progresso: string;
  falha: string;
  escolhaOMotivo: string;
  interrompido: string;
};

export function razoesDoBotaoEmConjunto(
  estado: EstadoDasRazoesDoDeferimentoEmConjunto,
  identificadores: IdentificadoresDasRazoesDoDeferimentoEmConjunto,
  idDaOperacao: () => string | null,
): RazaoDaIndisponibilidade[] {
  return [
    { ativa: estado.ocupado, valor: idDaOperacao },
    { ativa: estado.carregando, valor: identificadores.carregando },
    { ativa: estado.falhaNaLeitura, valor: identificadores.falha },
    { ativa: estado.semMotivo, valor: identificadores.semMotivo },
    { ativa: estado.motivoVazio, valor: identificadores.escolhaOMotivo },
  ];
}

export function razoesDoCampoEmConjunto(
  estado: EstadoDasRazoesDoDeferimentoEmConjunto,
  identificadores: IdentificadoresDasRazoesDoDeferimentoEmConjunto,
  idDaOperacao: () => string | null,
): RazaoDaIndisponibilidade[] {
  return [
    { ativa: estado.ocupado, valor: idDaOperacao },
    { ativa: estado.incerta, valor: identificadores.aviso },
    { ativa: estado.interrompidoSemIncerteza, valor: identificadores.interrompido },
    { ativa: estado.carregando, valor: identificadores.carregando },
  ];
}
