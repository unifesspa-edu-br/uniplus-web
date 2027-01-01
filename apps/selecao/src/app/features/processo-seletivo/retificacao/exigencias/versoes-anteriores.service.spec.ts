import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ProblemI18nService } from '@uniplus/shared-core/http';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import {
  baseDaRetificacao,
  documentoDaVersao,
  ERRO_503,
  OUTRO_PROCESSO_ID,
  PROCESSO_ID,
  provedoresDeLeitura,
  rotaDaConfiguracao,
} from '../retificacao.testing';
import { VersoesAnteriores } from './versoes-anteriores.service';

describe('VersoesAnteriores', () => {
  let leitura: VersoesAnteriores;
  let edicao: RetificacaoEmEdicao;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [...provedoresDeLeitura, RetificacaoEmEdicao, VersoesAnteriores],
    });
    leitura = TestBed.inject(VersoesAnteriores);
    edicao = TestBed.inject(RetificacaoEmEdicao);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());
  function pedido(id: string, versao: number) {
    return http.expectOne(
      (requisicao) =>
        requisicao.url === rotaDaConfiguracao(id) &&
        requisicao.params.get('versao') === String(versao),
    );
  }
  it('lê todas as versões anteriores somente quando chamada', async () => {
    edicao.abrir(baseDaRetificacao('Base', 3));
    expect(leitura.estado()).toEqual({ estado: 'naoLido' });
    http.expectNone(rotaDaConfiguracao(PROCESSO_ID));
    const lendo = leitura.ler();
    expect(leitura.estado().estado).toBe('lendo');
    pedido(PROCESSO_ID, 2).flush(documentoDaVersao('Segunda', 2));
    pedido(PROCESSO_ID, 1).flush(documentoDaVersao('Primeira', 1));
    await lendo;
    expect(leitura.estado()).toEqual({
      estado: 'lido',
      documentos: [documentoDaVersao('Primeira', 1), documentoDaVersao('Segunda', 2)],
    });
  });
  it('apresenta a falha traduzida e permite nova tentativa', async () => {
    edicao.abrir(baseDaRetificacao('Base', 2));
    const resolve = vi.spyOn(TestBed.inject(ProblemI18nService), 'resolve');
    const lendo = leitura.ler();
    pedido(PROCESSO_ID, 1).flush(null, ERRO_503);
    await lendo;
    const estado = leitura.estado();
    expect(estado.estado).toBe('falha');
    if (estado.estado !== 'falha') throw new Error('Falha esperada');
    expect(resolve).toHaveBeenCalledOnce();
    expect(estado.mensagem).toBe(resolve.mock.results[0].value.title);
    const repetida = leitura.ler();
    pedido(PROCESSO_ID, 1).flush(documentoDaVersao('Primeira', 1));
    await repetida;
    expect(leitura.estado().estado).toBe('lido');
  });
  /** A versão 1 responde e a 2 falha. */
  async function lerComFalhaNaSegunda(): Promise<void> {
    const lendo = leitura.ler();
    pedido(PROCESSO_ID, 1).flush(documentoDaVersao('Primeira', 1));
    pedido(PROCESSO_ID, 2).flush(null, ERRO_503);
    await lendo;
    expect(leitura.estado().estado).toBe('falha');
  }
  it('na nova tentativa, pede só a versão que falhou e traz as duas', async () => {
    edicao.abrir(baseDaRetificacao('Base', 3));
    await lerComFalhaNaSegunda();
    const repetida = leitura.ler();
    http.expectNone((requisicao) => requisicao.params.get('versao') === '1');
    pedido(PROCESSO_ID, 2).flush(documentoDaVersao('Segunda', 2));
    await repetida;
    expect(leitura.estado()).toEqual({
      estado: 'lido',
      documentos: [documentoDaVersao('Primeira', 1), documentoDaVersao('Segunda', 2)],
    });
  });
  it('trocada a base, descarta o que foi lido e pede todas as versões', async () => {
    edicao.abrir(baseDaRetificacao('Base', 3));
    await lerComFalhaNaSegunda();
    edicao.abrir(baseDaRetificacao('Outra base', 3));
    const nova = leitura.ler();
    pedido(PROCESSO_ID, 1).flush(documentoDaVersao('Outra primeira', 1));
    pedido(PROCESSO_ID, 2).flush(documentoDaVersao('Outra segunda', 2));
    await nova;
    expect(leitura.estado()).toEqual({
      estado: 'lido',
      documentos: [documentoDaVersao('Outra primeira', 1), documentoDaVersao('Outra segunda', 2)],
    });
  });
  it('não faz chamada para a primeira versão', async () => {
    edicao.abrir(baseDaRetificacao('Base', 1));
    await leitura.ler();
    expect(leitura.estado()).toEqual({ estado: 'lido', documentos: [] });
    http.expectNone(rotaDaConfiguracao(PROCESSO_ID));
  });
  it.each(['processo', 'versão'])('descarta leitura superada por troca de %s', async (troca) => {
    edicao.abrir(baseDaRetificacao('Base', 2));
    const primeira = leitura.ler();
    const antiga = pedido(PROCESSO_ID, 1);
    const novaBase = baseDaRetificacao('Outra', troca === 'versão' ? 1 : 2);
    edicao.abrir({ ...novaBase, id: troca === 'processo' ? OUTRO_PROCESSO_ID : PROCESSO_ID });
    expect(leitura.estado().estado).toBe('naoLido');
    const segunda = leitura.ler();
    if (troca === 'processo') pedido(OUTRO_PROCESSO_ID, 1).flush(documentoDaVersao('Outra', 1));
    await segunda;
    const estado = leitura.estado();
    antiga.flush(documentoDaVersao('Antiga', 1));
    await primeira;
    expect(leitura.estado()).toEqual(estado);
  });
});
