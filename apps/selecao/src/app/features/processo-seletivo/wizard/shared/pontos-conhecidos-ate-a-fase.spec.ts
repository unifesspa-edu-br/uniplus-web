import { pontosConhecidosAteAFase } from './pontos-conhecidos-ate-a-fase';

const fases = ['INSCRICAO', 'AVALIACAO', 'RESULTADO'].map((codigo) => ({ codigo }));

describe('pontosConhecidosAteAFase', () => {
  it('inclui a fase escolhida e as anteriores', () => {
    expect([...pontosConhecidosAteAFase(fases, 'AVALIACAO')]).toEqual(['INSCRICAO', 'AVALIACAO']);
  });

  it('não oferece pontos quando a fase não pertence ao processo', () => {
    expect(pontosConhecidosAteAFase(fases, 'AUSENTE').size).toBe(0);
  });
});
