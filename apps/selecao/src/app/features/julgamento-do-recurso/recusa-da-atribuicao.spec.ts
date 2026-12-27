import { recursoDeixouDeEstarComVoce } from './recusa-da-atribuicao';

describe('Recusa da atribuição', () => {
  it.each([
    ['uniplus.selecao.recurso.nao_esta_com_voce', true],
    ['uniplus.selecao.recurso.atribuicao_mudou', true],
    ['outra_recusa', false],
    [undefined, false],
  ])('identifica se o recurso deixou de estar com quem consulta: %s', (codigo, esperado) => {
    expect(recursoDeixouDeEstarComVoce(codigo)).toBe(esperado);
  });
});
