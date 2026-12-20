import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from '../../shared/motivo-da-indisponibilidade/motivo-atual-da-edicao-do-processo';
import { configurarPagina, montarPagina } from '../../../processo-seletivo.page.testing';
import { IDS_DO_MOTIVO_DA_EDICAO } from '../../../editor/motivos-da-edicao-do-processo';
import { usarPasso, type ContextoDoPasso } from './formulario-passo.testing';

describe('Identificadores no passo de formulário', () => {
  let passo: ContextoDoPasso;
  beforeEach(() => {
    TestBed.overrideProvider(MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO, {
      useValue: signal<string | null>('motivo-da-pagina'),
    });
  });
  usarPasso((contexto) => {
    passo = contexto;
  });

  beforeEach(() => {
    passo.comHabilitacao();
    passo.store.salvando.set(true);
    passo.fixture.detectChanges();
  });

  it('não repete identificadores nas duas abas durante a gravação', () => {
    const ids = Array.from(passo.host.querySelectorAll('[id]'), (elemento) => elemento.id);
    expect(ids.filter((id, indice) => ids.indexOf(id) !== indice)).toEqual([]);
  });

  it('aponta descrições para identificadores existentes ou para o aviso da página', () => {
    const ids = new Set(Array.from(passo.host.querySelectorAll('[id]'), (elemento) => elemento.id));
    const citados = Array.from(passo.host.querySelectorAll('[aria-describedby]')).flatMap(
      (elemento) => (elemento.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean),
    );
    expect(citados.filter((id) => id !== 'motivo-da-pagina' && !ids.has(id))).toEqual([]);
  });
});

describe('Identificadores do formulário na página', () => {
  beforeEach(configurarPagina);

  function paginaComEdicaoParada(): { pagina: HTMLElement; passo: HTMLElement } {
    const montagem = montarPagina();
    montagem.store.goTo(11);
    montagem.store.salvando.set(true);
    montagem.fixture.detectChanges();
    const pagina = montagem.fixture.nativeElement as HTMLElement;
    const passo = pagina.querySelector('sel-step-formulario') as HTMLElement;
    return { pagina, passo };
  }

  it('não repete na página os identificadores do passo', () => {
    const { pagina, passo } = paginaComEdicaoParada();
    const ids = [...passo.querySelectorAll('[id]')].map((elemento) => elemento.id);
    const idsDaPagina = [...pagina.querySelectorAll('[id]')].map((elemento) => elemento.id);
    for (const id of ids)
      expect(idsDaPagina.filter((existente) => existente === id)).toHaveLength(1);
  });

  it('aponta todas as descrições para elementos reais da página, incluindo o aviso', () => {
    const { pagina, passo } = paginaComEdicaoParada();
    const citados = [...passo.querySelectorAll('[aria-describedby]')].flatMap((elemento) =>
      (elemento.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean),
    );
    expect(citados).toContain(IDS_DO_MOTIVO_DA_EDICAO.acaoEmAndamento);
    const idsDaPagina = [...pagina.querySelectorAll('[id]')].map((elemento) => elemento.id);
    for (const id of citados)
      expect(idsDaPagina.filter((existente) => existente === id)).toHaveLength(1);
  });
});
