import type { HttpTestingController } from '@angular/common/http/testing';
import { SituacaoDoCadastroCodigo, PapelDaBancaCodigo } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  BANCA,
  abrir,
  abrirCom,
  assentar,
  botoes,
  cadastro,
  montar,
  motivoDo,
  pedidoDaLista,
  pedidoDoResumo,
  recusar,
  responder,
  resumo,
  texto,
  type Montagem,
} from './analise-documental.testing';
import {
  abrirDialogo,
  aceitar,
  campoDaPessoa,
  confirmar,
  dialogo,
  marcar,
  pedidoDaAtribuicao,
  preencher,
  resumoDeQuemConduz,
} from './atribuicao.testing';
import { PRE_ANALISE, TRABALHO_DA_BANCA } from './trabalho-da-banca';

describe('AnaliseDocumentalPage — banca de pré-análise', () => {
  let montagem: Montagem;
  let http: HttpTestingController;

  beforeEach(() => {
    montagem = montar({ ...BANCA, papel: PapelDaBancaCodigo.CONFERE_E_PEDE_REENVIO }, [
      { provide: TRABALHO_DA_BANCA, useValue: PRE_ANALISE },
    ]);
    http = montagem.http;
  });

  afterEach(() => {
    vi.useRealTimers();
    document.body.replaceChildren();
    http.verify();
  });

  it('sem poder assumir, diz os dois motivos possíveis, sem data de início da análise', async () => {
    const fixture = await abrirCom(
      http,
      [cadastro()],
      resumo({ permiteAssumir: false, analiseComecaEm: null }),
    );

    const botao = botoes(fixture, 'Assumir')[0];
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(motivoDo(botao)).toContain(
      'o prazo de envio já terminou, ou nesta banca quem avalia não escolhe os cadastros',
    );
    expect(motivoDo(botao)).not.toContain('pode atribuir');
  });

  it('sem poder assumir, diz a quem conduz que pode atribuir enquanto houver prazo', async () => {
    const regras = resumoDeQuemConduz({ permiteAssumir: false, analiseComecaEm: null });

    const fixture = await abrirCom(http, [cadastro()], regras);

    expect(motivoDo(botoes(fixture, 'Assumir')[0])).toContain(
      'não escolhe os cadastros. Se o prazo de envio ainda não terminou, você pode atribuir este cadastro na lista de cadastros da banca.',
    );
  });

  it('usa os nomes da pré-análise, marca o reenvio e abre o cadastro na tela dela', async () => {
    const fixture = await abrirCom(
      http,
      [
        cadastro({
          situacao: SituacaoDoCadastroCodigo.EM_ANALISE,
          atribuidaAMim: true,
          temReenvioParaRever: true,
        }),
        cadastro({ avaliacaoId: 'a2' }),
      ],
      { ...resumo(), minhasComReenvioParaRever: 1 },
    );
    const elemento = fixture.nativeElement as HTMLElement;

    expect(elemento.querySelector('h1')?.textContent).toContain('Pré-análise dos documentos');
    expect(texto(fixture)).toContain('Em pré-análise, com você');
    expect(texto(fixture)).toContain('Reenvio para rever');
    expect(texto(fixture)).toContain('1 cadastro com reenvio para rever');
    expect(texto(fixture)).not.toContain('Em análise');
    expect(texto(fixture)).not.toMatch(/Redistribuir|Atribuir/);
    expect(elemento.querySelector('input[type="checkbox"]')).toBeNull();
    expect(elemento.querySelector('a[href*="/pre-analise/a1"]')).not.toBeNull();
    expect(elemento.querySelector('a[href*="/pre-analise/a2"]')).toBeNull();
  });

  const comOutraPessoa = () => [
    cadastro(),
    cadastro({
      avaliacaoId: 'a2',
      situacao: SituacaoDoCadastroCodigo.EM_ANALISE,
      atribuidaA: { designacaoId: 'd3', nome: 'Pessoa Avaliadora' },
    }),
  ];

  it('quem conduz abre o cadastro de outra pessoa e o redistribui, lendo «em pré-análise»', async () => {
    const fixture = await abrirCom(http, comOutraPessoa(), resumoDeQuemConduz());
    expect(fixture.nativeElement.querySelector('a[href*="/pre-analise/a2"]')).not.toBeNull();
    await marcar(fixture, 1);
    await abrirDialogo(fixture, http);

    expect(texto(fixture)).toContain('redistribuir os que já estão em pré-análise.');
    expect(texto(fixture)).toContain('O cadastro que está em pré-análise com outra pessoa');
    expect(campoDaPessoa(fixture).textContent).toContain('2 cadastros em pré-análise');
    expect(texto(fixture)).not.toMatch(/em análise/i);

    await preencher(fixture, 'd1', 'Redistribuição por afastamento.');
    await confirmar(fixture);
    const pedido = pedidoDaAtribuicao(http);
    expect(pedido.request.body).toMatchObject({ avaliacaoIds: ['a2'], designacaoId: 'd1' });
    await aceitar(fixture, http, pedido, comOutraPessoa());
  });

  const recusa = (codigo: string, message: string, posicao?: number) => ({
    code: `uniplus.selecao.${codigo}`,
    message,
    ...(posicao === undefined ? {} : { field: `avaliacaoIds[${posicao}]` }),
  });

  it('mostra cada recusa recebida no cadastro dela, também as duas do mesmo cadastro', async () => {
    const recusas = [
      recusa('pre_analise.prazo_encerrado', 'O prazo do formulário terminou.', 0),
      recusa('avaliacao.sem_envio', 'Não há documentos enviados neste cadastro.', 0),
      recusa('pre_analise.ja_concluida', 'A pré-análise deste cadastro já foi concluída.', 1),
      recusa('avaliacao.limite_atingido', 'Esta atribuição passa do limite.'),
    ];
    const fixture = await abrirCom(http, comOutraPessoa(), resumoDeQuemConduz());
    await marcar(fixture, 0, 1);
    await abrirDialogo(fixture, http);
    await preencher(fixture, 'd1', 'Redistribuição por afastamento.');
    await confirmar(fixture);

    recusar(pedidoDaAtribuicao(http), 422, { code: recusas[0].code, errors: recusas });
    await assentar(fixture);
    await responder(fixture, http, comOutraPessoa(), resumoDeQuemConduz());

    const exibidas = dialogo(fixture)?.querySelectorAll('ui-recusa-do-campo p > span:first-child');
    const primeiro = 'Inscrição 2027000001, Pessoa Candidata 1: Ampla concorrência, chamada 1.';
    const segundo = 'Inscrição 2027000002, Pessoa Candidata 2: Ampla concorrência, chamada 1.';
    expect(Array.from(exibidas ?? [], (linha) => linha.textContent?.trim())).toEqual([
      `${primeiro} ${recusas[0].message}`,
      `${primeiro} ${recusas[1].message}`,
      `${segundo} ${recusas[2].message}`,
      recusas[3].message,
    ]);
  });

  it('não mostra a seção de reexame nem pede reexames à API', async () => {
    const fixture = await abrir();
    pedidoDaLista(http).flush([cadastro()]);
    pedidoDoResumo(http).flush(resumo());
    await assentar(fixture);

    expect(
      (fixture.nativeElement as HTMLElement).querySelector('sel-reexames-da-banca'),
    ).toBeNull();
    expect(texto(fixture)).not.toContain('Reexame de recurso');
    http.expectNone((req) => req.url.endsWith('/reexames-de-recurso'));
  });
});
