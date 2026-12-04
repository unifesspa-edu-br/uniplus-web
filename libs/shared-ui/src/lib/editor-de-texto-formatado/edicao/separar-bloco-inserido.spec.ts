import { aplicado } from './resultado-de-teste';
import { lerTexto } from '@uniplus/shared-ui/texto-formatado';
import { aplicarComando, type ComandoDeFormatacao } from './aplicar-comando';

function verificar(comando: Exclude<ComandoDeFormatacao, 'link'>, tipo: string): void {
  const texto = 'Antes | valor\nCentro\nDepois > valor';
  const inicio = texto.indexOf('Centro');
  const resultado = aplicado(aplicarComando({ texto, inicio, fim: inicio + 6 }, comando));
  expect(resultado.texto).toContain('Antes | valor\n\n');
  expect(resultado.texto).toContain('\n\nDepois > valor');
  expect(lerTexto(resultado.texto).blocos).toMatchObject([
    { tipo: 'paragrafo', trechos: [{ texto: 'Antes | valor' }] },
    { tipo },
    { tipo: 'paragrafo', trechos: [{ texto: 'Depois > valor' }] },
  ]);
}

describe('separacao de blocos', () => {
  it('separa tabela', () => verificar('tabela', 'tabela'));
  it('separa destaque', () => verificar('atencao', 'destaque'));
  it('separa lista', () => verificar('lista', 'lista'));
  it('separa lista numerada', () => verificar('numerada', 'lista'));
  it('separa titulo', () => verificar('titulo', 'titulo'));
  it('separa subtitulo', () => verificar('subtitulo', 'titulo'));

  it('preserva separacao existente e CRLF', () => {
    const texto = 'Antes\r\n\r\nCentro\r\n\r\nDepois';
    const inicio = texto.indexOf('Centro');
    const resultado = aplicado(aplicarComando({ texto, inicio, fim: inicio + 6 }, 'tabela'));
    expect(resultado.texto).toBe(
      'Antes\r\n\r\n| Coluna 1 | Coluna 2 |\r\n| --- | --- |\r\n| Centro | Texto |\r\n\r\nDepois',
    );
    expect(resultado.inicio).toBe(resultado.texto.indexOf('\r\n\r\nDepois'));
  });

  it('separa tabela inserida no meio de uma linha', () => {
    const texto = 'Antes | Depois';
    const resultado = aplicado(aplicarComando({ texto, inicio: 6, fim: 6 }, 'tabela'));
    expect(resultado.texto).toContain('Antes \n\n| Coluna 1');
    expect(resultado.texto).toContain('| Texto | Texto |\n\n| Depois');
  });

  it('separa itens de lista vizinhos e preserva a selecao', () => {
    const texto = '- Antes\nCentro\n- Depois';
    const inicio = texto.indexOf('Centro');
    const resultado = aplicado(aplicarComando({ texto, inicio, fim: inicio + 6 }, 'lista'));
    expect(resultado.texto).toBe('- Antes\n\n- Centro\n\n- Depois');
    expect(resultado.texto.slice(resultado.inicio, resultado.fim)).toBe('Centro');
  });
});
