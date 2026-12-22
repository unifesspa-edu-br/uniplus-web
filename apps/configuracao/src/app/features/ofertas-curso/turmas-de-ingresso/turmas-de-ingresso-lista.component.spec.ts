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

  function montar(turmas: readonly TurmaDeIngressoDto[]): HTMLElement {
    fixture.componentRef.setInput('turmas', turmas);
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

  it('sem turmas, diz que a oferta ainda não tem nenhuma, sem tabela', () => {
    const raiz = montar([]);

    expect(raiz.querySelector('table')).toBeNull();
    expect(raiz.querySelector('ui-empty-state h3')?.textContent).toContain(
      'Nenhuma turma de ingresso cadastrada',
    );
  });
});
