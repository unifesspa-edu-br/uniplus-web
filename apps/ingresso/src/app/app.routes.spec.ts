import { verificarTitulosDasRotas } from '@uniplus/shared-testing';
import { appRoutes } from './app.routes';

it('declara um título para cada página', async () => {
  await verificarTitulosDasRotas(appRoutes);
});
