import { HttpContext, HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { apiFailure, apiOk } from '@uniplus/shared-core/http';
import {
  DecisoesDaHomologacaoApi,
  IdentificadoresDaApuracaoApi,
} from '@uniplus/shared-data/selecao';
import { of, Subject } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ParecerEmConjunto } from '../../parecer-da-banca/parecer-em-conjunto';
import { ATO_DA_HOMOLOGACAO } from './ato-da-homologacao';

const local = { processoId: 'p', faseId: 'f', bancaId: 'b' };
const filtro = {
  sugestao: null,
  situacaoDoParecer: null,
  numeroDaInscricao: 'numero-ficticio',
} as const;
const headers = new HttpHeaders();
const chave = (contexto: HttpContext) =>
  [...contexto.keys()]
    .map((token) => contexto.get(token))
    .find((valor) => typeof valor === 'string');
const ok = () => apiOk({ quantidadeDeDecisoes: 1, decididoEm: '2026-12-18' }, 200, headers);
const ids = (quantidade: number) =>
  Array.from({ length: quantidade }, (_, i) => ({
    inscricaoId: `id-${i}`,
    numeroInscricao: `numero-${i}`,
  }));
const falha = (status: number, errors: { field: string; code: string; message: string }[] = []) =>
  apiFailure({ type: '', title: '', status, code: 'erro', traceId: '', errors }, status, headers);

