import type { RazaoDaIndisponibilidade } from '../../processo-seletivo/wizard/shared/motivo-da-indisponibilidade/primeiro-motivo-ativo';

export interface EstadoDasRazoesDoParecer {
  enviando: () => boolean;
  incerta: () => boolean;
  carregandoOsMotivos: () => boolean;
  semMotivoCadastrado: () => boolean;
}

export interface IdentificadoresDasRazoesDoParecer {
  andamento: string;
  aviso: string;
  carregando: string;
  semMotivo: string;
}

export function identificadoresDasRazoes(prefixo: string): IdentificadoresDasRazoesDoParecer {
  return {
    andamento: `${prefixo}-andamento`,
    aviso: `${prefixo}-aviso`,
    carregando: `${prefixo}-carregando`,
    semMotivo: `${prefixo}-sem-motivo`,
  };
}

export function razoesDoBotaoDoParecer(
  estado: EstadoDasRazoesDoParecer,
  identificadores: IdentificadoresDasRazoesDoParecer,
  idDaOperacao: () => string | null,
): RazaoDaIndisponibilidade[] {
  return [
    { ativa: estado.enviando, valor: idDaOperacao },
    { ativa: estado.carregandoOsMotivos, valor: identificadores.carregando },
    { ativa: estado.semMotivoCadastrado, valor: identificadores.semMotivo },
  ];
}

export function razoesDoCampoDoParecer(
  estado: EstadoDasRazoesDoParecer,
  identificadores: IdentificadoresDasRazoesDoParecer,
  idDaOperacao: () => string | null,
): RazaoDaIndisponibilidade[] {
  return [
    { ativa: estado.enviando, valor: idDaOperacao },
    { ativa: estado.incerta, valor: identificadores.aviso },
    { ativa: estado.carregandoOsMotivos, valor: identificadores.carregando },
  ];
}
