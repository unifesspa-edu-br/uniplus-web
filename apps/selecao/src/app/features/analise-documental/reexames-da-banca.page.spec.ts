import type { HttpTestingController } from '@angular/common/http/testing';
import { SituacaoDoReexameCodigo } from '@uniplus/shared-data/selecao';
import { formatarDataBr } from '@uniplus/shared-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SEM_CAPACIDADES } from '../../acesso/capacidades-na-banca';
import { capacidadesDoTeste } from '../../acesso/capacidades-na-banca.testing';
import {
  BANCA,
  URL_DA_BANCA,
  abrir,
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
  reexame,
} from './reexames-da-banca.testing';

const AGUARDANDO = {
  codigo: SituacaoDoReexameCodigo.AGUARDANDO_VERIFICACAO,
  rotulo: 'Aguardando a verificação de segurança',
};
const COM_PROXIMA = {
  headers: { Link: '</api/x?cursor=p2>; rel="next"', 'X-Total-Count': '2' },
};

const MARLENE = reexame({ recursoId: 'r2', numeroInscricao: '2027000002', nome: 'Marlene Teste' });

function armazenado(): string[] {
  const tudo: string[] = [];
  for (const local of [localStorage, sessionStorage]) {
    for (let i = 0; i < local.length; i += 1) {
      const chave = local.key(i) ?? '';
      tudo.push(chave, local.getItem(chave) ?? '');
    }
  }
  return tudo;
}

async function clicarNosReexames(fixture: Fixture, rotulo: string): Promise<void> {
  const area = (fixture.nativeElement as HTMLElement).querySelector('sel-reexames-da-banca');
  const botao = Array.from(area?.querySelectorAll('button') ?? []).find(
    (candidato) => candidato.textContent?.trim() === rotulo,
  );
  if (!botao) throw new Error(`Sem o botão ${rotulo} nos reexames`);
  botao.click();
  await assentar(fixture);
}

