/** O calendário do sistema acadêmico divide o ano em quatro períodos de ingresso. */
export const PERIODOS_DE_INGRESSO = [
  { valor: 1, rotulo: '1 — período intervalar' },
  { valor: 2, rotulo: '2 — semestre regular' },
  { valor: 3, rotulo: '3 — período intervalar' },
  { valor: 4, rotulo: '4 — semestre regular' },
] as const;

export function rotuloDoPeriodoDeIngresso(periodo: number): string {
  return PERIODOS_DE_INGRESSO.find((item) => item.valor === periodo)?.rotulo ?? String(periodo);
}
