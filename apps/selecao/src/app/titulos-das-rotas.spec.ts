import { verificarTitulosDasRotas } from '@uniplus/shared-testing';
import { appRoutes } from './app.routes';

// Carrega todas as rotas sob demanda do aplicativo, o que passa do tempo padrão de um teste.
const TEMPO_PARA_CARREGAR_AS_ROTAS = 60_000;

it(
  'declara um título para cada página',
  async () => {
    await verificarTitulosDasRotas(appRoutes);
  },
  TEMPO_PARA_CARREGAR_AS_ROTAS,
);
