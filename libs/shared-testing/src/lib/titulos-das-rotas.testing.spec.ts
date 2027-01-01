import { Component } from '@angular/core';
import { verificarTitulosDasRotas } from './titulos-das-rotas.testing';

@Component({ template: '' })
class PaginaComponent {}

describe('verificarTitulosDasRotas', () => {
  it('informa o caminho da página sem título em children', async () => {
    await expect(
      verificarTitulosDasRotas([
        { path: 'grupo', children: [{ path: 'pagina', component: PaginaComponent }] },
      ]),
    ).rejects.toThrow('Rota sem título: /grupo/pagina');
  });

  it('informa o caminho da página sem título em loadChildren', async () => {
    await expect(
      verificarTitulosDasRotas([
        {
          path: 'grupo',
          loadChildren: async () => [{ path: 'pagina', component: PaginaComponent }],
        },
      ]),
    ).rejects.toThrow('Rota sem título: /grupo/pagina');
  });

  it('ignora redirecionamentos e agrupamentos e aceita páginas com título', async () => {
    await expect(
      verificarTitulosDasRotas([
        { path: '', redirectTo: 'grupo', pathMatch: 'full' },
        {
          path: 'grupo',
          children: [{ path: 'pagina', component: PaginaComponent, title: 'Página' }],
        },
      ]),
    ).resolves.toBeUndefined();
  });
});
