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
  resumo,
  texto,
  type Montagem,
} from './analise-documental.testing';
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
    http.verify();
    vi.useRealTimers();
    document.body.replaceChildren();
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
    expect(elemento.querySelector('a[href*="/pre-analise/a1"]')).not.toBeNull();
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
