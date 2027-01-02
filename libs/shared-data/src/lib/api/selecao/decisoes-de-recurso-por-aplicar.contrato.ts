import type { components } from './schema';
export {
  CausaDaDecisaoPorAplicarCodigo,
  ResultadoDoReenvioDaDecisaoCodigo,
  SituacaoDaDecisaoPorAplicarCodigo,
} from './schema';

export type DecisaoDeRecursoPorAplicar = components['schemas']['DecisaoDeRecursoPorAplicarDto'];
export type ReenvioDaDecisaoSobreNota = components['schemas']['ReenvioDaDecisaoSobreNotaDto'];
