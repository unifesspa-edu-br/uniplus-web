import type { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, UrlTree } from '@angular/router';
import { ModoDeDeliberacao, PapelDaBancaCodigo } from '@uniplus/shared-data/selecao';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  BANCA,
  abrirCom,
  cadastro,
  montar,
  resumo,
  type Fixture,
} from './analise-documental.testing';
import { PRE_ANALISE, TRABALHO_DA_BANCA, VOTACAO_DA_BANCA } from './trabalho-da-banca';

const DA_BANCA = '/processo-seletivo/p/fases/f/etapas/e/bancas/b';
const PESSOA = 'inscrição 2027000001, Pessoa Candidata 1, Ampla concorrência, chamada 1';
/** O relógio do teste está em 12/01/2027 em Belém. */
const AINDA_NAO_COMECOU = '2027-01-13';

const QUE_VOTA = { ...BANCA, modoDeDeliberacao: ModoDeDeliberacao.COLEGIADA_COM_VOTACAO };
const DE_PRE_ANALISE = { ...BANCA, papel: PapelDaBancaCodigo.CONFERE_E_PEDE_REENVIO };

function resumoDe(analiseComecaEm: string | null, podeConduzir = true) {
  return { ...resumo({ analiseComecaEm }), podeConduzir };
}

const links = (fixture: Fixture): HTMLAnchorElement[] =>
  Array.from(
    (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLAnchorElement>(
      'sel-tabela-dos-cadastros a',
    ),
  ).filter((link) => link.textContent?.trim() === 'Ver pré-análises');

describe('pré-análises na lista de cadastros da banca', () => {
  let http: HttpTestingController;

  async function abrirLista(regras: ReturnType<typeof resumo>, banca = BANCA, trabalho?: object) {
    const extras = trabalho ? [{ provide: TRABALHO_DA_BANCA, useValue: trabalho }] : [];
    http = montar(banca, extras).http;
    return abrirCom(http, [cadastro()], regras);
  }

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    document.body.replaceChildren();
    http.verify();
  });

  it.each([
    ['na análise por uma só pessoa', BANCA, undefined, 'analise-documental'],
    ['na banca que decide por votação', QUE_VOTA, VOTACAO_DA_BANCA, 'votacao'],
  ])('%s, quem conduz chega a elas antes da análise', async (_caso, banca, trabalho, segmento) => {
    const fixture = await abrirLista(resumoDe(AINDA_NAO_COMECOU), banca, trabalho);

    const [link] = links(fixture);
    expect(link.getAttribute('href')).toBe(`${DA_BANCA}/${segmento}/a1/pre-analises`);
    expect(link.getAttribute('aria-label')).toBe(`Ver pré-análises da ${PESSOA}`);
  });

  it('o link leva a pessoa pela navegação, e não pelo endereço', async () => {
    const fixture = await abrirLista(resumoDe(AINDA_NAO_COMECOU));
    const router = TestBed.inject(Router);
    const navegar = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

    links(fixture)[0].click();

    const [destino, extras] = navegar.mock.calls[0];
    expect(router.serializeUrl(destino as UrlTree)).toBe(
      `${DA_BANCA}/analise-documental/a1/pre-analises`,
    );
    expect(extras?.info).toEqual({ avaliacaoId: 'a1', descricao: PESSOA });
  });

  it.each([
    ['quem integra a banca sem conduzi-la', resumoDe(AINDA_NAO_COMECOU, false)],
    ['no dia em que a análise começa', resumoDe('2027-01-12')],
    ['com a análise já começada', resumoDe('2027-01-11')],
  ])('não oferece o link a %s', async (_caso, regras) => {
    const fixture = await abrirLista(regras);

    expect(fixture.nativeElement.querySelectorAll('tbody tr')).toHaveLength(1);
    expect(links(fixture)).toHaveLength(0);
  });

  it('não oferece o link na lista da pré-análise', async () => {
    const fixture = await abrirLista(resumoDe(null), DE_PRE_ANALISE, PRE_ANALISE);

    expect(fixture.nativeElement.querySelectorAll('tbody tr')).toHaveLength(1);
    expect(links(fixture)).toHaveLength(0);
  });

  it('decide pela data da chamada de cada cadastro', async () => {
    const chamada = resumoDe('2027-01-11').chamadas[0];
    const regras = {
      ...resumoDe('2027-01-11'),
      chamadas: [chamada, { ...chamada, id: 'c2', numero: 2, analiseComecaEm: AINDA_NAO_COMECOU }],
    };
    http = montar().http;
    const daSegunda = cadastro({ avaliacaoId: 'a2', chamada: { id: 'c2', numero: 2 } });

    const fixture = await abrirCom(http, [cadastro(), daSegunda], regras);

    expect(links(fixture).map((link) => link.getAttribute('href'))).toEqual([
      `${DA_BANCA}/analise-documental/a2/pre-analises`,
    ]);
  });
});
