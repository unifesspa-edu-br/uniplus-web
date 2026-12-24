import { SituacaoDoCadastroCodigo } from '@uniplus/shared-data/selecao';
import type { HttpTestingController } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { abrirCom, cadastro, montar, resumo, type Fixture } from './analise-documental.testing';

const BASE = '/processo-seletivo/p/fases/f/etapas/e/bancas/b/analise-documental';

describe('AnaliseDocumentalPage — abrir o cadastro', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    http = montar().http;
  });

  afterEach(() => {
    http.verify();
    vi.useRealTimers();
    document.body.replaceChildren();
  });

  const links = (fixture: Fixture): (string | null)[] =>
    Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('td a'), (link) =>
      link.getAttribute('href'),
    );

  const LISTA = [
    cadastro(),
    cadastro({
      avaliacaoId: 'a2',
      situacao: SituacaoDoCadastroCodigo.EM_ANALISE,
      atribuidaAMim: true,
    }),
    cadastro({ avaliacaoId: 'a3', situacao: SituacaoDoCadastroCodigo.EM_ANALISE }),
  ];

  it('quem avalia abre só o cadastro que está com ele', async () => {
    const fixture = await abrirCom(http, LISTA);

    expect(links(fixture)).toEqual([`${BASE}/a2`]);
  });

  it('quem conduz a banca abre qualquer cadastro', async () => {
    const fixture = await abrirCom(http, LISTA, { ...resumo(), podeConduzir: true });

    expect(links(fixture)).toEqual([`${BASE}/a1`, `${BASE}/a2`, `${BASE}/a3`]);
  });
});
