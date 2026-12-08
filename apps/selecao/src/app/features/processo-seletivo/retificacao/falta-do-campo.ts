import type { RecusaDoProblema } from '@uniplus/shared-core/http';

export type FaltaDoCampo = Pick<RecusaDoProblema, 'campo' | 'mensagem'> & {
  readonly mostraAntesDoEnvio: boolean;
};

export function faltasDoCampo(
  faltas: readonly FaltaDoCampo[],
  campo: string,
  mostrarFaltas: boolean,
): readonly FaltaDoCampo[] {
  return faltas.filter(
    (falta) => falta.campo === campo && (mostrarFaltas || falta.mostraAntesDoEnvio),
  );
}
