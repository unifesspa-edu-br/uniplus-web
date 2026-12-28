import type { components } from './schema';

type Schemas = components['schemas'];

export type ArquivoAssinadoDto = Schemas['AssinadoDoResultadoDto'];
export type AssinadoConfirmadoDto = Schemas['AssinadoConfirmadoDoResultadoDto'];
export type EnvioDoAssinadoIniciadoDto = Schemas['IniciarEnvioDoAssinadoDto'];
