import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { SituacaoDoProcessoSeletivoCodigo } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LeituraDaVersaoVigente } from './leitura-da-versao-vigente.service';
import { RetificacaoEmEdicao } from './retificacao-em-edicao';
import {
  PROCESSO_ID,
  comEtag,
  documentoDaVersao,
  processoNaSituacao,
  provedoresDeLeitura,
  rotaDaConfiguracao,
  rotaDoProcesso,
} from './retificacao.testing';

const rotaDoAndamento = `${rotaDoProcesso(PROCESSO_ID)}/andamento-fases`;
const mensagem = 'A versão mudou durante a leitura. Recarregue a página para tentar novamente.';

describe('Andamento na leitura da retificação', () => {
  let leitura: LeituraDaVersaoVigente;
  let edicao: RetificacaoEmEdicao;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [...provedoresDeLeitura, RetificacaoEmEdicao, LeituraDaVersaoVigente],
    });
    leitura = TestBed.inject(LeituraDaVersaoVigente);
    edicao = TestBed.inject(RetificacaoEmEdicao);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  function responderBase(): void {
    http
      .expectOne(rotaDoProcesso(PROCESSO_ID))
      .flush(processoNaSituacao(PROCESSO_ID, SituacaoDoProcessoSeletivoCodigo.PUBLICADO));
    http
      .expectOne(rotaDaConfiguracao(PROCESSO_ID))
      .flush(documentoDaVersao('Processo'), comEtag('"v3"'));
  }
  function responderAndamento(codigo: 'CONCLUIDA' | 'EM_ANDAMENTO', versao = 3): void {
    const requisicao = http.expectOne(rotaDoAndamento);
    expect(requisicao.request.method).toBe('GET');
    requisicao.flush({
      numeroDaVersao: versao,
      fases: [
        { chave: 'inscricao', tipoFaseCodigo: 'INSCRICAO', andamento: { codigo, rotulo: 'Fase' } },
      ],
    });
  }
  async function abrir(): Promise<void> {
    const promessa = leitura.ler(PROCESSO_ID);
    responderBase();
    responderAndamento('CONCLUIDA');
    await promessa;
  }
  it('expõe o andamento lido e distingue fase ausente', async () => {
    await abrir();
    expect(leitura.estado().estado).toBe('aberta');
    expect(leitura.andamentoDasFases().get('inscricao')).toBe('CONCLUIDA');
    expect(leitura.faseConcluida('inscricao')).toBe(true);
    expect(leitura.andamentoConhecido('ausente')).toBe(false);
    expect(leitura.faseConcluida('ausente')).toBe(false);
  });
  it('atualiza o andamento na releitura', async () => {
    await abrir();
    const promessa = leitura.relerVersaoAtual();
    responderBase();
    responderAndamento('EM_ANDAMENTO');
    expect(await promessa).toMatchObject({ resultado: 'versaoTrocada' });
    expect(leitura.andamentoConhecido('inscricao')).toBe(true);
    expect(leitura.faseConcluida('inscricao')).toBe(false);
  });
  it.each([404, 422, 403])('não abre quando o andamento responde %i', async (status) => {
    const promessa = leitura.ler(PROCESSO_ID);
    responderBase();
    http.expectOne(rotaDoAndamento).flush(null, { status, statusText: 'Erro' });
    await promessa;
    expect(leitura.estado().estado).toBe('falha');
    expect(edicao.base()).toBeNull();
  });
  it('orienta a recarregar quando as versões diferem', async () => {
    const promessa = leitura.ler(PROCESSO_ID);
    responderBase();
    responderAndamento('CONCLUIDA', 4);
    await promessa;
    expect(leitura.estado()).toMatchObject({ estado: 'falha', mensagem });
    expect(edicao.base()).toBeNull();
  });
  it('preserva o andamento quando a releitura falha', async () => {
    await abrir();
    const promessa = leitura.relerVersaoAtual();
    responderBase();
    http.expectOne(rotaDoAndamento).flush(null, { status: 404, statusText: 'Erro' });
    expect(await promessa).toMatchObject({ resultado: 'falha', problema: { status: 404 } });
    expect(leitura.faseConcluida('inscricao')).toBe(true);
  });
  it('informa a divergência de versões na releitura', async () => {
    await abrir();
    const promessa = leitura.relerVersaoAtual();
    responderBase();
    responderAndamento('EM_ANDAMENTO', 4);
    expect(await promessa).toMatchObject({ resultado: 'falha', problema: { title: mensagem } });
    expect(leitura.faseConcluida('inscricao')).toBe(true);
  });
});
