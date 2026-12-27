import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CadastroNaTela, cadastroAberto } from './cadastro.testing';
import { LeituraDoCadastro } from './leitura-do-cadastro';

describe('atualização do cadastro', () => {
  let tela: CadastroNaTela;
  let leitura: LeituraDoCadastro;

  beforeEach(async () => {
    tela = new CadastroNaTela();
    await tela.abrir();
    leitura = tela.fixture.debugElement.injector.get(LeituraDoCadastro);
  });
  afterEach(() => tela.desmontar());

  it('aplica os dados e o ETag novo quando houve mudança', async () => {
    const resultado = leitura.atualizar();
    await tela.responder(cadastroAberto({ numeroInscricao: '2' }), '"2"');
    expect(await resultado).toBe('mudou');
    expect(leitura.cadastro()?.numeroInscricao).toBe('2');
    expect(leitura.etag()).toBe('"2"');
  });

  it('considera iguais objetos com chaves em ordem diferente', async () => {
    const resultado = leitura.atualizar();
    const anterior = cadastroAberto();
    const invertido = Object.fromEntries(Object.entries(anterior).reverse());
    await tela.responder(invertido as typeof anterior, '"2"');
    expect(await resultado).toBe('igual');
    expect(leitura.etag()).toBe('"2"');
  });

  it('considera mudança na ordem dos documentos', async () => {
    const resultado = leitura.atualizar();
    const anterior = cadastroAberto();
    await tela.responder({ ...anterior, itens: [...(anterior.itens ?? [])].reverse() });
    expect(await resultado).toBe('mudou');
  });

  it('mantém os dados e o ETag quando a leitura falha', async () => {
    const anterior = leitura.cadastro();
    const resultado = leitura.atualizar();
    await tela.recusar(tela.pedidoDoCadastro(), 500, {});
    expect(await resultado).toBe('falhou');
    expect(leitura.cadastro()).toBe(anterior);
    expect(leitura.etag()).toBe('"1"');
  });

  it('retira o cadastro quando o acesso termina', async () => {
    const resultado = leitura.atualizar();
    await tela.recusar(tela.pedidoDoCadastro(), 403, {});
    expect(await resultado).toBe('retirado');
    expect(leitura.retirada()).not.toBeNull();
  });

  it('descarta a resposta quando outra leitura é iniciada', async () => {
    const resultado = leitura.atualizar();
    const atualizacao = tela.pedidoDoCadastro();
    leitura.reler();
    await tela.assentar();
    atualizacao.flush(cadastroAberto({ numeroInscricao: '2' }));
    expect(await resultado).toBe('falhou');
    await tela.responder(cadastroAberto(), '"3"');
  });

  it('não anuncia falha da consulta de um cadastro que saiu da tela', async () => {
    const resultado = leitura.atualizar();
    const consulta = tela.pedidoDoCadastro();
    const pedido = leitura.emTela();
    if (!pedido) throw new Error('Cadastro não aberto');
    leitura.abrir({ ...pedido, avaliacaoId: 'a2' });
    await tela.assentar();
    consulta.flush({}, { status: 500, statusText: 'Erro' });
    expect(await resultado).toBe('retirado');
    tela.http
      .expectOne((req) => req.url.endsWith('/avaliacoes/a2'))
      .flush(cadastroAberto({ avaliacaoId: 'a2' }));
    await tela.assentar();
  });

  it('descarta a resposta se houve gravação durante a consulta', async () => {
    let gravacao = 0;
    leitura.acompanharGravacao(
      () => gravacao,
      () => undefined,
    );
    const resultado = leitura.atualizar();
    gravacao += 1;
    await tela.responder(cadastroAberto({ numeroInscricao: '2' }), '"2"');
    expect(await resultado).toBe('falhou');
    expect(leitura.etag()).toBe('"1"');
  });
});
