import { beforeEach, describe, expect, it } from 'vitest';
import { HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { apiOk } from '@uniplus/shared-core/http';
import { ProcessosSeletivosApi } from '@uniplus/shared-data/selecao';
import { of } from 'rxjs';
import {
  configurarPagina,
  idsRepetidos,
  montarPagina,
} from '../../../processo-seletivo.page.testing';
import { IDS_DO_MOTIVO_DA_EDICAO } from '../../../editor/motivos-da-edicao-do-processo';
import { CATALOGO } from './pagamento.testing';

describe('Identificadores do pagamento na página', () => {
  beforeEach(async () => {
    await configurarPagina();
    TestBed.overrideProvider(ProcessosSeletivosApi, {
      useValue: { listarFundamentosIsencao: () => of(apiOk(CATALOGO, 200, new HttpHeaders())) },
    });
  });

  function paginaParada(): { pagina: HTMLElement; passo: HTMLElement } {
    const montagem = montarPagina();
    montagem.store.patchObjectSection('pagamento', { cobra: true, valor: '10', fundamentos: [] });
    montagem.store.goTo(2);
    montagem.store.salvando.set(true);
    montagem.fixture.detectChanges();
    const pagina = montagem.fixture.nativeElement as HTMLElement;
    return { pagina, passo: pagina.querySelector('sel-step-pagamento') as HTMLElement };
  }

  it('não repete na página os identificadores do passo', () => {
    const { pagina, passo } = paginaParada();
    expect(passo.querySelectorAll('input[type="checkbox"]').length).toBeGreaterThan(0);
    expect(idsRepetidos(pagina)).toEqual([]);
  });

  it('aponta as descrições para elementos únicos da página, incluindo o aviso', () => {
    const { pagina, passo } = paginaParada();
    const ids = [...pagina.querySelectorAll('[id]')].map((elemento) => elemento.id);
    const citados = [...passo.querySelectorAll('[aria-describedby]')].flatMap((elemento) =>
      (elemento.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean),
    );
    expect(citados).toContain(IDS_DO_MOTIVO_DA_EDICAO.acaoEmAndamento);
    for (const id of citados) expect(ids.filter((existente) => existente === id)).toHaveLength(1);
  });
});
