import { inicioDeHojeNoFusoInstitucional, pisoDoCampoDeData } from '@uniplus/shared-utils';

/**
 * O piso do campo de data e hora: nunca antes de hoje, e nunca depois do que o campo já
 * carrega.
 *
 * Recebe os limites que valem para aquele campo — o início da fase, para uma etapa que precisa
 * caber nela; o início da própria janela, para um fim. Passar o valor atual é o que impede o
 * piso de invalidar cronograma já em curso, que é o caso da retificação.
 */
export function pisoDeData(
  valorAtual: string,
  ...limites: readonly (string | null | undefined)[]
): string | null {
  return pisoDoCampoDeData(valorAtual, inicioDeHojeNoFusoInstitucional(), ...limites);
}
