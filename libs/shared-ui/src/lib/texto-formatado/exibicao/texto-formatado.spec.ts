import { TestBed } from '@angular/core/testing';
import { TextoFormatadoComponent } from './texto-formatado';

it('mantem a ordem dos niveis de titulo', () => {
  const tela = exibir('# A\n\n### B\n\n## C\n\n# D\n\n### E', 4).nativeElement as HTMLElement;
  expect(Array.from(tela.querySelectorAll('h4, h5, h6'), (el) => el.tagName)).toEqual([
    'H4',
    'H5',
    'H5',
    'H4',
    'H5',
  ]);
});

function exibir(texto: string, nivel = 3) {
  const fixture = TestBed.createComponent(TextoFormatadoComponent);
  fixture.componentRef.setInput('texto', texto);
  fixture.componentRef.setInput('nivelDoPrimeiroTitulo', nivel);
  fixture.detectChanges();
  return fixture;
}

it('aplica a classe visual ao nível de cada título', () => {
  const tela = exibir('# Um\n\n## Dois\n\n### Três\n\n#### Quatro').nativeElement as HTMLElement;
  expect(tela.querySelector('h3.u-h3')?.textContent).toContain('Um');
  expect(tela.querySelector('h4.u-h4')?.textContent).toContain('Dois');
  expect(tela.querySelector('h5.u-h4')?.textContent).toContain('Três');
  expect(tela.querySelector('h6.u-h4')?.textContent).toContain('Quatro');
});

it('apresenta parágrafo e ênfases', () => {
  const tela = exibir('Parágrafo com *ênfase* e **força**.').nativeElement as HTMLElement;
  expect(tela.querySelector('p')?.textContent).toContain('Parágrafo');
  expect(tela.querySelector('em')?.textContent).toBe('ênfase');
  expect(tela.querySelector('strong')?.textContent).toBe('força');
});

it('declara o papel das listas', () => {
  const tela = exibir('- Item\n\n1. Outro').nativeElement as HTMLElement;
  expect(tela.querySelector('ul.u-list li')?.textContent).toContain('Item');
  expect(tela.querySelector('ol.u-list.u-list--ordered li')?.textContent).toContain('Outro');
});

it('apresenta tabela com cabeçalho e alinhamento', () => {
  const tela = exibir('| A | B |\n| :--- | ---: |\n| um | dois |').nativeElement as HTMLElement;
  expect(tela.querySelectorAll('th[scope="col"]')).toHaveLength(2);
  expect(tela.querySelector('th[data-alinhamento="direita"]')).not.toBeNull();
});

it('apresenta os quatro destaques com ícones acessíveis', () => {
  const texto = ['INFORMACAO', 'ERRO', 'ATENCAO', 'SUCESSO']
    .map((tipo) => `> [!${tipo}]\n> Texto`)
    .join('\n\n');
  const tela = exibir(texto).nativeElement as HTMLElement;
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
  expect(tela.querySelector('h4')?.textContent).toContain('Quatro');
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
