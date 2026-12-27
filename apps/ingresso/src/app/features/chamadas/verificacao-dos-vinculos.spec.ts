import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HttpHeaders } from '@angular/common/http';
import { apiFailure, apiOk, type ApiResult } from '@uniplus/shared-core/http';
import { VerificacaoDeVinculosApi } from '@uniplus/shared-data/selecao';
import { Subject } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { VerificacaoDosVinculos } from './verificacao-dos-vinculos';

function recusa(status: number, code: string) {
  return apiFailure(
    { type: '', title: 'Falha', status, code, traceId: '' },
    status,
    new HttpHeaders(),
  );
}

describe('VerificacaoDosVinculos', () => {
  const chamada = { processoSeletivoId: 'processo', faseId: 'fase', chamadaId: 'chamada' };
  let pedidos: Subject<ApiResult<{ verificadas: number; pendentes: number }>>[];
  let chamadaAtual: ReturnType<typeof signal<typeof chamada>>;
  let verificar: ReturnType<typeof vi.fn>;
  let reler: ReturnType<typeof vi.fn<() => void>>;
  let controle: VerificacaoDosVinculos;

  beforeEach(() => {
    pedidos = [];
    verificar = vi.fn(() => {
      const pedido = new Subject<ApiResult<{ verificadas: number; pendentes: number }>>();
      pedidos.push(pedido);
      return pedido;
    });
    reler = vi.fn();
    chamadaAtual = signal(chamada);
    TestBed.configureTestingModule({
      providers: [{ provide: VerificacaoDeVinculosApi, useValue: { verificar } }],
    });
    controle = TestBed.runInInjectionContext(() => new VerificacaoDosVinculos(chamadaAtual, reler));
    TestBed.tick();
  });

  it('envia um pedido por clique e ignora clique durante a verificação', () => {
    controle.iniciar();
    expect(controle.mensagem()).toContain('O pedido pode levar cerca de 15 segundos');
    controle.iniciar();
    expect(verificar).toHaveBeenCalledTimes(1);
    pedidos[0].next(apiOk({ verificadas: 500, pendentes: 1 }, 200, new HttpHeaders()));
    expect(verificar).toHaveBeenCalledTimes(1);
    expect(controle.mensagem()).toBe('Pedido concluído: 500 pessoas verificadas, 1 pendente.');
    expect(controle.podeTentar()).toBe(true);
    expect(reler).toHaveBeenCalledOnce();
    controle.iniciar();
    expect(verificar).toHaveBeenCalledTimes(2);
    pedidos[1].next(apiOk({ verificadas: 1, pendentes: 0 }, 200, new HttpHeaders()));
    expect(controle.mensagem()).toBe('Verificação concluída: 1 pessoa verificada, 0 pendentes.');
    expect(controle.podeTentar()).toBe(false);
    expect(reler).toHaveBeenCalledTimes(2);
  });

  it('informa quando não havia pessoas pendentes', () => {
    controle.iniciar();
    pedidos[0].next(apiOk({ verificadas: 0, pendentes: 0 }, 200, new HttpHeaders()));
    expect(controle.mensagem()).toContain('Não há vínculos pendentes');
    expect(reler).toHaveBeenCalledOnce();
  });

  it('informa apenas as contagens do pedido quando uma nova tentativa não recebe resposta', () => {
    controle.iniciar();
    pedidos[0].next(apiOk({ verificadas: 2, pendentes: 3 }, 200, new HttpHeaders()));
    controle.iniciar();
    pedidos[1].next(apiOk({ verificadas: 0, pendentes: 3 }, 200, new HttpHeaders()));
    expect(controle.mensagem()).toBe(
      'O sistema acadêmico não respondeu. 0 pessoas verificadas, 3 pendentes. Tente novamente.',
    );
    expect(controle.podeTentar()).toBe(true);
    expect(reler).toHaveBeenCalledTimes(2);
  });

  it('informa ausência de resposta sem progresso e usa o singular', () => {
    controle.iniciar();
    pedidos[0].next(apiOk({ verificadas: 0, pendentes: 1 }, 200, new HttpHeaders()));
    expect(controle.mensagem()).toBe(
      'O sistema acadêmico não respondeu. 0 pessoas verificadas, 1 pendente. Tente novamente.',
    );
    controle.iniciar();
    pedidos[1].next(apiOk({ verificadas: 1, pendentes: 0 }, 200, new HttpHeaders()));
    expect(controle.mensagem()).toBe('Verificação concluída: 1 pessoa verificada, 0 pendentes.');
  });

  it('recarrega a lista após falha de rede', () => {
    controle.iniciar();
    pedidos[0].error(new Error('Falha'));
    expect(controle.mensagem()).toContain('Não foi possível concluir');
    expect(reler).toHaveBeenCalledOnce();
  });

  it('recarrega a lista após resposta com contagem inválida', () => {
    controle.iniciar();
    pedidos[0].next(apiOk({ verificadas: -1, pendentes: 1 }, 200, new HttpHeaders()));
    expect(controle.mensagem()).toContain('Não foi possível concluir');
    expect(reler).toHaveBeenCalledOnce();
  });

  it('informa que a chamada não foi encontrada', () => {
    controle.iniciar();
    pedidos[0].next(recusa(404, 'chamada.nao_encontrada'));
    expect(controle.mensagem()).toContain('Não foi possível encontrar esta chamada');
  });

  it('informa que o prazo terminou', () => {
    controle.iniciar();
    pedidos[0].next(recusa(422, 'envio_fora_do_prazo'));
    expect(controle.mensagem()).toContain('O prazo de envio desta chamada terminou');
  });

  it('mostra mensagem geral em outra falha do servidor', () => {
    controle.iniciar();
    pedidos[0].next(recusa(500, 'erro'));
    expect(controle.mensagem()).toContain('Não foi possível concluir a verificação');
  });

  it('não mostra mensagem própria na recusa de permissão', () => {
    controle.iniciar();
    pedidos[0].next(recusa(403, 'sem_permissao'));
    expect(controle.mensagem()).toBe('');
  });

  it('limpa o estado e ignora resposta da chamada anterior', () => {
    controle.iniciar();
    chamadaAtual.set({ ...chamada, chamadaId: 'outra' });
    TestBed.tick();
    pedidos[0].next(apiOk({ verificadas: 1, pendentes: 1 }, 200, new HttpHeaders()));
    expect(controle.verificando()).toBe(false);
    expect(controle.mensagem()).toBe('');
    expect(controle.podeTentar()).toBe(false);
    expect(verificar).toHaveBeenCalledTimes(1);
    expect(reler).not.toHaveBeenCalled();
  });

  it('ignora a resposta depois de sair da tela', () => {
    controle.iniciar();
    TestBed.resetTestingModule();
    pedidos[0].next(apiOk({ verificadas: 1, pendentes: 1 }, 200, new HttpHeaders()));
    expect(verificar).toHaveBeenCalledTimes(1);
    expect(reler).not.toHaveBeenCalled();
  });
});
