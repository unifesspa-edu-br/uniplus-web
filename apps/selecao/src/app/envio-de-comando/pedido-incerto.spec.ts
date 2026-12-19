import { HttpHeaders } from '@angular/common/http';
import { apiFailure, apiOk, type ApiResult } from '@uniplus/shared-core/http';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import { Subject, of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { PedidoIncerto } from './pedido-incerto';

const sucesso = apiOk({}, 200, new HttpHeaders());
const recusa = apiFailure(
  { type: '', title: 'Recusa', status: 422, code: 'recusa', traceId: '' },
  422,
  new HttpHeaders(),
);
const falha = apiFailure(
  { type: '', title: 'Falha', status: 503, code: 'falha', traceId: '' },
  503,
  new HttpHeaders(),
);

function preparar() {
  const pedido = new PedidoIncerto<string>((retido) => retido);
  const chaves: (string | null)[] = [];
  const enviar = (resposta: ApiResult<unknown>) =>
    pedido.enviar('inscrição', 'inscrição', (contexto) => {
      chaves.push(contexto.get(IDEMPOTENCY_KEY_TOKEN));
      return of(resposta);
    });
  return { pedido, chaves, enviar };
}

describe('PedidoIncerto', () => {
  it('não substitui o pedido durante envio concorrente', async () => {
    const pedido = new PedidoIncerto<string>((valor) => valor);
    const resposta = new Subject<ApiResult<unknown>>();
    const primeiro = pedido.enviar('primeiro', null, () => resposta);
    const chamar = vi.fn(() => of(falha));
    expect(await pedido.enviar('segundo', null, chamar)).toBe(false);
    expect(chamar).not.toHaveBeenCalled();
    expect(pedido.pendente()).toBe('primeiro');
    resposta.next(falha);
    await primeiro;
    expect(pedido.retido()).toBe('primeiro');
  });

  it('não limpa pedido novo quando resposta anterior chega durante outro envio', async () => {
    const pedido = new PedidoIncerto<string>((valor) => valor);
    const antiga = new Subject<ApiResult<unknown>>();
    const nova = new Subject<ApiResult<unknown>>();
    const primeiro = pedido.enviar('antigo', null, () => antiga);
    pedido.descartar();
    const segundo = pedido.enviar('novo', null, () => nova);
    antiga.next(sucesso);
    await primeiro;
    expect(pedido.pendente()).toBe('novo');
    nova.next(falha);
    await segundo;
    expect(pedido.retido()).toBe('novo');
  });

  it('não mostra o pedido antes da resposta', async () => {
    const { pedido } = preparar();
    const resposta = new Subject<ApiResult<unknown>>();
    const envio = pedido.enviar('inscrição', 'inscrição', () => resposta);
    expect(pedido.retido()).toBeNull();
    expect(pedido.pendente()).toBe('inscrição');
    expect(pedido.aviso()).toBe('');
    resposta.next(sucesso);
    await envio;
    expect(pedido.pendente()).toBeNull();
  });

  it('mostra o pedido e sua identificação após resposta incerta', async () => {
    const { pedido, enviar } = preparar();
    await enviar(falha);
    expect(pedido.retido()).toBe('inscrição');
    expect(pedido.pendente()).toBe('inscrição');
    expect(pedido.aviso()).toContain('(inscrição)');
  });

  it.each([sucesso, recusa])('libera o pedido após resposta conclusiva', async (resposta) => {
    const { pedido, enviar } = preparar();
    await enviar(falha);
    await enviar(resposta);
    expect(pedido.retido()).toBeNull();
    expect(pedido.pendente()).toBeNull();
    expect(pedido.aviso()).toBe('');
  });

  it('restaura o pedido incerto e mantém a chave', async () => {
    const { pedido, chaves, enviar } = preparar();
    const restaurar = vi.fn();
    const limpar = vi.fn();
    await enviar(falha);
    pedido.reabrir(restaurar, limpar);
    await enviar(falha);
    expect(restaurar).toHaveBeenCalledWith('inscrição');
    expect(limpar).not.toHaveBeenCalled();
    expect(chaves[0]).toBeTruthy();
    expect(chaves[1]).toBe(chaves[0]);
  });

  it('limpa a tela e troca a chave quando não há pedido retido', async () => {
    const { pedido, chaves, enviar } = preparar();
    const restaurar = vi.fn();
    const limpar = vi.fn();
    await enviar(recusa);
    pedido.reabrir(restaurar, limpar);
    await enviar(falha);
    expect(limpar).toHaveBeenCalledOnce();
    expect(restaurar).not.toHaveBeenCalled();
    expect(chaves[0]).toBeTruthy();
    expect(chaves[1]).not.toBe(chaves[0]);
  });

  it('limpa o pedido guardado ao reabrir após resposta conclusiva', async () => {
    const { pedido, enviar } = preparar();
    await enviar(recusa);
    pedido.reabrir(vi.fn(), vi.fn());
    await pedido.envio.enviar('inscrição', () => of(falha));
    expect(pedido.pendente()).toBeNull();
  });

  it('reabre durante o envio e mantém a chave na repetição', async () => {
    const { pedido, chaves, enviar } = preparar();
    const resposta = new Subject<ApiResult<unknown>>();
    const envio = pedido.enviar('inscrição', 'inscrição', (contexto) => {
      chaves.push(contexto.get(IDEMPOTENCY_KEY_TOKEN));
      return resposta;
    });
    const restaurar = vi.fn();
    const limpar = vi.fn();
    pedido.reabrir(restaurar, limpar);
    expect(restaurar).toHaveBeenCalledWith('inscrição');
    expect(limpar).not.toHaveBeenCalled();
    resposta.next(falha);
    await envio;
    await enviar(falha);
    expect(chaves[0]).toBeTruthy();
    expect(chaves[1]).toBe(chaves[0]);
  });

  it('aceita sem dono somente após retomada e resposta aceita', async () => {
    const { pedido } = preparar();
    const resposta = new Subject<ApiResult<unknown>>();
    const envio = pedido.enviar('inscrição', 'inscrição', () => resposta);
    expect(pedido.aceitaSemDono()).toBe(false);
    pedido.reabrir(vi.fn(), vi.fn());
    expect(pedido.aceitaSemDono()).toBe(false);
    resposta.next(sucesso);
    await envio;
    expect(pedido.aceitaSemDono()).toBe(true);
    pedido.descartar();
    expect(pedido.aceitaSemDono()).toBe(false);
  });

  it('não aceita sem dono quando a resposta é incerta', async () => {
    const { pedido } = preparar();
    const resposta = new Subject<ApiResult<unknown>>();
    const envio = pedido.enviar('inscrição', 'inscrição', () => resposta);
    pedido.reabrir(vi.fn(), vi.fn());
    resposta.next(falha);
    await envio;
    expect(pedido.aceitaSemDono()).toBe(false);
  });

  it('descarta o pedido retido e troca a chave', async () => {
    const { pedido, chaves, enviar } = preparar();
    await enviar(falha);
    pedido.descartar();
    expect(pedido.retido()).toBeNull();
    expect(pedido.aviso()).toBe('');
    await pedido.envio.enviar('inscrição', (contexto) => {
      chaves.push(contexto.get(IDEMPOTENCY_KEY_TOKEN));
      return of(falha);
    });
    expect(chaves[0]).toBeTruthy();
    expect(chaves[1]).not.toBe(chaves[0]);
    expect(pedido.retido()).toBeNull();
  });
});
