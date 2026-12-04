import { aplicado } from './resultado-de-teste';
import { lerTexto } from '@uniplus/shared-ui/texto-formatado';
import { aplicarComando } from './aplicar-comando';

describe('formatacao de estruturas', () => {
  it.each(['negrito', 'italico'] as const)('preserva lista aninhada com %s', (comando) => {
    const texto = '- item\n    - subitem';
    const marca = comando === 'negrito' ? '**' : '*';
    const resultado = aplicado(
      aplicarComando({ texto, inicio: 0, fim: texto.length }, comando),
    ).texto;
    expect(resultado).toBe(`- ${marca}item${marca}\n    - ${marca}subitem${marca}`);
    expect(lerTexto(resultado).blocos[0]).toMatchObject({
      tipo: 'lista',
      itens: [[{ tipo: 'paragrafo' }, { tipo: 'lista' }]],
    });
  });

  it('separa destaque do paragrafo seguinte', () => {
    const texto = 'Primeira linha\nSegunda linha';
    const resultado = aplicado(aplicarComando({ texto, inicio: 0, fim: 14 }, 'atencao')).texto;
    expect(resultado).toBe('> [!ATENCAO]\n> Primeira linha\n\nSegunda linha');
    expect(lerTexto(resultado).blocos.map((bloco) => bloco.tipo)).toEqual([
      'destaque',
      'paragrafo',
    ]);
  });

  it.each(['negrito', 'italico'] as const)('preserva tabela com %s', (comando) => {
    const texto = '| Nome | Idade |\n| --- | --- |\n| Ana |  |';
    const marca = comando === 'negrito' ? '**' : '*';
    const resultado = aplicado(
      aplicarComando({ texto, inicio: 0, fim: texto.length }, comando),
    ).texto;
    expect(resultado).toBe(
      `| ${marca}Nome${marca} | ${marca}Idade${marca} |\n| --- | --- |\n| ${marca}Ana${marca} |  |`,
    );
    expect(lerTexto(resultado).blocos.map((bloco) => bloco.tipo)).toEqual(['tabela']);
  });
});
