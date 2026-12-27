import { encerraAcessoAoJulgamento } from './acesso-ao-julgamento';

describe('acesso ao julgamento', () => {
  it.each([403, 404])('encerra o acesso na resposta %s', (status) => {
    expect(encerraAcessoAoJulgamento(status)).toBe(true);
  });

  it.each([undefined, 401, 500])('não encerra o acesso na resposta %s', (status) => {
    expect(encerraAcessoAoJulgamento(status)).toBe(false);
  });
});
