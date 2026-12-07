import { describe, expect, it } from 'vitest';
import { digitar, GRUPOS, montarCombobox, montarSolto } from './combobox.setup';

function montarComMunicipioEscolhido() {
  const fixture = montarSolto({
    rotulo: 'Município',
    grupos: [{ label: 'Municípios', options: [{ value: 'maraba', label: 'Marabá' }] }],
    buscaExterna: true,
    contagemVisivel: false,
  });
  fixture.componentRef.setInput('value', 'maraba');
  fixture.componentRef.setInput('estadoDaBusca', 'Nenhum município com esse nome.');
  return fixture;
}

function conferirOpcaoEscolhida(nativo: HTMLElement) {
  const opcoes = nativo.querySelectorAll('[role="option"]');
  expect(opcoes).toHaveLength(1);
  expect(opcoes[0].textContent?.trim()).toBe('Marabá');
  expect(opcoes[0].getAttribute('aria-selected')).toBe('true');
}

describe('combobox sem resultado', () => {
  it('anuncia a ausência de opções mesmo sem busca digitada', () => {
    const fixture = montarSolto({ rotulo: 'Documentos', grupos: [] });
    const nativo = fixture.nativeElement as HTMLElement;
    nativo.querySelector('input')?.dispatchEvent(new Event('focus'));
    fixture.detectChanges();
    expect(nativo.querySelector('[role="listbox"]')).toBeNull();
    expect(nativo.querySelector('[role="status"]')?.textContent?.trim()).toBe('Nada encontrado.');
  });

  it('anuncia uma única mensagem no status permanente e permite voltar a escolher', async () => {
    const cenario = await montarCombobox();
    const status = cenario.nativo.querySelector('[role="status"]');
    expect(status).not.toBeNull();
    cenario.digitar('inexistente');
    expect(cenario.nativo.querySelector('[role="listbox"]')).toBeNull();
    expect(cenario.campo().getAttribute('aria-expanded')).toBe('false');
    expect(cenario.nativo.querySelector('[role="status"]')).toBe(status);
    expect(status?.textContent?.trim()).toBe('Nada encontrado.');
    expect(cenario.nativo.textContent?.match(/Nada encontrado\./g)).toHaveLength(1);
    expect(status?.classList.contains('field__hint')).toBe(true);
    cenario.digitar('cpf');
    expect(cenario.nativo.querySelector('[role="listbox"]')).not.toBeNull();
    cenario.teclar('ArrowDown');
    cenario.teclar('Enter');
    expect(cenario.fixture.componentInstance.escolhido()).toBe('cpf');
  });

  it('mostra a mensagem flutuante quando a contagem está oculta', () => {
    const fixture = montarSolto({ rotulo: 'Documentos', grupos: GRUPOS, contagemVisivel: false });
    const nativo = fixture.nativeElement as HTMLElement;
    const status = nativo.querySelector('[role="status"]');
    expect(status?.classList.contains('sr-only')).toBe(true);
    digitar(fixture, 'inexistente');
    expect(status?.classList.contains('combobox__vazio')).toBe(true);
    expect(status?.textContent?.trim()).toBe('Nada encontrado.');
  });

  it('não mostra caixa vazia quando a busca externa falha', () => {
    const fixture = montarSolto({
      rotulo: 'Município',
      grupos: [],
      buscaExterna: true,
      contagemVisivel: false,
      textoSemResultado: '',
    });
    const nativo = fixture.nativeElement as HTMLElement;
    digitar(fixture, 'inexistente');
    expect(nativo.querySelector('[role="listbox"]')).toBeNull();
    expect(nativo.querySelector('.combobox__vazio')).toBeNull();
    expect(nativo.querySelector('[role="status"]')?.classList.contains('sr-only')).toBe(true);
  });
  it('mostra o estado da busca junto à opção já escolhida', () => {
    const fixture = montarComMunicipioEscolhido();
    digitar(fixture, 'inexistente');
    const nativo = fixture.nativeElement as HTMLElement;
    const linha = nativo.querySelector('.combobox__estado-na-lista');
    expect(linha?.textContent?.trim()).toBe('Nenhum município com esse nome.');
    expect(linha?.getAttribute('aria-hidden')).toBe('true');
    expect(nativo.querySelector('[role="status"]')?.textContent?.trim()).toBe(
      linha?.textContent?.trim(),
    );
    conferirOpcaoEscolhida(nativo);
  });

  it('não mostra a linha sem termo ou sem estado de busca', () => {
    const fixture = montarSolto({ rotulo: 'Município', grupos: GRUPOS, buscaExterna: true });
    const nativo = fixture.nativeElement as HTMLElement;
    fixture.componentRef.setInput('estadoDaBusca', 'Nenhum município com esse nome.');
    digitar(fixture, '');
    expect(nativo.querySelector('.combobox__estado-na-lista')).toBeNull();
    digitar(fixture, 'inexistente');
    for (const estado of ['', null]) {
      fixture.componentRef.setInput('estadoDaBusca', estado);
      fixture.detectChanges();
      expect(nativo.querySelector('.combobox__estado-na-lista')).toBeNull();
    }
  });
});
