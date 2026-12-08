import { HttpHeaders } from '@angular/common/http';
import { of, Subject } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import {
  CenarioDaListaDeProcessos,
  URL_LISTA,
  processo,
} from './processos-seletivos-lista.page.testing';

const item = {
  id: 'rascunho-1',
  nome: 'Rascunho',
  unidadeAdministradoraOrigemId: 'unidade-1',
  revisao: 1,
  atualizadoEm: '2026-12-10T03:00:00Z',
  _links: { self: '/rascunho', conformidade: '/conformidade', conformidade_legal: '/legal' },
};
const sucesso = {
  ok: true as const,
  data: [item],
  status: 200,
  headers: new HttpHeaders({ Link: '</colecao?cursor=proximo>; rel="next"' }),
};

const recusa = {
  type: 'about:blank',
  title: 'Serviço indisponível',
  status: 503,
  detail: 'Tente mais tarde',
  code: 'servico.indisponivel',
  traceId: 'rascunhos',
};
const resposta = () => ({
  ok: false as const,
  problem: recusa,
  status: 503,
  headers: new HttpHeaders(),
});

function falharProcessos(cenario: CenarioDaListaDeProcessos): void {
  cenario.controller
    .expectOne((pedido) => pedido.url === URL_LISTA)
    .flush(
      { ...recusa, traceId: 'processos' },
      {
        status: 503,
        statusText: 'Indisponível',
        headers: { 'Content-Type': 'application/problem+json' },
      },
    );
}

function nosRascunhos(cenario: CenarioDaListaDeProcessos, seletor: string): HTMLElement {
  return cenario.tela().querySelector(`sel-rascunhos-importados ${seletor}`) as HTMLElement;
}

async function recusarSegundaPaginaDosRascunhos(
  novaTentativa?: Subject<ReturnType<typeof resposta>>,
): Promise<CenarioDaListaDeProcessos> {
  const listar = vi.fn().mockReturnValueOnce(of(sucesso)).mockReturnValueOnce(of(resposta()));
  if (novaTentativa) listar.mockReturnValue(novaTentativa);
  const cenario = CenarioDaListaDeProcessos.preparar({ listar });
  nosRascunhos(cenario, '[data-pager="next"]').click();
  await cenario.propagar();
  return cenario;
}

function botaoTentarDeNovoDosRascunhos(cenario: CenarioDaListaDeProcessos): HTMLButtonElement {
  const botoes = cenario
    .tela()
    .querySelectorAll<HTMLButtonElement>('sel-rascunhos-importados button');
  return [...botoes].find((botao) =>
    botao.textContent?.includes('Tentar de novo'),
  ) as HTMLButtonElement;
}

