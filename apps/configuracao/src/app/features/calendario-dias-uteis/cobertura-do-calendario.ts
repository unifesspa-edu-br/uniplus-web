import { formatIsoDateBr } from '@uniplus/shared-data/utils';

export interface CoberturaDoCalendario {
  readonly inicio: string;
  readonly fim: string;
}

export const FIM_ANTES_DO_INICIO =
  'O último dia coberto deve ser igual ou posterior ao primeiro dia coberto.';
export const DIA_FORA_DA_COBERTURA =
  'A data do dia não útil está fora do período coberto pelo calendário.';
export const COBERTURA_NAO_DECLARADA = 'Cobertura não declarada';
export const COBERTURA_NAO_USADA = 'Não é usado pelo processo.';
export const ORIENTACAO_PARA_AMPLIAR =
  'Para ampliar ou corrigir o período, crie um novo calendário com a lista completa de dias não úteis e o período, e marque-o como vigente. O calendário atual não é editado.';
export const ORIENTACAO_SEM_COBERTURA =
  'Este calendário não declara o período que cobre. Crie um novo calendário com o período coberto e marque-o como vigente.';
export const FORMATO_DA_DATA = /^\d{4}-\d{2}-\d{2}$/;
export const DATA_INVALIDA = 'Informe uma data válida.';
export const PRIMEIRO_DIA_OBRIGATORIO = 'Informe o primeiro dia coberto pelo calendário.';
export const ULTIMO_DIA_OBRIGATORIO = 'Informe o último dia coberto pelo calendário.';
export const INCLUSAO_SEM_COBERTURA =
  'Este calendário não declara a cobertura; não é possível incluir dia.';
export const DIA_FORA_DO_PERIODO = ', fora do período coberto';
export const MOTIVO_DIA_FORA = 'Este dia está fora do período coberto';

export function coberturaDe(dto: {
  readonly inicioDaCobertura?: string | null;
  readonly fimDaCobertura?: string | null;
}): CoberturaDoCalendario | null {
  if (!dto.inicioDaCobertura || !dto.fimDaCobertura) return null;
  return { inicio: dto.inicioDaCobertura, fim: dto.fimDaCobertura };
}

export function coberturaOrdenada(cobertura: CoberturaDoCalendario): boolean {
  return cobertura.fim >= cobertura.inicio;
}

export function dataValida(texto: string): boolean {
  return FORMATO_DA_DATA.test(texto);
}

export function coberturaContem(cobertura: CoberturaDoCalendario, data: string): boolean {
  return data >= cobertura.inicio && data <= cobertura.fim;
}

export function dataForaDaCobertura(
  cobertura: CoberturaDoCalendario | null,
  data: string | null | undefined,
): boolean {
  return !!cobertura && !!data && !coberturaContem(cobertura, data);
}

export function coberturaValida(inicio: string, fim: string): boolean {
  return dataValida(inicio) && dataValida(fim) && coberturaOrdenada({ inicio, fim });
}

export function periodoLegivel(cobertura: CoberturaDoCalendario): string {
  return `de ${formatIsoDateBr(cobertura.inicio)} a ${formatIsoDateBr(cobertura.fim)}`;
}

export function motivoParaNaoIncluirDia(
  cobertura: CoberturaDoCalendario | null,
  data: string,
): string | null {
  if (!cobertura) {
    return INCLUSAO_SEM_COBERTURA;
  }
  return coberturaContem(cobertura, data)
    ? null
    : `${MOTIVO_DIA_FORA} (${periodoLegivel(cobertura)}).`;
}
