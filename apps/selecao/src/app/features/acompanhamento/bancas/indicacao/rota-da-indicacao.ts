import { rotaDoAcompanhamento } from '../../processo/aba-do-processo';

/** O caminho da indicação da banca de uma análise, para `routerLink`. */
export function rotaDaIndicacao(
  processoId: string,
  faseId: string,
  analiseId: string,
): readonly string[] {
  return [...rotaDoAcompanhamento(processoId), 'fases', faseId, 'analises', analiseId, 'indicacao'];
}
