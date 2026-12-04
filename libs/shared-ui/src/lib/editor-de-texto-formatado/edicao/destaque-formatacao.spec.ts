import { lerTexto } from '@uniplus/shared-ui/texto-formatado';
import { aplicarComando, type ComandoDeFormatacao } from './aplicar-comando';

function aplicar(texto: string, comando: ComandoDeFormatacao): string {
  return aplicarComando({ texto, inicio: 0, fim: texto.length }, comando).texto;
}

describe('formatacao de destaque', () => {
  it('aplica negrito ao destaque inteiro e preserva a leitura', () => {
    const resultado = aplicar('> [!ATENCAO]\n> Aviso importante', 'negrito');
    expect(resultado).toBe('> [!ATENCAO]\n> **Aviso importante**');
    expect(lerTexto(resultado)).toEqual({
      blocos: [
        {
          tipo: 'destaque',
          destaque: 'atencao',
          blocos: [
            {
              tipo: 'paragrafo',
              trechos: [
                {
                  tipo: 'enfaseForte',
                  trechos: [{ tipo: 'texto', texto: 'Aviso importante' }],
                },
              ],
            },
          ],
        },
      ],
      avisos: [],
    });
  });

  it('aplica italico ao destaque inteiro', () => {
    expect(aplicar('> [!ATENCAO]\n> Aviso importante', 'italico')).toBe(
      '> [!ATENCAO]\n> *Aviso importante*',
    );
  });

  it('recusa marcar citação aninhada em destaque que a leitura não aceita', () => {
    const texto = '> [!erro]\n> primeira\n>\n> > segunda';
    const resultado = aplicar(texto, 'negrito');
    expect(resultado).toBe(texto);
    expect(lerTexto(resultado)).toEqual(lerTexto(texto));
  });

  it.each([
    ['negrito', '**', 'enfaseForte'],
    ['italico', '*', 'enfase'],
  ] as const)('aplica %s ao destaque de informação suportado', (comando, marca, tipo) => {
    const resultado = aplicar('> [!INFORMACAO]\n> texto', comando);
    expect(resultado).toBe(`> [!INFORMACAO]\n> ${marca}texto${marca}`);
    expect(lerTexto(resultado)).toMatchObject({
      avisos: [],
      blocos: [
        {
          tipo: 'destaque',
          blocos: [{ tipo: 'paragrafo', trechos: [{ tipo, trechos: [{ texto: 'texto' }] }] }],
        },
      ],
    });
  });

  it.each(['INFORMACAO', 'ERRO', 'ATENCAO', 'SUCESSO'])('preserva a declaracao %s', (tipo) => {
    expect(aplicar(`> [!${tipo}]`, 'negrito')).toBe(`> [!${tipo}]`);
  });

  it('formata selecao parcial do conteudo', () => {
    const texto = '> [!ATENCAO]\n> Aviso importante';
    const inicio = texto.indexOf('importante');
    expect(aplicarComando({ texto, inicio, fim: texto.length }, 'negrito').texto).toBe(
      '> [!ATENCAO]\n> Aviso **importante**',
    );
  });
});
