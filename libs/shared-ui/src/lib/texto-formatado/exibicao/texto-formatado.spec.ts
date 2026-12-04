import { TestBed } from '@angular/core/testing';
import { TextoFormatadoComponent } from './texto-formatado';

function exibir(texto: string, nivel = 3) {
  const fixture = TestBed.createComponent(TextoFormatadoComponent);
  fixture.componentRef.setInput('texto', texto);
  fixture.componentRef.setInput('nivelDoPrimeiroTitulo', nivel);
  fixture.detectChanges();
  return fixture;
}

describe('TextoFormatadoComponent', () => {
  it('apresenta blocos, trechos, tabela e destaques', () => {
    const fixture = exibir(`# Título

Parágrafo com *ênfase* e **força**.

- Item

| A | B |
| :--- | ---: |
| um | dois |

> [!INFORMACAO]
> Informação útil

> [!ERRO]
> Erro descrito

> [!ATENCAO]
> Atenção necessária

> [!SUCESSO]
> Tudo certo`);
    const tela = fixture.nativeElement as HTMLElement;
    expect(tela.querySelector('h3')?.textContent).toContain('Título');
    expect(tela.querySelector('em')?.textContent).toBe('ênfase');
    expect(tela.querySelector('strong')?.textContent).toBe('força');
    expect(tela.querySelector('ul li')?.textContent).toContain('Item');
    expect(tela.querySelectorAll('th[scope="col"]')).toHaveLength(2);
    expect(tela.querySelector('th[data-alinhamento="direita"]')).not.toBeNull();
    const destaques = tela.querySelectorAll('[role="note"]');
    expect(destaques).toHaveLength(4);
    ['Informação', 'Erro', 'Atenção', 'Sucesso'].forEach((rotulo, i) => {
      expect(destaques[i].textContent).toContain(rotulo);
      expect(destaques[i].querySelector('svg[aria-hidden="true"]')).not.toBeNull();
    });
    expect(tela.querySelector('[style], mask')).toBeNull();
  });

  it('desloca títulos e mantém os níveis recusados como parágrafo', () => {
    const tela = exibir('# Um\n\n#### Quatro\n\n##### Cinco\n\n###### Seis')
      .nativeElement as HTMLElement;
    expect(tela.querySelector('h3')?.textContent).toContain('Um');
    expect(tela.querySelector('h6')?.textContent).toContain('Quatro');
    expect(tela.querySelectorAll('p')).toHaveLength(2);
    expect(tela.textContent).toContain('Cinco');
    expect(tela.textContent).toContain('Seis');
  });

  it('expõe links externos e de email adequadamente', () => {
    const tela = exibir('[Site](https://example.org) [Correio](mailto:contato@example.org)')
      .nativeElement as HTMLElement;
    const links = tela.querySelectorAll('a');
    expect(links[0].target).toBe('_blank');
    expect(links[0].rel).toBe('noopener noreferrer');
    expect(links[0].textContent).toContain('abre em nova aba');
    expect(links[1].hasAttribute('target')).toBe(false);
  });

  it('atualiza a exibição quando o texto muda', () => {
    const fixture = exibir('Antes');
    fixture.componentRef.setInput('texto', '**Depois**');
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('strong')?.textContent).toBe(
      'Depois',
    );
  });
});
