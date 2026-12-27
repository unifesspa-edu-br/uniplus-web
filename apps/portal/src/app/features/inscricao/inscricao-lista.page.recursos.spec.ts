import { afterEach, describe, expect, it } from 'vitest';
import { CenarioDaListaDeInscricoes, INSCRICOES } from './inscricao-lista.page.testing';

describe('acesso aos recursos pela lista de inscrições', () => {
  const cenario = CenarioDaListaDeInscricoes.preparar();
  afterEach(() => cenario.restaurar());

  it('oferece o link para inscrições enviadas na lista e nos cartões', async () => {
    await cenario.carregar(INSCRICOES);
    expect(cenario.itens()[0].querySelector('a[href$="/recursos"]')).toBeNull();
    expect(cenario.itens()[1].querySelector('a[href$="/recursos"]')?.getAttribute('href')).toBe(
      '/inscricao/p2/recursos',
    );
    cenario.escolherVisao('cards');
    cenario.fixture.detectChanges();
    expect(cenario.tela().querySelector('article a[href="/inscricao/p2/recursos"]')).not.toBeNull();
  });
});
