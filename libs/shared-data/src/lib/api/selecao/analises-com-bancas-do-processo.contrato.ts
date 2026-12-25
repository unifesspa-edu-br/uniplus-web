/** As análises publicadas e as bancas delas, só as das unidades em que a pessoa consulta bancas. */
import type { components } from './schema';

export type AnalisesComBancasDoProcessoDto =
  components['schemas']['AnalisesComBancasDoProcessoDto'];

/** Uma análise de uma fase ou de uma etapa dela, na ordem do edital. */
export type AnaliseComBancasDoProcessoDto = components['schemas']['AnaliseComBancasDoProcessoDto'];
