import { HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { apiOk } from '@uniplus/shared-core/http';
import { TiposProcessoApi } from '@uniplus/shared-data/configuracao';
import axe from 'axe-core';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { IDS_DO_MOTIVO_DA_EDICAO } from '../../../editor/motivos-da-edicao-do-processo';
import { configurarPagina, montarPagina } from '../../../processo-seletivo.page.testing';

const motivos = {
  livre: null,
  salvando: IDS_DO_MOTIVO_DA_EDICAO.acaoEmAndamento,
  criado: 'tipo-processo-aviso-ja-criado',
  'sem resposta': IDS_DO_MOTIVO_DA_EDICAO.gravacaoSemResposta,
};

async function verificarAcessibilidade(pagina: HTMLElement): Promise<void> {
  const passo = pagina.querySelector('sel-step-tipo-processo') as HTMLElement;
  expect(passo.querySelector('fieldset')).not.toBeNull();
  document.body.append(pagina);
  const resultado = await axe.run(passo, { rules: { region: { enabled: false } } });
  pagina.remove();
  expect(resultado.violations).toEqual([]);
}

function verificarMotivo(pagina: HTMLElement, motivo: string | null): void {
  expect(
    pagina.querySelector('sel-step-tipo-processo fieldset')?.getAttribute('aria-describedby'),
  ).toBe(motivo);
}

function verificarLiberacao(
  fixture: ReturnType<typeof montarPagina>['fixture'],
  store: ReturnType<typeof montarPagina>['store'],
): void {
  store.criacaoIndefinida.set(true);
  fixture.detectChanges();
  verificarMotivo(fixture.nativeElement as HTMLElement, motivos['sem resposta']);
  store.criacaoIndefinida.set(false);
}

describe('Tipo do processo: acessibilidade', () => {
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
  it.each(['livre', 'salvando', 'criado', 'sem resposta'] as const)(
    'não apresenta violações no estado %s',
    async (estado) => {
      vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
      const { fixture, store } = montarPagina();
      if (estado === 'livre') verificarLiberacao(fixture, store);
      if (estado === 'criado') store.processoSeletivoId.set('id');
      if (estado === 'sem resposta') store.criacaoIndefinida.set(true);
      if (estado === 'salvando') store.salvando.set(true);
      fixture.detectChanges();
      const pagina = fixture.nativeElement as HTMLElement;
      verificarMotivo(pagina, motivos[estado]);
      await verificarAcessibilidade(pagina);
    },
  );
});
