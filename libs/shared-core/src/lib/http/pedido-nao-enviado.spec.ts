import { HttpHeaders } from '@angular/common/http';
import { of } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { apiFailure, apiOk } from './api-result';
import { EnvioDoComando } from './envio-do-comando';
import {
  ehCodigoDoUniplus,
  textoDoServidorPodeSerExibido,
  tituloDaFalhaParaExibir,
} from './erro-do-uniplus';
import { deveRotacionarIdempotencyKey } from './idempotency';
import { IDEMPOTENCY_KEY_TOKEN } from './idempotency-token';
import {
  MENSAGEM_SEM_RESPOSTA,
  ehTextoDeFaltaDeResposta,
  tituloDoAvisoDoEnvio,
} from './mensagem-sem-resposta';
import {
  CODIGO_PEDIDO_NAO_ENVIADO,
  MENSAGEM_PEDIDO_NAO_ENVIADO,
  STATUS_PEDIDO_NAO_ENVIADO,
  ehPedidoNaoEnviado,
  pedidoNaoEnviado,
} from './pedido-nao-enviado';
import { CLIENT_PROBLEM_CODES, ehCodigoDeFaltaDeResposta } from './problem-details';
import { ProblemI18nService, ehFalhaDoCliente } from './problem-i18n.service';
import { referenciaDaRecusa } from './referencia-ao-suporte';

const problema = pedidoNaoEnviado();

const FALHA_DE_REDE = apiFailure(
  {
    type: 'about:blank',
    title: MENSAGEM_SEM_RESPOSTA,
    status: 0,
    code: CLIENT_PROBLEM_CODES.NETWORK_ERROR,
    traceId: '',
  },
  0,
  new HttpHeaders(),
);

const SUCESSO = apiOk({}, 200, new HttpHeaders());

describe('pedido não enviado', () => {
  it('tem código da web, status 424 e o texto do pedido que não saiu', () => {
    expect(problema).toEqual({
      type: 'about:blank',
      title: MENSAGEM_PEDIDO_NAO_ENVIADO,
      status: 424,
      code: 'uniplus.client.pedido_nao_enviado',
      traceId: '',
    });
    expect(STATUS_PEDIDO_NAO_ENVIADO).toBe(424);
  });

  it('é reconhecido pelo status e o código que a web cunha', () => {
    expect(ehPedidoNaoEnviado(problema)).toBe(true);
    expect(ehPedidoNaoEnviado({ status: 424, code: 'uniplus.outro' })).toBe(false);
    expect(ehPedidoNaoEnviado({ status: 400, code: CODIGO_PEDIDO_NAO_ENVIADO })).toBe(false);
    expect(ehPedidoNaoEnviado(null)).toBe(false);
    expect(ehPedidoNaoEnviado(undefined)).toBe(false);
  });

  it('não é confundido com falta de resposta do servidor', () => {
    expect(Object.values(CLIENT_PROBLEM_CODES)).not.toContain(CODIGO_PEDIDO_NAO_ENVIADO);
    expect(ehCodigoDeFaltaDeResposta(CODIGO_PEDIDO_NAO_ENVIADO)).toBe(false);
    expect(ehFalhaDoCliente(problema)).toBe(false);
    expect(ehTextoDeFaltaDeResposta(MENSAGEM_PEDIDO_NAO_ENVIADO)).toBe(false);
    expect(MENSAGEM_PEDIDO_NAO_ENVIADO).not.toContain(MENSAGEM_SEM_RESPOSTA);
  });

  it('mostra o texto novo na tela e não o oferece ao suporte', () => {
    expect(new ProblemI18nService().resolve(problema).title).toBe(MENSAGEM_PEDIDO_NAO_ENVIADO);
    expect(tituloDaFalhaParaExibir(problema)).toBe(MENSAGEM_PEDIDO_NAO_ENVIADO);
    expect(textoDoServidorPodeSerExibido(problema)).toBe(false);
    expect(ehCodigoDoUniplus(CODIGO_PEDIDO_NAO_ENVIADO)).toBe(false);
    expect(referenciaDaRecusa(problema)).toBeNull();
  });

  it('não é anunciado como envio sem confirmação', () => {
    expect(tituloDoAvisoDoEnvio(MENSAGEM_PEDIDO_NAO_ENVIADO, 'Recusa')).toBe('Recusa');
    expect(deveRotacionarIdempotencyKey(problema)).toBe(true);
  });

  it('recusa definitiva: troca a chave e não marca o comando como incerto', async () => {
    const envio = new EnvioDoComando();
    const chaves: (string | null)[] = [];
    const recusa = apiFailure(problema, 424, new HttpHeaders());
    const enviar = (resposta: typeof recusa | typeof SUCESSO) =>
      envio.enviar({}, (contexto) => {
        chaves.push(contexto.get(IDEMPOTENCY_KEY_TOKEN));
        return of(resposta);
      });
    await enviar(recusa);

    expect(envio.incerta()).toBe(false);
    expect(envio.recusa()?.problema).toEqual(problema);
    await enviar(SUCESSO);
    expect(envio.recusa()).toBeNull();
    expect(chaves[1]).not.toBe(chaves[0]);
  });

  it('na repetição incerta mantém a mesma chave', async () => {
    const envio = new EnvioDoComando();
    const chaves: (string | null)[] = [];
    const enviar = () =>
      envio.enviar({}, (contexto) => {
        chaves.push(contexto.get(IDEMPOTENCY_KEY_TOKEN));
        return of(FALHA_DE_REDE);
      });
    await enviar();
    await enviar();

    expect(envio.incerta()).toBe(true);
    expect(chaves).toHaveLength(2);
    expect(chaves[1]).toBe(chaves[0]);
  });
});
