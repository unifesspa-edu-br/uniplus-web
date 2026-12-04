import { rotuloDaColuna } from './rotulo-da-coluna';
import type { TrechoDoTexto } from '../leitura/blocos-do-texto';

describe('rótulo da coluna', () => {
  it('extrai texto simples, negrito, link, ênfase e quebra', () => {
    const cabecalho: TrechoDoTexto[][] = [
      [{ tipo: 'texto', texto: 'Nome' }],
      [{ tipo: 'enfaseForte', trechos: [{ tipo: 'texto', texto: 'Prazo' }] }],
      [
        {
          tipo: 'link',
          endereco: 'https://example.org',
          trechos: [{ tipo: 'texto', texto: 'Edital' }],
        },
      ],
      [
        {
          tipo: 'enfase',
          trechos: [
            { tipo: 'texto', texto: 'Data' },
            { tipo: 'quebraDeLinha' },
            { tipo: 'texto', texto: 'final' },
          ],
        },
      ],
    ];
    expect(cabecalho.map((_, indice) => rotuloDaColuna(cabecalho, indice))).toEqual([
      'Nome',
      'Prazo',
      'Edital',
      'Data final',
    ]);
    expect(rotuloDaColuna(cabecalho, 4)).toBeNull();
    expect(rotuloDaColuna([[]], 0)).toBeNull();
  });
});
