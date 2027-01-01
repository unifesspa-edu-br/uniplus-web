import { verificarTitulosDasRotas } from '@uniplus/shared-testing';
import { appRoutes } from './app.routes';

// Carregar todas as rotas sob demanda pode ultrapassar o tempo padrão do teste.
const TEMPO_PARA_CARREGAR_AS_ROTAS = 60_000;

it(
  'declara um título para cada página',
  async () => {
    await verificarTitulosDasRotas(appRoutes);
  },
  TEMPO_PARA_CARREGAR_AS_ROTAS,
);