describe('Falhas das leituras da lista', () => {
  it('leva o foco ao título quando o botão em foco dos rascunhos desaparece', async () => {
    const cenario = await recusarSegundaPaginaDosRascunhos();
    const botao = botaoTentarDeNovoDosRascunhos(cenario);
    botao.focus();
    expect(document.activeElement).toBe(botao);
    falharProcessos(cenario);
    await cenario.propagar();
    expect(botao.isConnected).toBe(false);
    expect(document.activeElement).toBe(
      cenario.tela().querySelector('#sel-processos-seletivos-title'),
    );
  });

  it.each(['[data-pager="next"]', 'tbody a'])(
    'preserva o foco em %s quando o botão desaparece',
    async (seletor) => {
      const cenario = await recusarSegundaPaginaDosRascunhos();
      const destino = nosRascunhos(cenario, seletor);
      destino.focus();
      expect(document.activeElement).toBe(destino);
      falharProcessos(cenario);
      await cenario.propagar();
      expect(document.activeElement).toBe(destino);
    },
  );

  it('leva o foco ao título dos rascunhos quando a nova tentativa repete a recusa', async () => {
    const pendente = new Subject<ReturnType<typeof resposta>>();
    const cenario = await recusarSegundaPaginaDosRascunhos(pendente);
    const botao = botaoTentarDeNovoDosRascunhos(cenario);
    botao.focus();
    botao.click();
    await cenario.propagar();
    falharProcessos(cenario);
    await cenario.propagar();
    pendente.next(resposta());
    await cenario.propagar();
    await cenario.fixture.whenStable();
    await cenario.propagar();
    expect(document.activeElement).toBe(
      cenario.tela().querySelector('#rascunhos-importados-titulo'),
    );
  });

  it('mostra o link da recusa compartilhada com página documentada', async () => {
    const type = 'https://exemplo.org/erros/servico.indisponivel';
    const listar = vi.fn(() => of({ ...resposta(), problem: { ...recusa, type } }));
    const cenario = CenarioDaListaDeProcessos.preparar({ listar });
    cenario.controller
      .expectOne((pedido) => pedido.url === URL_LISTA)
      .flush(
        { ...recusa, type, traceId: 'processos' },
        {
          status: 503,
          statusText: 'Indisponível',
          headers: { 'Content-Type': 'application/problem+json' },
        },
      );
    await cenario.propagar();
    expect(cenario.tela().querySelector('ui-link-detalhes-do-erro a')?.getAttribute('href')).toBe(
      type,
    );
  });

  it('reúne a mesma recusa e mantém detalhe e código', async () => {
    const cenario = CenarioDaListaDeProcessos.preparar({ listar: vi.fn(() => of(resposta())) });
    falharProcessos(cenario);
    await cenario.propagar();
    const tela = cenario.tela();
    expect(tela.querySelectorAll('[role="alert"]')).toHaveLength(1);
    expect(
      tela.querySelectorAll('ui-falha-de-leitura button, sel-rascunhos-importados button'),
    ).toHaveLength(1);
    expect(tela.textContent).toContain(
      'Não foi possível carregar os processos seletivos e os rascunhos importados',
    );
    expect(tela.textContent).toContain(
      'Serviço indisponível. Tente mais tarde. Código: servico.indisponivel',
    );
  });

  it('relê as duas listas e remove o aviso após sucesso', async () => {
    const listar = vi
      .fn()
      .mockReturnValueOnce(of(resposta()))
      .mockReturnValue(of({ ok: true, data: [], status: 200, headers: new HttpHeaders() }));
    const cenario = CenarioDaListaDeProcessos.preparar({ listar });
    falharProcessos(cenario);
    await cenario.propagar();
    document.body.append(cenario.tela());
    const botao = cenario.tela().querySelector('ui-falha-de-leitura button') as HTMLButtonElement;
    botao.focus();
    botao.click();
    await cenario.responderLista([processo()]);
    await new Promise((resolver) => setTimeout(resolver, 0));
    await cenario.propagar();
    expect(listar).toHaveBeenCalledTimes(2);
    expect(cenario.tela().querySelectorAll('[role="alert"]')).toHaveLength(0);
    expect(document.activeElement).toBe(
      cenario.tela().querySelector('#sel-processos-seletivos-title'),
    );
    cenario.fixture.destroy();
    cenario.tela().remove();
  });
  it('mantém o aviso dos rascunhos quando só os processos se recuperam', async () => {
    const listar = vi.fn(() => of(resposta()));
    const cenario = CenarioDaListaDeProcessos.preparar({ listar });
    falharProcessos(cenario);
    await cenario.propagar();
    (cenario.tela().querySelector('ui-falha-de-leitura button') as HTMLButtonElement).click();
    await cenario.responderLista([processo()]);
    await new Promise((resolver) => setTimeout(resolver, 0));
    await cenario.propagar();
    expect(cenario.tela().querySelectorAll('[role="alert"]')).toHaveLength(1);
    expect(cenario.tela().querySelector('sel-rascunhos-importados [role="alert"]')).not.toBeNull();
  });

  it.each([
    { code: 'outra.recusa' },
    { detail: 'Outro detalhe' },
    { status: 502 },
    { errors: [{ code: 'invalido', message: 'Campo inválido' }] },
  ])('mantém dois avisos para uma recusa diferente ou com causas: %o', async (alteracao) => {
    const listar = vi.fn(() => of({ ...resposta(), problem: { ...recusa, ...alteracao } }));
    const cenario = CenarioDaListaDeProcessos.preparar({ listar });
    const problema = { ...recusa, ...(alteracao.errors ? alteracao : {}), traceId: 'processos' };
    cenario.controller
      .expectOne((pedido) => pedido.url === URL_LISTA)
      .flush(problema, {
        status: 503,
        statusText: 'Indisponível',
        headers: { 'Content-Type': 'application/problem+json' },
      });
    await cenario.propagar();
    expect(cenario.tela().querySelectorAll('[role="alert"]')).toHaveLength(2);
  });

  it('mantém a tabela quando apenas os rascunhos falham', async () => {
    const cenario = CenarioDaListaDeProcessos.preparar({ listar: vi.fn(() => of(resposta())) });
    await cenario.responderLista([processo()]);
    expect(cenario.tela().querySelectorAll('[role="alert"]')).toHaveLength(1);
    expect(cenario.tela().querySelector('#sel-processos-seletivos-title')).not.toBeNull();
    expect(cenario.tela().querySelector('tbody tr')).not.toBeNull();
  });
  it('reúne falhas de rede nas duas leituras', async () => {
    const problem = {
      type: 'about:blank',
      title: 'O servidor não está respondendo no momento. Tente de novo em alguns minutos.',
      status: 0,
      code: 'uniplus.client.network_error',
      traceId: '',
    };
    const listar = vi.fn(() => of({ ...resposta(), status: 0, problem }));
    const cenario = CenarioDaListaDeProcessos.preparar({ listar });
    cenario.controller
      .expectOne((pedido) => pedido.url === URL_LISTA)
      .error(new ProgressEvent('error'));
    await cenario.propagar();
    expect(cenario.tela().querySelectorAll('[role="alert"]')).toHaveLength(1);
    expect(cenario.tela().textContent).toContain(
      'os processos seletivos e os rascunhos importados',
    );
    expect(cenario.tela().textContent).toContain(problem.code);
    expect(
      cenario
        .tela()
        .querySelectorAll('ui-falha-de-leitura button, sel-rascunhos-importados button'),
    ).toHaveLength(1);
  });

  it('não reúne uma recusa antiga que já foi recuperada', async () => {
    const sucesso = { ok: true as const, data: [], status: 200, headers: new HttpHeaders() };
    const listar = vi.fn().mockReturnValueOnce(of(resposta())).mockReturnValue(of(sucesso));
    const cenario = CenarioDaListaDeProcessos.preparar({ listar });
    const botao = cenario
      .tela()
      .querySelector('sel-rascunhos-importados button') as HTMLButtonElement;
    botao.click();
    await cenario.propagar();
    falharProcessos(cenario);
    await cenario.propagar();
    expect(cenario.tela().querySelectorAll('[role="alert"]')).toHaveLength(1);
    expect(cenario.tela().textContent).not.toContain(
      'os processos seletivos e os rascunhos importados',
    );
  });
  it('leva o foco quando a recusa dos rascunhos passa a ser a da página', async () => {
    const respostaPendente = new Subject<ReturnType<typeof resposta>>();
    const listar = vi.fn().mockReturnValueOnce(of(resposta())).mockReturnValue(respostaPendente);
    const cenario = CenarioDaListaDeProcessos.preparar({ listar });
    const principal = document.createElement('main');
    principal.tabIndex = -1;
    document.body.append(principal);
    principal.append(cenario.tela());
    const botao = cenario
      .tela()
      .querySelector('sel-rascunhos-importados button') as HTMLButtonElement;
    botao.focus();
    botao.click();
    await cenario.propagar();
    falharProcessos(cenario);
    await cenario.propagar();
    respostaPendente.next(resposta());
    await cenario.propagar();
    await new Promise((resolver) => setTimeout(resolver, 0));
    await cenario.propagar();
    expect(document.activeElement).not.toBe(document.body);
    expect(document.body.textContent).not.toContain('Leitura concluída: rascunhos importados');
    cenario.fixture.destroy();
    principal.remove();
  });

  it.each([true, false])(
    'preserva o foco ao reunir avisos, dentro da seção: %s',
    async (dentro) => {
      const pendente = new Subject<ReturnType<typeof resposta>>();
      const cenario = CenarioDaListaDeProcessos.preparar({ listar: vi.fn(() => pendente) });
      document.body.append(cenario.tela());
      pendente.next(resposta());
      await cenario.propagar();
      const destino = cenario.tela().querySelector('#sel-processos-seletivos-title') as HTMLElement;
      const botao = cenario
        .tela()
        .querySelector('sel-rascunhos-importados button') as HTMLButtonElement;
      (dentro ? botao : destino).focus();
      falharProcessos(cenario);
      await cenario.propagar();
      expect(document.activeElement).toBe(destino);
      expect(document.body.textContent).not.toContain('Leitura concluída: rascunhos importados');
      cenario.fixture.destroy();
      cenario.tela().remove();
    },
  );

  it.each([true, false])(
    'mostra os rascunhos e preserva aria-busy quando processos falham: %s',
    async (falham) => {
      const itemDaLista = { ...item, nome: 'Rascunho de seleção' };
      const listar = vi.fn(() =>
        of({ ok: true as const, data: [itemDaLista], status: 200, headers: new HttpHeaders() }),
      );
      const cenario = CenarioDaListaDeProcessos.preparar({ listar });
      if (falham) {
        falharProcessos(cenario);
        await cenario.propagar();
      } else await cenario.responderLista([processo()]);
      expect(cenario.tela().querySelectorAll('[role="alert"]')).toHaveLength(falham ? 1 : 0);
      expect(cenario.tela().querySelector('sel-rascunhos-importados tbody')?.textContent).toContain(
        'Rascunho de seleção',
      );
      expect(
        cenario.tela().querySelector('sel-rascunhos-importados section')?.getAttribute('aria-busy'),
      ).toBe('false');
    },
  );
  it('não reúne uma falha de cursor após recuperação automática', async () => {
    const cursor = {
      ...resposta(),
      status: 410,
      problem: { ...recusa, status: 410, code: 'uniplus.cursor.expirado' },
    };
    const listar = vi
      .fn()
      .mockReturnValueOnce(of(sucesso))
      .mockReturnValueOnce(of(cursor))
      .mockReturnValue(of(sucesso));
    const cenario = CenarioDaListaDeProcessos.preparar({ listar });
    (
      cenario
        .tela()
        .querySelector('sel-rascunhos-importados [data-pager="next"]') as HTMLButtonElement
    ).click();
    await cenario.propagar();
    await cenario.propagar();
    cenario.controller
      .expectOne((pedido) => pedido.url === URL_LISTA)
      .flush(cursor.problem, {
        status: 410,
        statusText: 'Expirado',
        headers: { 'Content-Type': 'application/problem+json' },
      });
    await cenario.propagar();
    expect(listar).toHaveBeenCalledTimes(3);
    expect(cenario.tela().textContent).not.toContain(
      'os processos seletivos e os rascunhos importados',
    );
  });
});
