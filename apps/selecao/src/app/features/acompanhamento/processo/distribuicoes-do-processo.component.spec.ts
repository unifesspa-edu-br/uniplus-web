import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { PERMISSAO, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import {
  CenarioDasDistribuicoes,
  ID_A,
  ID_B,
  distribuicoes,
  ofertaDe,
  rota,
} from './distribuicoes-do-processo.setup';

const ACOMPANHAR = PERMISSAO.selecao.processosAcompanhar;
const CONFIGURAR = PERMISSAO.selecao.processosConfigurar;
const OFERTA_ANTERIOR = ofertaDe({ nome: 'Oferta anterior' });
const OFERTA_TARDIA = ofertaDe({ nome: 'Oferta tardia' });

describe('DistribuicoesDoProcessoComponent: consulta, autorização e estados', () => {
  let cenario: CenarioDasDistribuicoes;

  beforeEach(() => {
    cenario = new CenarioDasDistribuicoes();
  });

  afterEach(() => cenario.http.verify({ ignoreCancelled: true }));

  it('aguarda as permissões serem carregadas sem consultar as distribuições', async () => {
    cenario.estadoDasPermissoes.set('carregando');
    await cenario.mostrar(ID_A);
    expect(cenario.consulta.situacao().estado).toBe('aguardando');
    expect(cenario.texto).toContain('Carregando distribuições');
    cenario.http.expectNone(() => true);
  });

  it('solicita as distribuições com o tipo de mídia do contrato', async () => {
    cenario.codigosPermitidos.set([ACOMPANHAR]);
    await cenario.mostrar(ID_A);
    const pedido = cenario.http.expectOne(rota(ID_A));
    expect(pedido.request.headers.get('Accept')).toBe(
      'application/vnd.uniplus.distribuicoes-do-processo.v1+json',
    );
    pedido.flush(distribuicoes(ID_A));
  });

  it.each([
    ['RASCUNHO', ACOMPANHAR],
    ['PUBLICADO', CONFIGURAR],
  ])('sem a permissão exigida para %s, nega acesso e não consulta', async (situacao, outra) => {
    cenario.codigosPermitidos.set([outra]);
    await cenario.mostrar(ID_A, situacao);
    expect(cenario.consulta.situacao().estado).toBe('sem-acesso');
    expect(cenario.texto).toContain('Acesso negado');
    expect(cenario.botao('Atualizar')).toBeUndefined();
    cenario.http.expectNone(() => true);
  });

  it.each([
    ['RASCUNHO', CONFIGURAR],
    ['PUBLICADO', ACOMPANHAR],
  ])(
    'com a permissão exigida para %s, consulta e mostra as ofertas',
    async (situacao, permissao) => {
      cenario.codigosPermitidos.set([permissao]);
      await cenario.mostrar(ID_A, situacao);
      await cenario.responder(ID_A);
      expect(cenario.consulta.situacao().estado).toBe('lido');
      expect(cenario.texto).toContain('Administração (Bacharelado)');
      expect(cenario.texto).toContain('Consultado em');
    },
  );

  it('trata processo sem ofertas como sucesso vazio, sem falha', async () => {
    cenario.codigosPermitidos.set([ACOMPANHAR]);
    await cenario.mostrar(ID_A);
    await cenario.responder(ID_A, []);
    expect(cenario.texto).toContain('Nenhuma oferta de curso');
    expect(cenario.texto).not.toContain('Não foi possível');
    expect(cenario.tela.querySelector('details')).toBeNull();
    expect(cenario.texto).toContain('Consultado em');
  });

  it('em falha mostra o erro e "Tentar novamente" consulta de novo', async () => {
    cenario.codigosPermitidos.set([ACOMPANHAR]);
    await cenario.mostrar(ID_A);
    cenario.http.expectOne(rota(ID_A)).flush({}, { status: 500, statusText: 'Erro' });
    await cenario.atualizarTela();
    expect(cenario.consulta.situacao().estado).toBe('falha');
    expect(cenario.texto).toContain('Não foi possível carregar as distribuições.');
    expect(cenario.texto).not.toContain('Consultado em');
    cenario.botao('Tentar novamente')?.click();
    await cenario.atualizarTela();
    await cenario.responder(ID_A, [ofertaDe({ nome: 'Oferta recuperada' })]);
    expect(cenario.texto).toContain('Oferta recuperada');
  });

  it('mostra a mensagem da resposta de erro', async () => {
    cenario.codigosPermitidos.set([ACOMPANHAR]);
    await cenario.mostrar(ID_A);
    cenario.http.expectOne(rota(ID_A)).flush(
      { title: 'Distribuições indisponíveis', status: 503, code: 'api.erro' },
      {
        status: 503,
        statusText: 'Erro',
        headers: { 'Content-Type': 'application/problem+json' },
      },
    );
    await cenario.atualizarTela();
    expect(cenario.texto).toContain('Distribuições indisponíveis');
  });

  it('bloqueia a atualização repetida enquanto a consulta corre', async () => {
    cenario.codigosPermitidos.set([ACOMPANHAR]);
    await cenario.mostrar(ID_A);
    expect(cenario.botao('Atualizar')?.getAttribute('aria-disabled')).toBe('true');
    cenario.botao('Atualizar')?.click();
    await cenario.atualizarTela();
    cenario.http.expectOne(rota(ID_A)).flush(distribuicoes(ID_A));
    await cenario.atualizarTela();
    expect(cenario.botao('Atualizar')?.getAttribute('aria-disabled')).toBeNull();
  });

  it('o botão Atualizar consulta de novo depois de uma leitura bem-sucedida', async () => {
    cenario.codigosPermitidos.set([ACOMPANHAR]);
    await cenario.mostrar(ID_A);
    await cenario.responder(ID_A);
    cenario.botao('Atualizar')?.click();
    await cenario.atualizarTela();
    await cenario.responder(ID_A, [ofertaDe({ nome: 'Oferta atualizada' })]);
    expect(cenario.texto).toContain('Oferta atualizada');
  });

  it('ao trocar o processo descarta os dados e cancela a resposta anterior', async () => {
    cenario.codigosPermitidos.set([ACOMPANHAR]);
    await cenario.mostrar(ID_A);
    await cenario.responder(ID_A, [OFERTA_ANTERIOR]);
    cenario.consulta.atualizar();
    await cenario.atualizarTela();
    const anterior = cenario.http.expectOne(rota(ID_A));
    await cenario.mostrar(ID_B);
    expect(cenario.dados()).toBeNull();
    expect(cenario.texto).not.toContain('Oferta anterior');
    expect(anterior.cancelled).toBe(true);
    expect(() => anterior.flush(distribuicoes(ID_A, [OFERTA_TARDIA]))).toThrow();
    await cenario.responder(ID_B, [ofertaDe({ nome: 'Oferta atual' })]);
    expect(cenario.texto).toContain('Oferta atual');
    expect(cenario.texto).not.toContain('Oferta tardia');
  });

  it('ao trocar a pessoa da sessão descarta os dados e cancela a resposta anterior', async () => {
    cenario.codigosPermitidos.set([ACOMPANHAR]);
    await cenario.mostrar(ID_A);
    await cenario.responder(ID_A, [OFERTA_ANTERIOR]);
    cenario.consulta.atualizar();
    await cenario.atualizarTela();
    const anterior = cenario.http.expectOne(rota(ID_A));
    cenario.usuario.set('usuario-b');
    await cenario.atualizarTela();
    expect(cenario.dados()).toBeNull();
    expect(cenario.texto).not.toContain('Oferta anterior');
    expect(anterior.cancelled).toBe(true);
    await cenario.responder(ID_A, [ofertaDe({ nome: 'Oferta atual' })]);
    expect(cenario.texto).toContain('Oferta atual');
  });

  it.each([
    [401, 'Você não tem acesso às distribuições deste processo seletivo.'],
    [403, 'Você não tem acesso às distribuições deste processo seletivo.'],
    [404, 'Este processo não foi encontrado.'],
  ])(
    'após sucesso, a resposta %s remove os dados e mostra a mensagem',
    async (status, mensagem) => {
      cenario.codigosPermitidos.set([ACOMPANHAR]);
      await cenario.mostrar(ID_A);
      await cenario.responder(ID_A, [OFERTA_ANTERIOR]);
      cenario.consulta.atualizar();
      await cenario.atualizarTela();
      cenario.http.expectOne(rota(ID_A)).flush({}, { status, statusText: 'Erro' });
      await cenario.atualizarTela();
      expect(cenario.texto).toContain(mensagem);
      expect(cenario.texto).not.toContain('Oferta anterior');
      expect(cenario.texto).not.toContain('Consultado em');
      expect(cenario.dados()).toBeNull();
    },
  );

  it('mantém os dados e o instante da consulta anterior quando a atualização falha', async () => {
    cenario.codigosPermitidos.set([ACOMPANHAR]);
    await cenario.mostrar(ID_A);
    await cenario.responder(ID_A, [OFERTA_ANTERIOR]);
    const situacao = cenario.consulta.situacao();
    const instante = situacao.estado === 'lido' ? situacao.consultadoEm : null;
    cenario.consulta.atualizar();
    await cenario.atualizarTela();
    cenario.http.expectOne(rota(ID_A)).flush({}, { status: 500, statusText: 'Erro' });
    await cenario.atualizarTela();
    expect(cenario.texto).toContain('Não foi possível carregar as distribuições.');
    expect(cenario.texto).toContain('Oferta anterior');
    expect(cenario.texto).toContain(`Última consulta com sucesso: ${instante}`);
    expect(cenario.texto).not.toContain('Consultado em');
  });

  it('descarta os dados e ignora a resposta tardia quando a permissão é revogada', async () => {
    cenario.codigosPermitidos.set([ACOMPANHAR]);
    await cenario.mostrar(ID_A);
    await cenario.responder(ID_A, [OFERTA_ANTERIOR]);
    cenario.consulta.atualizar();
    await cenario.atualizarTela();
    const anterior = cenario.http.expectOne(rota(ID_A));
    cenario.codigosPermitidos.set([]);
    await cenario.atualizarTela();
    expect(cenario.dados()).toBeNull();
    expect(cenario.texto).toContain('Acesso negado');
    expect(cenario.texto).not.toContain('Oferta anterior');
    anterior.flush(distribuicoes(ID_A, [OFERTA_TARDIA]));
    await cenario.atualizarTela();
    expect(cenario.texto).not.toContain('Oferta tardia');
  });

  it('informa a falha das permissões e permite tentar de novo sem consultar', async () => {
    cenario.estadoDasPermissoes.set('indisponivel');
    let tentativas = 0;
    TestBed.inject(PermissoesService).recarregar = () => {
      tentativas++;
      return Promise.resolve();
    };
    await cenario.mostrar(ID_A);
    expect(cenario.texto).toContain('Não foi possível conferir suas permissões. Tente novamente.');
    expect(cenario.texto).not.toContain('Carregando distribuições');
    cenario.botao('Tentar novamente')?.click();
    expect(tentativas).toBe(1);
    cenario.http.expectNone(() => true);
  });
});
