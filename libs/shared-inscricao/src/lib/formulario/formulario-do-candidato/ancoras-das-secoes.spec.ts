import { ancoraDaSecao } from './ancoras-das-secoes';

describe('âncora da seção', () => {
  it('converte a chave pelo código, sem depender da posição', () => {
    expect(ancoraDaSecao('secao-DADOS_PESSOAIS_2')).toBe('ancora-secao-dados-pessoais-2');
    expect(ancoraDaSecao('outros-dados')).toBeNull();
    expect(ancoraDaSecao('curso')).toBeNull();
  });
});
