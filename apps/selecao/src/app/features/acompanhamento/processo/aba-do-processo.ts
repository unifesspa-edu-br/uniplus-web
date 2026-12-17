import type { Params } from '@angular/router';

/** As abas da página do processo, na ordem em que aparecem. */
export const ABAS_DO_PROCESSO = [
  { codigo: 'acompanhamento', rotulo: 'Acompanhamento' },
  { codigo: 'inscricoes', rotulo: 'Inscrições' },
  { codigo: 'homologacao', rotulo: 'Homologação' },
  { codigo: 'bancas', rotulo: 'Bancas' },
  { codigo: 'notas', rotulo: 'Notas' },
  { codigo: 'relatorios', rotulo: 'Relatórios' },
] as const;

export type CodigoDaAba = (typeof ABAS_DO_PROCESSO)[number]['codigo'];

const ABA_INICIAL: CodigoDaAba = 'acompanhamento';
const CODIGOS: ReadonlySet<string> = new Set(ABAS_DO_PROCESSO.map((aba) => aba.codigo));

const ehCodigoDaAba = (valor: string): valor is CodigoDaAba => CODIGOS.has(valor);

/**
 * A aba aberta fica na query string (`?aba=inscricoes`): o acesso direto, a recarga e o retorno do
 * detalhe abrem a mesma aba. Acompanhamento é o endereço sem o parâmetro; valor desconhecido também
 * cai nela.
 */
export function abaDoParametro(valor: string | null): CodigoDaAba {
  return valor !== null && ehCodigoDaAba(valor) ? valor : ABA_INICIAL;
}

/** Os parâmetros de query que abrem a aba; para Acompanhamento, tira o parâmetro da URL. */
export function parametrosDaAba(aba: CodigoDaAba): Params {
  return { aba: aba === ABA_INICIAL ? null : aba };
}

/** O caminho da página do processo, para `routerLink` ou `createUrlTree`. */
export function rotaDoAcompanhamento(processoId: string): readonly string[] {
  return ['/acompanhamento/processos', processoId];
}
