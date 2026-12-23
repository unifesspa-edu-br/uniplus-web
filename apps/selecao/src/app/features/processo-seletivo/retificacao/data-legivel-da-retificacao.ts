import { instanteLegivelComSegundos } from '../wizard/shared/fuso-institucional';

export function dataLegivelDaRetificacao(instante: string | null | undefined): string {
  return instante == null ? 'sem data' : instanteLegivelComSegundos(instante);
}

type Instante = string | null | undefined;
const COMECO_DO_DIA = [' às 00:00'];
const FIM_DO_DIA = [' às 23:59', ' às 23:59:59'];

/** A hora só aparece quando o período não abre no começo do dia ou não fecha no fim do dia. */
export function periodoLegivel(inicio: Instante, fim: Instante): string {
  const abertura = inicio && semAHoraDaBorda(inicio, COMECO_DO_DIA);
  const encerramento = fim && semAHoraDaBorda(fim, FIM_DO_DIA);
  if (abertura && encerramento)
    return abertura === encerramento ? abertura : `${abertura} a ${encerramento}`;
  if (abertura) return `a partir de ${abertura}`;
  return encerramento ? `até ${encerramento}` : 'sem data definida';
}

function semAHoraDaBorda(instante: string, horas: readonly string[]): string {
  const texto = instanteLegivelComSegundos(instante);
  const hora = horas.find((borda) => texto.endsWith(borda));
  return hora ? texto.slice(0, -hora.length) : texto;
}
