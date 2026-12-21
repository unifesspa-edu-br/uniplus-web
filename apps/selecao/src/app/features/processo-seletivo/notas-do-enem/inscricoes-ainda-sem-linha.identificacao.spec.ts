import { afterEach, describe, expect, it } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { FERNANDA } from '../../inscricoes/inscricoes-do-processo.testing';
import { atualizar, configurar, ROTA } from './inscricoes-ainda-sem-linha.testing';

describe('Identificação nas inscrições ainda sem linha', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('apresenta as identificações e associa a célula mesclada aos cabeçalhos', async () => {
    const { fixture, controller } = configurar();
    await atualizar(fixture);
    controller
      .expectOne((r) => r.url === ROTA)
      .flush([
        FERNANDA,
        { ...FERNANDA, id: 'helena', nome: null },
        { ...FERNANDA, id: 'sem-identificacao', nome: null, cpf: null },
        { ...FERNANDA, id: 'somente-nome', cpf: null },
      ]);
    await atualizar(fixture);
    const table = (fixture.nativeElement as HTMLElement).querySelector('table') as HTMLTableElement;
    expect(Array.from(table.querySelectorAll('th'), (th) => th.textContent?.trim())).toEqual([
      'Inscrição',
      'Nome',
      'CPF',
      'Cursos',
    ]);
    const rows = table.querySelectorAll('tbody tr');
    expect((rows[0].querySelector('[data-label="Nome"]') as HTMLElement).textContent?.trim()).toBe(
      FERNANDA.nome?.valor,
    );
    expect((rows[0].querySelector('[data-label="CPF"]') as HTMLElement).textContent?.trim()).toBe(
      FERNANDA.cpf?.valor,
    );
    expect((rows[1].querySelector('[data-label="Nome"]') as HTMLElement).textContent?.trim()).toBe(
      'Nome não informado',
    );
    expect((rows[1].querySelector('[data-label="CPF"]') as HTMLElement).textContent?.trim()).toBe(
      FERNANDA.cpf?.valor,
    );
    const celula = rows[2].querySelector('[data-label="Nome e CPF"]') as HTMLTableCellElement;
    expect(celula.getAttribute('colspan')).toBe('2');
    expect(celula.textContent?.trim()).toBe('Nome e CPF não informados');
    expect(rows[2].textContent?.match(/Nome e CPF não informados/g)).toHaveLength(1);
    const ids = (celula.getAttribute('headers') as string).split(' ');
    expect(ids).toEqual(['inscricoes-sem-linha-nome', 'inscricoes-sem-linha-cpf']);
    expect(ids.every((id) => table.querySelector(`th[id="${id}"]`))).toBe(true);
    expect((rows[3].querySelectorAll('td')[2].textContent as string).trim()).toBe('');
    expect(rows[3].querySelectorAll('td')[2].hasAttribute('data-label')).toBe(false);
    expect(table.textContent).not.toContain('Sem permissão');
    controller.verify();
  });

  it('associa o aviso apenas ao nome quando nenhum CPF está presente', async () => {
    const { fixture, controller } = configurar();
    await atualizar(fixture);
    controller
      .expectOne((r) => r.url === ROTA)
      .flush([
        { ...FERNANDA, cpf: null },
        { ...FERNANDA, id: 'sem-identificacao', nome: null, cpf: null },
      ]);
    await atualizar(fixture);
    const table = (fixture.nativeElement as HTMLElement).querySelector('table') as HTMLTableElement;
    expect(Array.from(table.querySelectorAll('th'), (th) => th.textContent?.trim())).toEqual([
      'Inscrição',
      'Nome',
      'Cursos',
    ]);
    const celula = table.querySelector('[data-label="Nome e CPF"]') as HTMLTableCellElement;
    expect(celula.getAttribute('colspan')).toBe('1');
    expect(celula.getAttribute('headers')).toBe('inscricoes-sem-linha-nome');
    expect(table.querySelector(`th[id="${celula.getAttribute('headers')}"]`)).not.toBeNull();
    expect(celula.textContent?.trim()).toBe('Nome e CPF não informados');
    controller.verify();
  });

  it('oculta nome e CPF quando ambos estão vazios', async () => {
    const { fixture, controller } = configurar();
    await atualizar(fixture);
    controller
      .expectOne((r) => r.url === ROTA)
      .flush([{ ...FERNANDA, nome: { valor: '   ' }, cpf: { valor: '', podeRevelar: false } }]);
    await atualizar(fixture);
    const table = (fixture.nativeElement as HTMLElement).querySelector('table') as HTMLTableElement;
    expect(Array.from(table.querySelectorAll('th'), (th) => th.textContent?.trim())).toEqual([
      'Inscrição',
      'Cursos',
    ]);
    expect(table.textContent).not.toContain('Nome e CPF não informados');
    controller.verify();
  });

  it('mostra nome não informado e CPF quando apenas o CPF está presente', async () => {
    const { fixture, controller } = configurar();
    await atualizar(fixture);
    controller.expectOne((r) => r.url === ROTA).flush([{ ...FERNANDA, nome: { valor: '   ' } }]);
    await atualizar(fixture);
    const table = (fixture.nativeElement as HTMLElement).querySelector('table') as HTMLTableElement;
    expect(Array.from(table.querySelectorAll('th'), (th) => th.textContent?.trim())).toEqual([
      'Inscrição',
      'Nome',
      'CPF',
      'Cursos',
    ]);
    expect(table.querySelector('[data-label="Nome"]')?.textContent?.trim()).toBe(
      'Nome não informado',
    );
    controller.verify();
  });
});
