import { verificarTitulosDasRotas } from '@uniplus/shared-testing';
import { appRoutes } from './app.routes';

// O carregamento de todas as rotas pode ultrapassar o tempo padrão de um teste.
const TEMPO_PARA_CARREGAR_AS_ROTAS = 60_000;

it(
  'declara um título para cada página',
  async () => {
    await verificarTitulosDasRotas(appRoutes);
  },
  TEMPO_PARA_CARREGAR_AS_ROTAS,
);
