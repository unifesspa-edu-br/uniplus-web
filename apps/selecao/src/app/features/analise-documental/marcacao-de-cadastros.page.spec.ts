import { SituacaoDoCadastroCodigo } from '@uniplus/shared-data/selecao';
import type { HttpTestingController } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  abrirCom,
  assentar,
  botoes,
  cadastro,
  clicar,
  montar,
  motivoDo,
  pedidoDaLista,
  pedidoDoResumo,
  recusar,
  responder,
  resumo,
  texto,
  type Fixture,
} from './analise-documental.testing';
import {
  botaoDeAtribuir,
  cadastros,
  caixaDaPagina,
  caixasDasLinhas,
  dialogo,
  marcadas,
  marcar,
  resumoDeQuemConduz,
} from './atribuicao.testing';

const COM_PROXIMA = { headers: { Link: '</api/x?cursor=p2>; rel="next"' } };

describe('AnaliseDocumentalPage — marcação de quem conduz', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    http = montar().http;
  });

  afterEach(() => {
    http.verify();
    vi.useRealTimers();
    document.body.replaceChildren();
  });

  const abrirConduzindo = (lista = cadastros(3)): Promise<Fixture> =>
    abrirCom(http, lista, resumoDeQuemConduz());

  it('quem só avalia não vê marcação nem atribuição', async () => {
    const fixture = await abrirCom(http, cadastros(2), resumo());

    expect(fixture.nativeElement.querySelectorAll('input[type="checkbox"]')).toHaveLength(0);
    expect(botoes(fixture, 'Atribuir ou redistribuir')).toHaveLength(0);
    expect(dialogo(fixture)).toBeNull();
    expect(texto(fixture)).not.toContain('redistribuir');
  });

  it('cada linha tem a própria marcação, inclusive a que está em análise', async () => {
    const fixture = await abrirConduzindo([
      cadastro(),
      cadastro({
        avaliacaoId: 'a2',
        situacao: SituacaoDoCadastroCodigo.EM_ANALISE,
        atribuidaA: { designacaoId: 'd1', nome: 'Pessoa Exemplo' },
      }),
    ]);

    expect(caixasDasLinhas(fixture).map((caixa) => caixa.getAttribute('aria-label'))).toEqual([
      'Marcar o cadastro da inscrição 2027000001, Pessoa Candidata 1, Ampla concorrência, chamada 1',
      'Marcar o cadastro da inscrição 2027000002, Pessoa Candidata 2, Ampla concorrência, chamada 1',
    ]);
    expect(texto(fixture)).toContain(
      'atribuir os disponíveis ou redistribuir os que já estão em análise',
    );
  });

  it('sem cadastro marcado, diz o motivo e não abre o diálogo', async () => {
    const fixture = await abrirConduzindo();

    expect(botaoDeAtribuir(fixture).getAttribute('aria-disabled')).toBe('true');
    expect(botaoDeAtribuir(fixture).disabled).toBe(false);
    expect(motivoDo(botaoDeAtribuir(fixture))).toContain('Nenhum cadastro marcado.');
    await clicar(fixture, 'Atribuir ou redistribuir');
    expect(dialogo(fixture)?.open).toBe(false);
  });

  it('mostra quantos estão marcados', async () => {
    const fixture = await abrirConduzindo();
    await marcar(fixture, 0);
    expect(texto(fixture)).toContain('1 cadastro marcado.');

    await marcar(fixture, 2);

    expect(texto(fixture)).toContain('2 cadastros marcados.');
    expect(botaoDeAtribuir(fixture).hasAttribute('aria-disabled')).toBe(false);
  });

  it('marca todos da página, mostra a marcação parcial e desmarca todos', async () => {
    const fixture = await abrirConduzindo();
    await marcar(fixture, 1);
    expect(caixaDaPagina(fixture)?.indeterminate).toBe(true);

    caixaDaPagina(fixture)?.click();
    await assentar(fixture);
    expect(marcadas(fixture)).toEqual([0, 1, 2]);
    expect(caixaDaPagina(fixture)?.checked).toBe(true);

    caixaDaPagina(fixture)?.click();
    await assentar(fixture);
    expect(marcadas(fixture)).toEqual([]);
  });

  it('trocar de filtro desmarca', async () => {
    const fixture = await abrirConduzindo();
    await marcar(fixture, 0);

    const situacao = fixture.nativeElement.querySelector('select') as HTMLSelectElement;
    situacao.value = 'DISPONIVEL';
    situacao.dispatchEvent(new Event('change'));
    await assentar(fixture);
    pedidoDaLista(http).flush(cadastros(3));
    await assentar(fixture);

    expect(marcadas(fixture)).toEqual([]);
    expect(texto(fixture)).toContain('Nenhum cadastro marcado.');
  });

  it('trocar de página desmarca, e enquanto a lista carrega o botão espera', async () => {
    const fixture = await abrirCom(http, [], resumoDeQuemConduz());
    await clicar(fixture, 'Atualizar lista');
    pedidoDaLista(http).flush(cadastros(2), COM_PROXIMA);
    pedidoDoResumo(http).flush(resumoDeQuemConduz());
    await assentar(fixture);
    await marcar(fixture, 0);

    await clicar(fixture, 'Próximo');
    expect(motivoDo(botaoDeAtribuir(fixture))).toContain('Aguarde a lista terminar de carregar.');
    pedidoDaLista(http).flush(cadastros(2));
    await assentar(fixture);

    expect(marcadas(fixture)).toEqual([]);
  });

  async function irParaASegundaPagina(): Promise<Fixture> {
    const fixture = await abrirCom(http, [], resumoDeQuemConduz());
    await clicar(fixture, 'Atualizar lista');
    pedidoDaLista(http).flush(cadastros(2), COM_PROXIMA);
    pedidoDoResumo(http).flush(resumoDeQuemConduz());
    await assentar(fixture);
    await clicar(fixture, 'Próximo');
    pedidoDaLista(http).flush(cadastros(2));
    await assentar(fixture);
    return fixture;
  }

  it('quando a lista volta sozinha à primeira página, desmarca', async () => {
    const fixture = await irParaASegundaPagina();
    await marcar(fixture, 0);

    await clicar(fixture, 'Atualizar lista');
    recusar(pedidoDaLista(http), 410, { code: 'uniplus.cursor.expirado' });
    pedidoDoResumo(http).flush(resumoDeQuemConduz());
    await assentar(fixture);
    pedidoDaLista(http).flush(cadastros(2));
    await assentar(fixture);

    expect(texto(fixture)).toContain('A lista voltou à primeira página');
    expect(marcadas(fixture)).toEqual([]);
  });

  it('trocar os itens por página desmarca', async () => {
    const fixture = await abrirConduzindo();
    await marcar(fixture, 0);

    const porPagina = fixture.nativeElement.querySelector('ui-list-footer select');
    porPagina.value = '10';
    porPagina.dispatchEvent(new Event('change'));
    await assentar(fixture);
    pedidoDaLista(http).flush(cadastros(3));
    await assentar(fixture);

    expect(marcadas(fixture)).toEqual([]);
  });

  it('depois de reler, continua marcado só o que continua na lista', async () => {
    const fixture = await abrirConduzindo();
    await marcar(fixture, 0, 1);

    await clicar(fixture, 'Atualizar lista');
    await responder(
      fixture,
      http,
      [cadastro({ avaliacaoId: 'a2' }), cadastro({ avaliacaoId: 'a9' })],
      resumoDeQuemConduz(),
    );
    expect(marcadas(fixture)).toEqual([0]);
    expect(texto(fixture)).toContain('1 cadastro marcado.');

    await clicar(fixture, 'Atualizar lista');
    await responder(fixture, http, cadastros(3), resumoDeQuemConduz());

    expect(marcadas(fixture)).toEqual([1]);
  });

  it('não passa de 100 marcados', async () => {
    const fixture = await abrirConduzindo(cadastros(101));
    caixaDaPagina(fixture)?.click();
    await assentar(fixture);
    const excedente = caixasDasLinhas(fixture)[100];

    expect(texto(fixture)).toContain('100 cadastros marcados.');
    expect(excedente.getAttribute('aria-disabled')).toBe('true');
    expect(motivoDaCaixa(excedente)).toContain('o máximo de 100 cadastros');

    await marcar(fixture, 100);
    expect(excedente.checked).toBe(false);
    expect(texto(fixture)).toContain('100 cadastros marcados.');
  });
});

function motivoDaCaixa(caixa: HTMLInputElement): string {
  const id = caixa.getAttribute('aria-describedby') ?? '';
  return document.getElementById(id)?.textContent?.trim() ?? '';
}
