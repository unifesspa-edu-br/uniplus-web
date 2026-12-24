import { SituacaoDoCadastroCodigo } from '@uniplus/shared-data/selecao';
import type { HttpTestingController } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  abrirCom,
  assentar,
  botoes,
  cadastro,
  montar,
  pedidoDaLista,
  resumo,
  texto,
  type Fixture,
} from './analise-documental.testing';
import { caixaDaPagina, caixasDasLinhas, marcadas, resumoDeQuemConduz } from './atribuicao.testing';

const CONCLUIDO = cadastro({ situacao: SituacaoDoCadastroCodigo.CONCLUIDA });

describe('AnaliseDocumentalPage — cadastros concluídos', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    http = montar().http;
  });

  afterEach(() => {
    http.verify();
    vi.useRealTimers();
    document.body.replaceChildren();
  });

  const celulas = (fixture: Fixture, rotulo: string): (string | undefined)[] =>
    Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll(`td[data-label="${rotulo}"]`),
      (celula) => celula.textContent?.replace(/\s+/g, ' ').trim(),
    );

  it('diz «Concluído» com a pessoa, sem «Assumir», e abre para quem está com ele', async () => {
    const fixture = await abrirCom(http, [
      { ...CONCLUIDO, atribuidaAMim: true },
      { ...CONCLUIDO, avaliacaoId: 'a2' },
    ]);

    expect(celulas(fixture, 'Situação')).toEqual(['Concluído, com você', 'Concluído']);
    expect(celulas(fixture, 'Ações')).toEqual(['Abrir', 'Sem ação']);
    expect(botoes(fixture, 'Assumir')).toHaveLength(0);
    expect(texto(fixture)).toContain('Não há cadastro disponível para assumir nesta banca.');
    expect(texto(fixture)).not.toContain('redistribuir');
  });

  it('para quem conduz diz quem concluiu, não marca e explica como redistribuir', async () => {
    const fixture = await abrirCom(
      http,
      [
        { ...CONCLUIDO, atribuidaA: { designacaoId: 'd1', nome: 'Pessoa Exemplo' } },
        cadastro({ avaliacaoId: 'a2' }),
      ],
      resumoDeQuemConduz(),
    );

    expect(celulas(fixture, 'Situação')[0]).toBe('Concluído, com Pessoa Exemplo');
    expect(celulas(fixture, 'Cadastro')[0]).toBe(
      'Inscrição 2027000001, Pessoa Candidata 1 Concluído: não se redistribui.',
    );
    expect(celulas(fixture, 'Ações')[0]).toBe('Abrir');
    expect(caixasDasLinhas(fixture)).toHaveLength(1);
    caixaDaPagina(fixture)?.click();
    await assentar(fixture);
    expect(marcadas(fixture)).toEqual([0]);
    expect(caixaDaPagina(fixture)?.checked).toBe(true);
    expect(texto(fixture)).toContain('1 cadastro marcado');
  });

  it('com a página só de concluídos não oferece marcar nem atribuir', async () => {
    const fixture = await abrirCom(http, [CONCLUIDO], resumoDeQuemConduz());

    expect(caixaDaPagina(fixture)).toBeNull();
    expect(botoes(fixture, 'Atribuir ou redistribuir')).toHaveLength(0);
  });

  it('filtra pelos concluídos', async () => {
    const fixture = await abrirCom(http, [cadastro()], resumo());
    const filtro = (fixture.nativeElement as HTMLElement).querySelector(
      'sel-filtros-dos-cadastros select',
    ) as HTMLSelectElement;
    const opcao = Array.from(filtro.options).find((o) => o.textContent?.trim() === 'Concluído');

    filtro.value = opcao?.value ?? '';
    filtro.dispatchEvent(new Event('change'));
    await assentar(fixture);

    const pedido = pedidoDaLista(http);
    expect(pedido.request.params.get('situacao') ?? pedido.request.urlWithParams).toContain(
      'CONCLUIDA',
    );
    pedido.flush([CONCLUIDO]);
    http.match((req) => req.url.endsWith('resumo-das-avaliacoes'));
    await assentar(fixture);
  });
});
