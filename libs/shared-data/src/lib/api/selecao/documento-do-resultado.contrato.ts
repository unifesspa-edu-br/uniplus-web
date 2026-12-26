import type { components } from './schema';

type Schemas = components['schemas'];

/** O que impede publicar o resultado, sobre o contrato gerado. */
export type ImpedimentosDaPublicacaoDto = Schemas['ImpedimentosDaPublicacaoDoResultadoDto'];

export { ExigenciaDoCalculoCodigo } from './schema';