describe('AnaliseDocumentalPage — reexames da banca', () => {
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

  const raiz = (fixture: Fixture) => fixture.nativeElement as HTMLElement;

  function celulas(fixture: Fixture, coluna: string): string[] {
    return Array.from(
      raiz(fixture).querySelectorAll(`sel-reexames-da-banca td[data-label="${coluna}"]`),
      (celula) => celula.textContent?.trim() ?? '',
    );
  }

  function responderOutraBanca(url: string): void {
    pedidoDaLista(http, url).flush([cadastro({ avaliacaoId: 'a9' })]);
    pedidoDoResumo(http, url).flush(resumo());
    const novo = reexame({ recursoId: 'r9', numeroInscricao: '2027000009', nome: 'Marlene Teste' });
    pedidoDosReexames(http, url).flush([novo], COM_TOTAL(1));
  }

  async function trocarSemLevarNada(trocar: () => void, url: string): Promise<void> {
    const fixture = await abrirComReexames(http, [reexame()]);
    await clicar(fixture, 'Atualizar reexames');
    const atrasado = pedidoDosReexames(http);
    trocar();
    await assentar(fixture);
    expect(atrasado.cancelled).toBe(true);
    responderOutraBanca(url);
    await assentar(fixture);
    expect(texto(fixture)).toContain('Marlene Teste');
    expect(texto(fixture)).not.toMatch(/Leandro Teste|2027000001/);
  }

  it('põe a seção depois da lista dos cadastros, com título, tabela, paginação e botão próprios', async () => {
    const fixture = await abrirComReexames(http, [reexame()]);
    const cadastros = raiz(fixture).querySelector('sel-lista-dos-cadastros');
    const secao = raiz(fixture).querySelector('sel-reexames-da-banca');
    expect(secao?.previousElementSibling).toBe(cadastros);
    expect(secao?.querySelector('h2')?.textContent?.trim()).toBe('Reexame de recurso');
    expect(secao?.querySelector('table caption')?.textContent?.trim()).toBe('Reexames de recurso');
    expect(secao?.querySelector('nav')?.getAttribute('aria-label')).toBe('Paginação dos reexames');
    expect(botoes(fixture, 'Atualizar reexames')).toHaveLength(1);
  });

  it('pede 20 reexames por página, com o total, ao abrir a banca que reexamina', async () => {
    const fixture = await abrir();
    pedidoDaLista(http).flush([cadastro()]);
    pedidoDoResumo(http).flush(resumo());
    const pedido = pedidoDosReexames(http);
    expect(pedido.request.url).toBe(`${URL_DA_BANCA}/reexames-de-recurso`);
    expect(pedido.request.params.get('limit')).toBe('20');
    expect(pedido.request.params.get('include_total')).toBe('true');
    pedido.flush([reexame()], COM_TOTAL(1));
    await assentar(fixture);

    expect(texto(fixture)).toContain('Total de reexames: 1');
  });

  it('mostra os dados da linha, com o rótulo da API, o nome ausente e a data da banca', async () => {
    const semNome = reexame({
      recursoId: 'r2',
      numeroInscricao: '2027000002',
      nome: null,
      chamada: { id: 'c2', numero: 3 },
      situacao: AGUARDANDO,
      prazoEncerradoEm: '2027-02-04T13:00:00Z',
    });
    const fixture = await abrirComReexames(http, [reexame(), semNome]);

    expect(celulas(fixture, 'Inscrição')).toEqual(['2027000001', '2027000002']);
    expect(celulas(fixture, 'Nome')).toEqual(['Leandro Teste', 'nome não disponível']);
    expect(celulas(fixture, 'Chamada')).toEqual(['1', '3']);
    expect(celulas(fixture, 'Documentos reenviados')).toEqual(['2', '2']);
    expect(celulas(fixture, 'Fim do prazo')).toEqual([
      formatarDataBr('2027-02-03T14:35:00Z', 'datetime'),
      formatarDataBr('2027-02-04T13:00:00Z', 'datetime'),
    ]);
    expect(celulas(fixture, 'Situação')).toEqual([
      'Pendente',
      'Aguardando a verificação de segurança',
    ]);
  });

  it('leva cada linha ao reexame só com identificadores, com nome acessível distinto e sem dados pessoais', async () => {
    const fixture = await abrirComReexames(http, [reexame(), MARLENE]);
    const links = Array.from(
      raiz(fixture).querySelectorAll<HTMLAnchorElement>('sel-reexames-da-banca a'),
    );
    const destinos = [
      '/processo-seletivo/p/fases/f/etapas/e/bancas/b/analise-documental/reexames/r1',
      '/processo-seletivo/p/fases/f/etapas/e/bancas/b/analise-documental/reexames/r2',
    ];
    expect(links.map((link) => link.getAttribute('href'))).toEqual(destinos);
    expect(links.map((link) => link.getAttribute('aria-label'))).toEqual([
      'Abrir o reexame da inscrição 2027000001, Leandro Teste',
      'Abrir o reexame da inscrição 2027000002, Marlene Teste',
    ]);
    expect(document.title).not.toMatch(/Leandro|Marlene|2027000/);
    expect(armazenado().join(' ')).not.toMatch(/Leandro|Marlene|2027000/);
  });

  it('a falha de conexão nos reexames aparece com nova tentativa e não afeta os cadastros', async () => {
    const fixture = await abrir();
    pedidoDaLista(http).flush([cadastro()]);
    pedidoDoResumo(http).flush(resumo());
    pedidoDosReexames(http).error(new ProgressEvent('error'));
    await assentar(fixture);
    expect(texto(fixture)).toContain('Pessoa Candidata 1');
    expect(texto(fixture)).toContain('Não foi possível carregar os reexames');

    await clicar(fixture, 'Tentar novamente');
    pedidoDosReexames(http).flush([reexame()], COM_TOTAL(1));
    await assentar(fixture);

    expect(celulas(fixture, 'Nome')).toEqual(['Leandro Teste']);
    expect(texto(fixture)).toContain('Pessoa Candidata 1');
  });

  it('a falha de conexão nos cadastros não afeta os reexames', async () => {
    const fixture = await abrir();
    pedidoDaLista(http).error(new ProgressEvent('error'));
    pedidoDoResumo(http).flush(resumo());
    pedidoDosReexames(http).flush([reexame()], COM_TOTAL(1));
    await assentar(fixture);

    expect(texto(fixture)).toContain('Não foi possível carregar os cadastros');
    expect(texto(fixture)).not.toContain('Não foi possível carregar os reexames');
    expect(celulas(fixture, 'Nome')).toEqual(['Leandro Teste']);
  });

  it('a falha ao atualizar tira a tabela e avisa, e a nova tentativa a traz de volta', async () => {
    const fixture = await abrirComReexames(http, [reexame()]);
    await clicar(fixture, 'Atualizar reexames');
    recusar(pedidoDosReexames(http), 500, {});
    await assentar(fixture);

    expect(raiz(fixture).querySelector('sel-reexames-da-banca h2')).not.toBeNull();
    expect(raiz(fixture).querySelector('sel-reexames-da-banca table')).toBeNull();
    expect(texto(fixture)).toContain('Não foi possível carregar os reexames');
    expect(texto(fixture)).toContain('Pessoa Candidata 1');

    await clicar(fixture, 'Tentar novamente');
    pedidoDosReexames(http).flush([reexame()], COM_TOTAL(1));
    await assentar(fixture);

    expect(celulas(fixture, 'Nome')).toEqual(['Leandro Teste']);
  });

  it('a falha ao trocar de página conserva a página em tela e avisa', async () => {
    const fixture = await abrirComReexames(http, [reexame()], COM_PROXIMA.headers);
    await clicarNosReexames(fixture, 'Próximo');
    const pedido = pedidoDosReexames(http);
    expect(pedido.request.params.get('cursor')).toBe('p2');
    recusar(pedido, 500, {});
    await assentar(fixture);

    expect(celulas(fixture, 'Nome')).toEqual(['Leandro Teste']);
    expect(texto(fixture)).toContain('Não foi possível carregar os reexames');
  });

  it.each([
    [403, 'Atualizar reexames'],
    [404, 'Atualizar reexames'],
    [403, 'Próximo'],
    [404, 'Próximo'],
  ])(
    'com %s depois de mostrada a seção (%s), os dados saem da tela e a mensagem da API aparece',
    async (status, botao) => {
      const linha = reexame({ numeroInscricao: '2027000099' });
      const fixture = await abrirComReexames(http, [linha], COM_PROXIMA.headers);
      await clicarNosReexames(fixture, botao);
      recusar(pedidoDosReexames(http), status, ACESSO_ENCERRADO);
      await assentar(fixture);

      expect(raiz(fixture).innerHTML).not.toMatch(/Leandro Teste|2027000099/);
      expect(botoes(fixture, 'Atualizar reexames')).toHaveLength(0);
      expect(texto(fixture)).toContain('Seu acesso a esta banca terminou.');
      expect(texto(fixture)).toContain('Pessoa Candidata 1');
    },
  );

  it('depois da recusa, a nova tentativa que falha não traz os dados de volta', async () => {
    const linha = reexame({ numeroInscricao: '2027000099' });
    const fixture = await abrirComReexames(http, [linha], COM_PROXIMA.headers);
    await clicarNosReexames(fixture, 'Próximo');
    recusar(pedidoDosReexames(http), 403, ACESSO_ENCERRADO);
    await assentar(fixture);

    await clicar(fixture, 'Tentar novamente');
    recusar(pedidoDosReexames(http), 500, {});
    await assentar(fixture);

    expect(raiz(fixture).innerHTML).not.toMatch(/Leandro Teste|2027000099/);
    expect(botoes(fixture, 'Atualizar reexames')).toHaveLength(0);
    expect(raiz(fixture).querySelector('sel-reexames-da-banca h2')).not.toBeNull();
  });

  it('trocar de banca com leitura em andamento descarta a resposta e nada da anterior permanece', async () => {
    capacidadesDoTeste.set({
      ...SEM_CAPACIDADES,
      bancasDeAvaliacao: [BANCA, { ...BANCA, bancaId: 'c' }],
    });
    await trocarSemLevarNada(() => montagem.trocarDeBanca('c'), URL_DA_BANCA.replace(/b$/, 'c'));
  });

  it('trocar de processo com leitura em andamento descarta a resposta e nada do anterior permanece', async () => {
    await trocarSemLevarNada(
      () => montagem.trocarDeProcesso('p2'),
      URL_DA_BANCA.replace('/p/', '/p2/'),
    );
  });
});
