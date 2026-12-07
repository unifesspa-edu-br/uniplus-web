import { describe, expect, it } from 'vitest';
import { GRUPOS, montarCombobox, montarSolto } from './combobox.setup';

function digitarNoSolto(fixture: ReturnType<typeof montarSolto>, termo: string) {
  const nativo = fixture.nativeElement as HTMLElement;
  const campo = nativo.querySelector('input') as HTMLInputElement;
  campo.value = termo;
  campo.dispatchEvent(new Event('input'));
  fixture.detectChanges();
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
    digitarNoSolto(fixture, 'inexistente');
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
    digitarNoSolto(fixture, 'inexistente');
    expect(nativo.querySelector('[role="listbox"]')).toBeNull();
    expect(nativo.querySelector('.combobox__vazio')).toBeNull();
    expect(nativo.querySelector('[role="status"]')?.classList.contains('sr-only')).toBe(true);
  });
});