describe('DeferimentoEmConjunto', () => {
  let servico: ParecerEmConjunto;
  let decidir: ReturnType<typeof vi.fn>;
  let listar: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    decidir = vi.fn(() => of(ok()));
    listar = vi.fn(() => of(apiOk(ids(0), 200, headers)));
    TestBed.configureTestingModule({
      providers: [
        ATO_DA_HOMOLOGACAO,
        ParecerEmConjunto,
        { provide: DecisoesDaHomologacaoApi, useValue: { decidir } },
        { provide: IdentificadoresDaApuracaoApi, useValue: { listar } },
      ],
    });
    servico = TestBed.inject(ParecerEmConjunto);
  });

  it('envia a página sem texto complementar', async () => {
    await servico.executar(local, 'motivo', { tipo: 'pagina', ids: ['id-1'] });
    expect(decidir.mock.calls[0][1]).toEqual({
      resultado: 'DEFERIDA',
      motivoId: 'motivo',
      inscricaoIds: ['id-1'],
    });
    expect(servico.etapa()).toBe('concluido');
  });

  it('lê o filtro e envia 2.400 inscrições em pedidos sequenciais com chaves diferentes', async () => {
    const todos = ids(2400);
    listar
      .mockReturnValueOnce(
        of(
          apiOk(
            todos.slice(0, 1000),
            200,
            new HttpHeaders({ Link: '</api/x?cursor=p2>; rel="next"' }),
          ),
        ),
      )
      .mockReturnValueOnce(
        of(
          apiOk(
            todos.slice(1000, 2000),
            200,
            new HttpHeaders({ Link: '</api/x?cursor=p3>; rel="next"' }),
          ),
        ),
      )
      .mockReturnValueOnce(of(apiOk(todos.slice(2000), 200, headers)));
    await servico.executar(local, 'motivo', { tipo: 'filtro', filtro, quantidade: 2400 });
    expect(listar.mock.calls[0][1]).toEqual({
      ...filtro,
      sugestao: 'DEFERIR',
      situacaoDoParecer: 'SEM_PARECER',
    });
    expect(decidir.mock.calls.map((c) => c[1].inscricaoIds.length)).toEqual([1000, 1000, 400]);
    expect(decidir.mock.calls.flatMap((c) => c[1].inscricaoIds)).toEqual(
      ids(2400).map((i) => i.inscricaoId),
    );
    expect(new Set(decidir.mock.calls.map((c) => chave(c[2]))).size).toBe(3);
  });

  it('não envia quando a contagem mudou', async () => {
    listar.mockReturnValue(of(apiOk(ids(2), 200, headers)));
    await servico.executar(local, 'motivo', { tipo: 'filtro', filtro, quantidade: 3 });
    expect(servico.etapa()).toBe('contagem-mudou');
    expect(servico.novaQuantidade()).toBe(2);
    expect(decidir).not.toHaveBeenCalled();
  });

  it('interrompe a coleta quando uma página indica resultado publicado', async () => {
    listar.mockReturnValueOnce(
      of(apiOk(ids(1), 200, new HttpHeaders({ Link: '</api/x?cursor=p2>; rel="next"' }))),
    );
    listar.mockReturnValueOnce(
      of(apiOk(ids(1), 200, new HttpHeaders({ 'X-Resultado-Publicado': 'true' }))),
    );
    await servico.executar(local, 'motivo', { tipo: 'filtro', filtro, quantidade: 2 });
    expect(servico.resultadoPublicado()).toBe(true);
    expect(decidir).not.toHaveBeenCalled();
  });

  it('interrompe na recusa e associa posições ao pedido corrente', async () => {
    listar.mockReturnValue(of(apiOk(ids(2400), 200, headers)));
    decidir.mockReturnValueOnce(of(ok())).mockReturnValueOnce(
      of(
        falha(422, [
          {
            field: 'inscricaoIds[2]',
            code: 'uniplus.selecao.parecer_da_inscricao.parecer_repetido',
            message: '',
          },
        ]),
      ),
    );
    await servico.executar(local, 'motivo', { tipo: 'filtro', filtro, quantidade: 2400 });
    expect(servico.feitas()).toBe(1000);
    expect(decidir).toHaveBeenCalledTimes(2);
    expect(servico.inscricoesRecusadas()[0]).toMatchObject({
      inscricaoId: 'id-1002',
      numero: 'numero-1002',
    });
  });

  it('repete o mesmo corpo e contexto de chave após falha incerta', async () => {
    decidir.mockReturnValueOnce(of(falha(503)));
    await servico.executar(local, 'motivo', { tipo: 'pagina', ids: ['id-1'] });
    expect(servico.incerta()).toBe(true);
    await servico.repetir();
    expect(decidir.mock.calls[1][1]).toEqual(decidir.mock.calls[0][1]);
    expect(chave(decidir.mock.calls[0][2])).toBeTruthy();
    expect(chave(decidir.mock.calls[1][2])).toBe(chave(decidir.mock.calls[0][2]));
  });

  it('para entre pedidos', async () => {
    const resposta = new Subject<ReturnType<typeof ok>>();
    decidir.mockReturnValueOnce(resposta);
    const execucao = servico.executar(local, 'motivo', {
      tipo: 'pagina',
      ids: ids(1001).map((i) => i.inscricaoId),
    });
    servico.parar();
    resposta.next(ok());
    resposta.complete();
    await execucao;
    expect(servico.etapa()).toBe('interrompido');
    expect(servico.feitas()).toBe(1000);
    expect(decidir).toHaveBeenCalledTimes(1);
  });

  it('interrompe a leitura pendente quando o serviço é destruído', async () => {
    const resposta = new Subject<ReturnType<typeof apiOk<ReturnType<typeof ids>>>>();
    listar.mockReturnValueOnce(resposta);
    const execucao = servico.executar(local, 'motivo', { tipo: 'filtro', filtro, quantidade: 1 });
    TestBed.resetTestingModule();
    resposta.next(apiOk(ids(1), 200, new HttpHeaders({ Link: '</api/x?cursor=p2>; rel="next"' })));
    resposta.complete();
    await execucao;
    expect(listar).toHaveBeenCalledTimes(1);
    expect(decidir).not.toHaveBeenCalled();
    expect(servico.etapa()).toBe('ocioso');
  });

  it('não inicia outro bloco quando o serviço é destruído durante o envio', async () => {
    const resposta = new Subject<ReturnType<typeof ok>>();
    decidir.mockReturnValueOnce(resposta);
    const execucao = servico.executar(local, 'motivo', {
      tipo: 'pagina',
      ids: ids(1001).map((item) => item.inscricaoId),
    });
    TestBed.resetTestingModule();
    resposta.next(ok());
    resposta.complete();
    await execucao;
    expect(decidir).toHaveBeenCalledTimes(1);
  });

  it('ignora leitura tardia após descarte', async () => {
    const resposta = new Subject<ReturnType<typeof apiOk<ReturnType<typeof ids>>>>();
    listar.mockReturnValueOnce(resposta);
    const execucao = servico.executar(local, 'motivo', { tipo: 'filtro', filtro, quantidade: 1 });
    servico.descartar();
    resposta.next(apiOk(ids(1), 200, headers));
    resposta.complete();
    await execucao;
    expect(servico.etapa()).toBe('ocioso');
    expect(decidir).not.toHaveBeenCalled();
  });

  it('ignora envio tardio e não envia os blocos restantes após descarte', async () => {
    const resposta = new Subject<ReturnType<typeof ok>>();
    decidir.mockReturnValueOnce(resposta);
    const execucao = servico.executar(local, 'motivo', {
      tipo: 'pagina',
      ids: ids(1001).map((item) => item.inscricaoId),
    });
    servico.descartar();
    resposta.next(ok());
    resposta.complete();
    await execucao;
    expect(decidir).toHaveBeenCalledTimes(1);
    expect(servico.etapa()).toBe('ocioso');
    expect(servico.feitas()).toBe(0);
  });

  it('descarta envio incerto e permite novo envio com outra chave', async () => {
    decidir.mockReturnValueOnce(of(falha(503)));
    await servico.executar(local, 'motivo', { tipo: 'pagina', ids: ['id-1'] });
    const chaveAnterior = chave(decidir.mock.calls[0][2]);
    servico.descartar();
    expect(servico.etapa()).toBe('ocioso');
    expect(servico.incerta()).toBe(false);
    expect(servico.feitas()).toBe(0);
    await servico.repetir();
    expect(decidir).toHaveBeenCalledTimes(1);
    await servico.executar(local, 'motivo', { tipo: 'pagina', ids: ['id-2'] });
    expect(servico.etapa()).toBe('concluido');
    expect(chave(decidir.mock.calls[1][2])).not.toBe(chaveAnterior);
  });

  it('não envia quando a leitura falha', async () => {
    listar.mockReturnValue(of(falha(403)));
    await servico.executar(local, 'motivo', { tipo: 'filtro', filtro, quantidade: 1 });
    expect(servico.etapa()).toBe('falha-na-leitura');
    expect(decidir).not.toHaveBeenCalled();
  });

  it.each([
    [400, 'uniplus.paginacao.cursor_invalido'],
    [410, 'uniplus.paginacao.cursor_expirado'],
    [409, 'uniplus.selecao.ato_da_banca.configuracao_mudou'],
  ])('interrompe a leitura com recusa %i %s', async (status, code) => {
    const problema = { type: '', title: '', status, code, traceId: '', errors: [] };
    listar.mockReturnValue(of(apiFailure(problema, status, headers)));
    await servico.executar(local, 'motivo', { tipo: 'filtro', filtro, quantidade: 1 });
    expect(servico.etapa()).toBe('interrompido');
    expect(servico.recusa()?.problema).toEqual(problema);
    expect(decidir).not.toHaveBeenCalled();
  });

  it.each([
    [409, 'uniplus.selecao.classificacao.calculo_substituido'],
    [404, 'uniplus.acesso.negado'],
  ])('trata como falha da leitura a recusa %i %s, que não é deste ato', async (status, code) => {
    const problema = { type: '', title: '', status, code, traceId: '', errors: [] };
    listar.mockReturnValue(of(apiFailure(problema, status, headers)));
    await servico.executar(local, 'motivo', { tipo: 'filtro', filtro, quantidade: 1 });
    expect(servico.etapa()).toBe('falha-na-leitura');
    expect(servico.recusa()).toBeNull();
    expect(decidir).not.toHaveBeenCalled();
  });
});
