import { beforeEach, describe, expect, it } from 'vitest';
import { montarCombobox, type CenarioDoCombobox } from './combobox.setup';

describe('combobox com opção de valor vazio', () => {
  let cenario: CenarioDoCombobox;

  beforeEach(async () => {
    cenario = await montarCombobox();
    cenario.fixture.componentInstance.grupos.set([
      {
        label: 'Cursos',
        options: [
          { value: '', label: 'Nenhuma' },
          { value: 'curso', label: 'Curso' },
        ],
      },
    ]);
    cenario.fixture.componentInstance.escolhido.set('curso');
    cenario.fixture.detectChanges();
    cenario.focar();
  });

  it('sem destaque, seta para baixo e Enter escolhem a primeira opção vazia', () => {
    expect(cenario.campo().getAttribute('aria-activedescendant')).toBeNull();

    cenario.teclar('ArrowDown');
    cenario.teclar('Enter');

    expect(cenario.fixture.componentInstance.escolhido()).toBe('');
    expect(cenario.campo().getAttribute('aria-expanded')).toBe('false');
    expect(cenario.campo().value).toBe('Nenhuma');
  });

  it('sem opção de valor vazio, o campo fechado fica vazio', () => {
    cenario.fixture.componentInstance.grupos.set([
      { label: 'Cursos', options: [{ value: 'curso', label: 'Curso' }] },
    ]);
    cenario.fixture.componentInstance.escolhido.set('');
    cenario.teclar('Escape');

    expect(cenario.campo().getAttribute('aria-expanded')).toBe('false');
    expect(cenario.campo().value).toBe('');
  });

  it('sem destaque, seta para cima aponta a última opção', () => {
    expect(cenario.campo().getAttribute('aria-activedescendant')).toBeNull();

    cenario.teclar('ArrowUp');

    const id = cenario.campo().getAttribute('aria-activedescendant');
    expect(id).not.toBeNull();
    expect(cenario.nativo.querySelector(`#${id}`)?.textContent?.trim()).toBe('Curso');
  });
});
