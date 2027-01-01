import { SituacaoDoCadastroCodigo } from '@uniplus/shared-data/selecao';
import type { HttpTestingController } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SEM_CAPACIDADES } from '../../acesso/capacidades-na-banca';
import { capacidadesDoTeste } from '../../acesso/capacidades-na-banca.testing';
import {
  abrir,
  abrirCom,
  abrirComCorpos,
  assentar,
  botoes,
  cadastro,
  clicar,
  montar,
  pedidoDaLista,
  pedidoDoResumo,
  recusar,
  responder,
  responderReexamesVazios,
  resumo,
  texto,
  type Fixture,
  type Montagem,
} from './analise-documental.testing';

describe('AnaliseDocumentalPage — leitura e acesso', () => {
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

  const celulas = (fixture: Fixture, coluna: string): string[] =>
    Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll(`td[data-label="${coluna}"]`),
      (celula) => celula.textContent?.trim() ?? '',
    );

  async function escolher(fixture: Fixture, indice: number, valor: string): Promise<void> {
    const campo = (fixture.nativeElement as HTMLElement).querySelectorAll('select')[indice];
    campo.value = valor;
    campo.dispatchEvent(new Event('change'));
    await assentar(fixture);
  }

  it('identifica cada cadastro pelo número da inscrição e pelo nome, também no botão', async () => {
    const fixture = await abrirCom(http, [cadastro(), cadastro({ avaliacaoId: 'a2' })]);

    expect(celulas(fixture, 'Cadastro')).toEqual([
      'Inscrição 2027000001, Pessoa Candidata 1',
      'Inscrição 2027000002, Pessoa Candidata 2',
    ]);
    expect(celulas(fixture, 'Modalidade')[0]).toBe('Ampla concorrência');
    expect(celulas(fixture, 'Chamada')[0]).toBe('1');
    expect(botoes(fixture, 'Assumir').map((botao) => botao.getAttribute('aria-label'))).toEqual([
      'Assumir o cadastro da inscrição 2027000001, Pessoa Candidata 1, Ampla concorrência, chamada 1',
      'Assumir o cadastro da inscrição 2027000002, Pessoa Candidata 2, Ampla concorrência, chamada 1',
    ]);
    expect(texto(fixture)).toContain('2 cadastros na página');
  });

  it.each([
    ['omitido', undefined],
    ['nulo', null],
  ])('com o nome %s, mostra o número e diz que o nome não está disponível', async (_, nome) => {
    const semNome = cadastro({ nome });
    const fixture = await abrirCom(http, [semNome, cadastro({ avaliacaoId: 'a2' })]);

    expect(celulas(fixture, 'Cadastro')[0]).toBe('Inscrição 2027000001, nome não disponível');
    expect(botoes(fixture, 'Assumir')[0].getAttribute('aria-label')).toBe(
      'Assumir o cadastro da inscrição 2027000001, nome não disponível, Ampla concorrência, chamada 1',
    );
  });

  it('diz a situação em texto e com quem o cadastro está', async () => {
    const emAnalise = { situacao: SituacaoDoCadastroCodigo.EM_ANALISE } as const;
    const fixture = await abrirCom(http, [
      cadastro(),
      cadastro({ ...emAnalise, avaliacaoId: 'a2', atribuidaAMim: true }),
      cadastro({
        ...emAnalise,
        avaliacaoId: 'a3',
        atribuidaA: { designacaoId: 'd', nome: 'Pessoa Exemplo' },
      }),
      cadastro({ ...emAnalise, avaliacaoId: 'a4', atribuidaA: { designacaoId: 'd', nome: null } }),
    ]);

    expect(celulas(fixture, 'Situação')).toEqual([
      'Disponível',
      'Em análise, com você',
      'Em análise, com Pessoa Exemplo',
      'Em análise, com pessoa sem nome informado',
    ]);
    expect(botoes(fixture, 'Assumir')).toHaveLength(1);
  });

  it.each([
    [5, 'no máximo 5 cadastros em análise por pessoa'],
    [null, 'sem limite de cadastros em análise por pessoa'],
  ])('diz quantos a pessoa tem e o limite %s da chamada', async (limite, esperado) => {
    const fixture = await abrirCom(http, [cadastro()], resumo({ limite }, 1));

    expect(texto(fixture)).toContain('Você tem 1 cadastro em análise.');
    expect(texto(fixture)).toContain(`Chamada 1: ${esperado}.`);
  });

  it('sem o número da chamada na resposta, não o inventa nem oferece filtrar por ele', async () => {
    const chamada = { id: 'c1' };
    const regras = { ...resumo(), chamadas: [{ ...chamada, permiteAssumir: true, limite: 5 }] };
    const fixture = await abrirComCorpos(http, [{ ...cadastro(), chamada }], regras);

    expect(celulas(fixture, 'Chamada')).toEqual(['Não informada']);
    expect(botoes(fixture, 'Assumir')[0].getAttribute('aria-label')).toBe(
      'Assumir o cadastro da inscrição 2027000001, Pessoa Candidata 1, Ampla concorrência',
    );
    const filtros = (fixture.nativeElement as HTMLElement).querySelector('ui-filter-bar');
    expect(filtros?.textContent).toContain('Modalidade');
    expect(filtros?.textContent).not.toContain('Chamada');
    expect(texto(fixture)).toContain('No máximo 5 cadastros em análise por pessoa.');
    expect(texto(fixture)).not.toContain('undefined');
  });

  it('tem o nome da banca no título, porque ela pode decidir por votação', async () => {
    const fixture = await abrirCom(http, [cadastro()]);
    const titulo = (fixture.nativeElement as HTMLElement).querySelector('h1');

    expect(titulo?.textContent?.trim()).toBe('Banca de análise');
    expect(texto(fixture)).not.toContain('nálise documental');
  });

  it('filtra por situação, modalidade e chamada na própria API', async () => {
    const fixture = await abrirCom(http, [cadastro()]);
    await escolher(fixture, 0, 'DISPONIVEL');
    pedidoDaLista(http).flush([cadastro()]);
    await escolher(fixture, 1, 'AC');
    pedidoDaLista(http).flush([cadastro()]);
    await escolher(fixture, 2, 'c1');

    const pedido = pedidoDaLista(http);
    expect(pedido.request.params.get('situacao')).toBe('DISPONIVEL');
    expect(pedido.request.params.get('modalidade')).toBe('AC');
    expect(pedido.request.params.get('chamadaId')).toBe('c1');
    pedido.flush([]);
  });

  it('pede 20 por página e todos os cadastros; «Só os meus» vale também na página seguinte', async () => {
    const fixture = await abrir();
    const primeira = pedidoDaLista(http);
    expect(primeira.request.params.get('limit')).toBe('20');
    expect(primeira.request.params.has('atribuidaAMim')).toBe(false);
    primeira.flush([cadastro()]);
    pedidoDoResumo(http).flush(resumo());
    responderReexamesVazios(http);
    await assentar(fixture);

    await escolher(fixture, 3, 'meus');

    const filtrado = pedidoDaLista(http);
    expect(filtrado.request.params.get('atribuidaAMim')).toBe('true');
    expect(filtrado.request.params.has('cursor')).toBe(false);
    filtrado.flush([]);
  });

  it('a quem só avalia, mostra com quem está o cadastro de outra pessoa e não oferece abrir', async () => {
    const fixture = await abrirCom(http, [
      cadastro({
        situacao: SituacaoDoCadastroCodigo.EM_ANALISE,
        atribuidaA: { designacaoId: 'd', nome: 'Pessoa Exemplo' },
      }),
    ]);

    expect(celulas(fixture, 'Situação')).toEqual(['Em análise, com Pessoa Exemplo']);
    expect(celulas(fixture, 'Ações')).toEqual(['Sem ação']);
    expect(texto(fixture)).not.toContain('Abrir');
  });

  it('sem filtro e sem cadastro, diz que a banca não tem cadastro', async () => {
    const fixture = await abrirCom(http, []);

    expect(texto(fixture)).toContain('Nenhum cadastro nesta banca');
    expect(botoes(fixture, 'Limpar filtros')).toHaveLength(0);
  });

  it('filtrando só os disponíveis, diz que não há disponível e limpa levando o foco ao filtro', async () => {
    const fixture = await abrirCom(http, [cadastro()]);
    await escolher(fixture, 0, 'DISPONIVEL');
    pedidoDaLista(http).flush([]);
    await assentar(fixture);
    expect(texto(fixture)).toContain('Nenhum cadastro disponível nesta banca');

    await clicar(fixture, 'Limpar filtros');
    pedidoDaLista(http).flush([cadastro()]);
    await assentar(fixture);

    expect(document.activeElement).toBe(fixture.nativeElement.querySelector('select'));
  });

  it('com outros filtros sem resultado, fala dos filtros', async () => {
    const fixture = await abrirCom(http, [cadastro()]);
    await escolher(fixture, 1, 'AC');
    pedidoDaLista(http).flush([]);
    await assentar(fixture);

    expect(texto(fixture)).toContain('Nenhum cadastro com estes filtros');
  });

  it('avisa que não há cadastro disponível quando todos estão em análise', async () => {
    const fixture = await abrirCom(http, [
      cadastro({ situacao: SituacaoDoCadastroCodigo.EM_ANALISE, atribuidaAMim: true }),
    ]);

    expect(texto(fixture)).toContain('Não há cadastro disponível para assumir nesta banca.');
  });

  it('enquanto lê, diz que está carregando os cadastros', async () => {
    const fixture = await abrir();

    expect(texto(fixture)).toContain('Carregando os cadastros');
    await responder(fixture, http, []);
  });

  it('no 404, não afirma se a banca existe', async () => {
    const fixture = await abrir();
    recusar(pedidoDaLista(http), 404, {});
    pedidoDoResumo(http).flush(resumo());
    responderReexamesVazios(http);
    await assentar(fixture);

    expect(texto(fixture)).toContain('Ela não foi encontrada ou você não tem acesso a ela.');
    expect(fixture.nativeElement.querySelector('table')).toBeNull();
  });

  it('no 403 de quem tem inscrição no processo, explica por que não atua', async () => {
    const fixture = await abrir();
    recusar(pedidoDaLista(http), 403, {
      code: 'uniplus.auth.impedido_por_inscricao_no_processo',
    });
    pedidoDoResumo(http).flush(resumo());
    responderReexamesVazios(http);
    await assentar(fixture);

    expect(texto(fixture)).toContain('Você tem inscrição neste processo');
  });

  it('se a releitura recusa o acesso, o foco sai do botão removido e vai para o título', async () => {
    const fixture = await abrirCom(http, [cadastro()]);
    botoes(fixture, 'Atualizar lista')[0].focus();
    await clicar(fixture, 'Atualizar lista');
    recusar(pedidoDaLista(http), 404, {});
    pedidoDoResumo(http).flush(resumo());
    await assentar(fixture);

    expect(document.activeElement).toBe(fixture.nativeElement.querySelector('h1'));
  });

  it('sem designação para avaliar nesta banca, não consulta os cadastros', async () => {
    capacidadesDoTeste.set(SEM_CAPACIDADES);
    const fixture = await abrir();

    expect(texto(fixture)).toContain('Não foi possível abrir esta banca');
  });

  it('na falha de leitura, oferece tentar de novo e lê outra vez', async () => {
    const fixture = await abrir();
    recusar(pedidoDaLista(http), 500, {});
    pedidoDoResumo(http).flush(resumo());
    responderReexamesVazios(http);
    await assentar(fixture);
    expect(texto(fixture)).toContain('Não foi possível carregar os cadastros');

    await clicar(fixture, 'Tentar novamente');
    pedidoDaLista(http).flush([cadastro()]);
    await assentar(fixture);

    expect(botoes(fixture, 'Assumir')).toHaveLength(1);
  });
});
