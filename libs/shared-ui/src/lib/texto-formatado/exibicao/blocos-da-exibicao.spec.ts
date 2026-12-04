import { TestBed } from '@angular/core/testing';
import { TextoFormatadoComponent } from './texto-formatado';
import { TrechosDoTextoComponent } from './trechos-do-texto';

function exibir(texto: string, nivel = 3) {
  const fixture = TestBed.createComponent(TextoFormatadoComponent);
  fixture.componentRef.setInput('texto', texto);
  fixture.componentRef.setInput('nivelDoPrimeiroTitulo', nivel);
  fixture.detectChanges();
  return fixture;
}

describe('conteúdo da exibição', () => {
  it.each(['INFORMACAO', 'ERRO', 'ATENCAO', 'SUCESSO'])(
    'exibe texto, lista e tabela no destaque %s',
    (tipo) => {
      const fixture = exibir(
        `> [!${tipo}]\n> Texto\n>\n> - Item\n>\n> | A | B |\n> | - | - |\n> | um | dois |`,
      );
      const destaque = (fixture.nativeElement as HTMLElement).querySelector('[role="note"]');
      expect(destaque?.textContent).toContain('Texto');
      expect(destaque?.querySelector('li')?.textContent).toContain('Item');
      expect(destaque?.querySelector('td')?.textContent).toContain('um');
    },
  );

  it('preserva início de lista numerada e lista aninhada', () => {
    const tela = exibir('3. Primeiro\n4. Segundo\n   - Filho').nativeElement as HTMLElement;
    expect(tela.querySelector('ol')?.getAttribute('start')).toBe('3');
    expect(tela.querySelector('ol li ul li')?.textContent).toContain('Filho');
  });

  it('identifica os três alinhamentos e nomeia a região da tabela', () => {
    const tela = exibir('| A | B | C |\n| :--- | :---: | ---: |\n| um | dois | três |')
      .nativeElement as HTMLElement;
    const regioes = tela.querySelector('[role="region"][tabindex="0"]');
    expect(regioes?.getAttribute('aria-label')).toContain('Tabela do texto');
    expect(Array.from(tela.querySelectorAll('th')).map((th) => th.dataset['alinhamento'])).toEqual([
      'esquerda',
      'centro',
      'direita',
    ]);
  });

  it('exibe marcações recusadas como texto', () => {
    const tela = exibir(
      '[ruim](javascript:alert(1)) ![figura](https://exemplo.org/a) `código` ~~tachado~~ <b>html</b>\n\n```\nbloco\n```',
    ).nativeElement as HTMLElement;
    for (const texto of ['ruim', 'figura', 'código', 'tachado', '<b>html</b>', 'bloco'])
      expect(tela.textContent).toContain(texto);
    expect(tela.querySelector('a, img, code, del, b')).toBeNull();
  });

  it('recusa endereço inválido recebido por um trecho', () => {
    const fixture = TestBed.createComponent(TrechosDoTextoComponent);
    fixture.componentRef.setInput('trechos', [
      {
        tipo: 'link',
        endereco: 'javascript:x',
        trechos: [{ tipo: 'texto', texto: 'texto seguro' }],
      },
    ]);
    fixture.detectChanges();
    const tela = fixture.nativeElement as HTMLElement;
    expect(tela.textContent).toContain('texto seguro');
    expect(tela.querySelector('a')).toBeNull();
  });

  it.each([3, 5])('desloca e limita os quatro títulos a partir de %i', (nivel) => {
    const tela = exibir('# Um\n\n## Dois\n\n### Três\n\n#### Quatro', nivel)
      .nativeElement as HTMLElement;
    const titulos = Array.from(tela.querySelectorAll('h2, h3, h4, h5, h6'));
    expect(titulos.map((titulo) => titulo.tagName)).toEqual(
      [0, 1, 2, 3].map((deslocamento) => `H${Math.min(6, nivel + deslocamento)}`),
    );
  });

  it('limita o título ao nível mínimo', () => {
    const tela = exibir('# Título', 1).nativeElement as HTMLElement;
    expect(tela.querySelector('h2')?.textContent).toContain('Título');
  });

  it('atualiza o nível inicial após renderizar', () => {
    const fixture = exibir('# Título', 3);
    fixture.componentRef.setInput('nivelDoPrimeiroTitulo', 5);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('h5')?.textContent).toContain(
      'Título',
    );
  });

  it.each(['>'.repeat(150)])('exibe aninhamento excessivo como texto simples', (texto) => {
    const tela = exibir(texto).nativeElement as HTMLElement;
    expect(tela.querySelector('p')?.textContent).toBe(texto);
    expect(tela.querySelector('blockquote, a')).toBeNull();
  });
});
