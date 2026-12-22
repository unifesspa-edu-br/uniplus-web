import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TurmaDeIngressoDto } from '@uniplus/shared-data/configuracao';
import { beforeEach, describe, expect, it } from 'vitest';
import { TurmasDeIngressoListaComponent } from './turmas-de-ingresso-lista.component';
import { PRIMEIRA_TURMA, SEGUNDA_TURMA } from './turmas-de-ingresso.testing';

describe('TurmasDeIngressoListaComponent', () => {
  let fixture: ComponentFixture<TurmasDeIngressoListaComponent>;

  beforeEach(() => {
    fixture = TestBed.createComponent(TurmasDeIngressoListaComponent);
  });

  function montar(
    turmas: readonly TurmaDeIngressoDto[],
    entradas: Record<string, boolean> = {},
  ): HTMLElement {
    const padrao = { podeManter: false, gravando: false, carregando: false };
    for (const [nome, valor] of Object.entries({ turmas, ...padrao, ...entradas })) {
      fixture.componentRef.setInput(nome, valor);
    }
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  const textos = (raiz: ParentNode, seletor: string): string[] =>
    Array.from(raiz.querySelectorAll(seletor), (item) => item.textContent?.trim() ?? '');

  it('mostra cada turma nas colunas, com o período por extenso, na ordem recebida', () => {
    const raiz = montar([PRIMEIRA_TURMA, SEGUNDA_TURMA]);

    expect(textos(raiz, 'th[scope="col"]')).toEqual([
      'Número',
      'Nome',
      'Ano de ingresso',
      'Período de ingresso',
      'Total de vagas',
      'Currículo no SIGAA',
    ]);
    expect(textos(raiz, 'tbody tr:nth-child(1) td')).toEqual([
      '1',
      'Medicina 2027 — turma 1',
      '2027',
      '2 — semestre regular',
      '15',
      '6412',
    ]);
    expect(textos(raiz, 'tbody tr:nth-child(2) td')[3]).toBe('4 — semestre regular');
  });

  it('identifica cada linha pela turma e dá nome à tabela', () => {
    const raiz = montar([PRIMEIRA_TURMA, SEGUNDA_TURMA]);

    expect(
      Array.from(raiz.querySelectorAll('tbody tr'), (linha) => linha.getAttribute('data-turma-id')),
    ).toEqual([PRIMEIRA_TURMA.id, SEGUNDA_TURMA.id]);
    expect(raiz.querySelector('caption')?.textContent).toContain('Turmas de ingresso');
  });

  it('cada célula repete o título da coluna para a tela estreita', () => {
    const raiz = montar([PRIMEIRA_TURMA]);

    expect(
      Array.from(raiz.querySelectorAll('tbody td'), (celula) => celula.getAttribute('data-label')),
    ).toEqual(textos(raiz, 'th[scope="col"]'));
  });

  it('a tabela que rola na horizontal é alcançável pelo teclado e tem nome', () => {
    const regiao = montar([PRIMEIRA_TURMA]).querySelector('.table-responsive');

    expect(regiao?.getAttribute('role')).toBe('region');
    expect(regiao?.getAttribute('tabindex')).toBe('0');
    expect(regiao?.getAttribute('aria-label')).toBe('Turmas cadastradas');
  });

  it('só de consulta, não tem botão algum', () => {
    const raiz = montar([PRIMEIRA_TURMA]);

    expect(raiz.querySelectorAll('button')).toHaveLength(0);
  });

  it('quem mantém ofertas cadastra pela lista, e edita e remove pela linha', () => {
    const raiz = montar([PRIMEIRA_TURMA, SEGUNDA_TURMA], { podeManter: true });
    const pedidos: (string | null)[] = [];
    fixture.componentInstance.cadastrar.subscribe(() => pedidos.push(null));
    fixture.componentInstance.editar.subscribe((turma) => pedidos.push(turma.id));
    fixture.componentInstance.remover.subscribe((turma) => pedidos.push(`remover ${turma.id}`));

    raiz.querySelector<HTMLButtonElement>('#cfg-turmas-nova')?.click();
    raiz.querySelector<HTMLButtonElement>('[aria-label="Editar turma 2 de 2027"]')?.click();
    raiz.querySelector<HTMLButtonElement>('[aria-label="Remover turma 1 de 2027"]')?.click();

    expect(pedidos).toEqual([null, SEGUNDA_TURMA.id, `remover ${PRIMEIRA_TURMA.id}`]);
    expect(textos(raiz, 'th[scope="col"]').at(-1)).toBe('Ações');
  });

  it('com a lista sendo gravada, recusa cadastro, edição e remoção e diz o motivo', () => {
    const raiz = montar([PRIMEIRA_TURMA], { podeManter: true, gravando: true });
    let pedidos = 0;
    fixture.componentInstance.cadastrar.subscribe(() => (pedidos += 1));
    fixture.componentInstance.editar.subscribe(() => (pedidos += 1));
    fixture.componentInstance.remover.subscribe(() => (pedidos += 1));
    const nova = raiz.querySelector<HTMLButtonElement>('#cfg-turmas-nova');
    const editar = raiz.querySelector<HTMLButtonElement>('[aria-label="Editar turma 1 de 2027"]');

    const remover = raiz.querySelector<HTMLButtonElement>('[aria-label="Remover turma 1 de 2027"]');

    nova?.click();
    editar?.click();
    remover?.click();

    for (const botao of [nova, editar, remover]) {
      expect(botao?.getAttribute('aria-disabled')).toBe('true');
      expect(botao?.disabled).toBe(false);
      const motivo = raiz.querySelector(`#${botao?.getAttribute('aria-describedby')}`);
      expect(motivo?.textContent).toContain('A lista de turmas está sendo atualizada.');
    }
    expect(pedidos).toBe(0);
  });

  it('sem turmas, diz que a oferta ainda não tem nenhuma, sem tabela', () => {
    const raiz = montar([]);

    expect(raiz.querySelector('table')).toBeNull();
    expect(raiz.querySelector('ui-empty-state h3')?.textContent).toContain(
      'Nenhuma turma de ingresso cadastrada',
    );
  });
});
