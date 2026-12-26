import { separarItens } from './separar-itens';

const LARGURA_ZERO = '\u200B';
const HIFEN_OPCIONAL = '\u00AD';

describe('separarItens: caracteres que não se veem', () => {
  it('recusa o repetido que só difere por um deles', () => {
    const { aceitos, recusados } = separarItens(`3.8; 3.${LARGURA_ZERO}8`, [], 20);

    expect(aceitos).toEqual(['3.8']);
    expect(recusados).toEqual(['3.8']);
  });

  it('ignora o item que só tem eles', () => {
    expect(separarItens(`${LARGURA_ZERO};${HIFEN_OPCIONAL}`, [], 20)).toEqual({
      aceitos: [],
      recusados: [],
      recusas: [],
    });
  });

  it('não os conta no tamanho e troca a tabulação por espaço', () => {
    const item = 'a'.repeat(18);

    expect(separarItens(`${item}${LARGURA_ZERO}\t1`, [], 20).aceitos).toEqual([`${item} 1`]);
  });
});
