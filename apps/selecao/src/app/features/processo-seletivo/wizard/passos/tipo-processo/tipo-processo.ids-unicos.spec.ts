import { HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { apiOk } from '@uniplus/shared-core/http';
import { TiposProcessoApi } from '@uniplus/shared-data/configuracao';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  configurarPagina,
  idsRepetidos,
  montarPagina,
} from '../../../processo-seletivo.page.testing';
import { ID_DO_AVISO_JA_CRIADO } from './tipo-processo.component';

function verificarDescricoes(pagina: HTMLElement, passo: HTMLElement): void {
  expect(passo.querySelector('fieldset')?.getAttribute('aria-describedby')).toBeTruthy();
  const ids = [...pagina.querySelectorAll('[id]')].map((elemento) => elemento.id);
  const citados = [...passo.querySelectorAll('[aria-describedby]')].flatMap((elemento) =>
    (elemento.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean),
  );
  for (const id of citados) expect(ids.filter((existente) => existente === id)).toHaveLength(1);
}

function verificarAvisoUnico(pagina: HTMLElement): void {
  expect(pagina.querySelectorAll(`[id="${ID_DO_AVISO_JA_CRIADO}"]`)).toHaveLength(1);
}

describe('Identificadores do tipo na página', () => {
  beforeEach(async () => {
    await configurarPagina();
    TestBed.overrideProvider(TiposProcessoApi, {
      useValue: {
        listar: () =>
          of(
            apiOk([{ id: 'tipo', codigo: 'T', nome: 'Tipo', ativo: true }], 200, new HttpHeaders()),
          ),
      },
    });
  });
  it.each(['criado', 'sem resposta', 'salvando'])('aponta ids únicos no estado %s', (estado) => {
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const { fixture, store } = montarPagina();
    if (estado === 'criado') store.processoSeletivoId.set('id');
    if (estado === 'sem resposta') store.criacaoIndefinida.set(true);
    if (estado === 'salvando') store.salvando.set(true);
    fixture.detectChanges();
    const pagina = fixture.nativeElement as HTMLElement;
    const passo = pagina.querySelector('sel-step-tipo-processo') as HTMLElement;
    expect(idsRepetidos(pagina)).toEqual([]);
    verificarDescricoes(pagina, passo);
    if (estado === 'criado') verificarAvisoUnico(pagina);
  });
});
