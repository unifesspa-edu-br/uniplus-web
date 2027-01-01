import type { HttpTestingController } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  URL_DA_BANCA,
  assentar,
  botoes,
  cadastro,
  clicar,
  montar,
  pedidoDaLista,
  pedidoDoResumo,
  pedidoDosReexames,
  recusar,
  resumo,
  texto,
  type Fixture,
  type Montagem,
} from './analise-documental.testing';
import {
  ACESSO_ENCERRADO,
  COM_TOTAL,
  abrirComReexames,
  abrirSemResponderReexames,
  reexame,
} from './reexames-da-banca.testing';

const SEM_REEXAMES = 'Não há reexames nesta banca.';

function secao(fixture: Fixture): HTMLElement | null {
  return (fixture.nativeElement as HTMLElement).querySelector('sel-reexames-da-banca section');
}

describe('AnaliseDocumentalPage — quando a seção dos reexames aparece e até quando fica', () => {
  let montagem: Montagem;
  let http: HttpTestingController;

  beforeEach(() => {
    montagem = montar();
    http = montagem.http;
  });

  afterEach(() => {
    vi.useRealTimers();
    document.body.replaceChildren();
    http.verify();
  });

  async function falharNaPrimeiraLeitura(): Promise<Fixture> {
    const fixture = await abrirSemResponderReexames(http);
    recusar(pedidoDosReexames(http), 500, {});
    await assentar(fixture);
    botoes(fixture, 'Tentar novamente')[0].focus();
    await clicar(fixture, 'Tentar novamente');
    return fixture;
  }

  it('nada aparece enquanto a primeira leitura não responde', async () => {
    const fixture = await abrirSemResponderReexames(http);
    const pendente = pedidoDosReexames(http);

    expect(secao(fixture)).toBeNull();
    pendente.flush([]);
  });

  it('não mostra nada quando a primeira leitura vem vazia', async () => {
    const fixture = await abrirComReexames(http, []);

    expect(secao(fixture)).toBeNull();
    expect(texto(fixture)).not.toMatch(/Reexame de recurso|Não há reexames/);
    expect(botoes(fixture, 'Atualizar reexames')).toHaveLength(0);
  });

  it.each([403, 404])('não aparece quando a primeira leitura é recusada com %s', async (status) => {
    const fixture = await abrirSemResponderReexames(http);
    recusar(pedidoDosReexames(http), status, {});
    await assentar(fixture);

    expect(secao(fixture)).toBeNull();
    expect(texto(fixture)).not.toContain('Reexame de recurso');
    expect(botoes(fixture, 'Atualizar reexames')).toHaveLength(0);
  });

  it('a atualização que volta vazia mantém o título, o botão com o foco e a frase, sem a pessoa', async () => {
    const linha = reexame({ numeroInscricao: '2027000099' });
    const fixture = await abrirComReexames(http, [linha], COM_TOTAL(1).headers);
    const [botao] = botoes(fixture, 'Atualizar reexames');
    botao.focus();
    await clicar(fixture, 'Atualizar reexames');
    pedidoDosReexames(http).flush([], COM_TOTAL(0));
    await assentar(fixture);

    expect(secao(fixture)?.querySelector('h2')?.textContent).toContain('Reexame de recurso');
    expect(document.activeElement).toBe(botao);
    expect(secao(fixture)?.querySelector('[role="status"]')?.textContent).toBe(SEM_REEXAMES);
    expect(secao(fixture)?.querySelector('table')).toBeNull();
    expect(secao(fixture)?.innerHTML).not.toMatch(/Leandro Teste|2027000099/);
  });

  it('depois da falha inicial, a seção e o foco continuam durante a nova tentativa', async () => {
    const fixture = await falharNaPrimeiraLeitura();
    const pendente = pedidoDosReexames(http);

    expect(secao(fixture)).not.toBeNull();
    expect(secao(fixture)?.contains(document.activeElement)).toBe(true);
    expect(texto(fixture)).not.toContain(SEM_REEXAMES);
    pendente.flush([]);
  });

  it('depois da falha inicial, a nova tentativa que vem vazia mantém a seção, com a frase', async () => {
    const fixture = await falharNaPrimeiraLeitura();
    pedidoDosReexames(http).flush([]);
    await assentar(fixture);

    expect(texto(fixture)).toContain(SEM_REEXAMES);
    expect(secao(fixture)?.contains(document.activeElement)).toBe(true);
    expect(botoes(fixture, 'Atualizar reexames')).toHaveLength(1);
  });

  it('depois da falha inicial, a recusa na nova tentativa aparece na seção', async () => {
    const fixture = await falharNaPrimeiraLeitura();
    recusar(pedidoDosReexames(http), 403, ACESSO_ENCERRADO);
    await assentar(fixture);

    expect(secao(fixture)?.textContent).toContain('Seu acesso a esta banca terminou.');
    expect(botoes(fixture, 'Atualizar reexames')).toHaveLength(0);
  });

  it('ao trocar para uma banca sem reexames, a seção mostrada na anterior sai', async () => {
    const fixture = await abrirComReexames(http, [reexame()]);
    const outraBanca = URL_DA_BANCA.replace('/p/', '/p2/');
    montagem.trocarDeProcesso('p2');
    await assentar(fixture);
    pedidoDaLista(http, outraBanca).flush([cadastro({ avaliacaoId: 'a9' })]);
    pedidoDoResumo(http, outraBanca).flush(resumo());
    pedidoDosReexames(http, outraBanca).flush([]);
    await assentar(fixture);

    expect(secao(fixture)).toBeNull();
  });

  const PAGINAS = { Link: '</api/x?cursor=p2>; rel="next"', 'X-Total-Count': '2' };
  const titulo = (fixture: Fixture) => secao(fixture)?.querySelector('h2');

  async function acionarComFoco(fixture: Fixture, rotulo: string): Promise<void> {
    const botao = Array.from(secao(fixture)?.querySelectorAll('button') ?? []).find(
      (candidato) => candidato.textContent?.trim() === rotulo,
    );
    botao?.focus();
    expect(document.activeElement).toBe(botao);
    botao?.click();
    await assentar(fixture);
  }

  async function recusarEAssentar(fixture: Fixture, status: number): Promise<void> {
    recusar(pedidoDosReexames(http), status, ACESSO_ENCERRADO);
    await assentar(fixture);
    await assentar(fixture);
  }

  it.each([
    [403, 'Atualizar reexames'],
    [404, 'Atualizar reexames'],
    [403, 'Próximo'],
    [404, 'Próximo'],
  ])('com %s pedido em «%s», o foco vai ao título dos reexames', async (status, rotulo) => {
    const fixture = await abrirComReexames(http, [reexame()], PAGINAS);
    await acionarComFoco(fixture, rotulo);
    await recusarEAssentar(fixture, status);

    expect(document.activeElement).toBe(titulo(fixture));
  });

  it('com 403 pedido em «Anterior», o foco vai ao título dos reexames', async () => {
    const fixture = await abrirComReexames(http, [reexame()], PAGINAS);
    await acionarComFoco(fixture, 'Próximo');
    const voltar = { Link: '</api/x?cursor=p1>; rel="prev"', 'X-Total-Count': '2' };
    pedidoDosReexames(http).flush([reexame()], { headers: voltar });
    await assentar(fixture);
    await acionarComFoco(fixture, 'Anterior');
    await recusarEAssentar(fixture, 403);

    expect(document.activeElement).toBe(titulo(fixture));
  });

  it('com 403 ao trocar o tamanho da página, o foco vai ao título dos reexames', async () => {
    const fixture = await abrirComReexames(http, [reexame()], PAGINAS);
    const tamanho = secao(fixture)?.querySelector('select') as HTMLSelectElement;
    tamanho.focus();
    tamanho.selectedIndex = tamanho.options.length - 1;
    tamanho.dispatchEvent(new Event('change'));
    await assentar(fixture);
    await recusarEAssentar(fixture, 403);

    expect(document.activeElement).toBe(titulo(fixture));
  });

  it('a recusa não tira o foco de quem está nos cadastros', async () => {
    const fixture = await abrirComReexames(http, [reexame()], PAGINAS);
    await acionarComFoco(fixture, 'Atualizar reexames');
    const nosCadastros = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(
      'sel-lista-dos-cadastros button',
    );
    nosCadastros?.focus();
    await recusarEAssentar(fixture, 403);

    expect(nosCadastros).not.toBeNull();
    expect(document.activeElement).toBe(nosCadastros);
  });
});
