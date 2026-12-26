import { HttpHeaders, type HttpContext } from '@angular/common/http';
import { Subject } from 'rxjs';
import { describe, expect, it } from 'vitest';

import { apiFailure, apiOk, type ApiResult } from './api-result';
import { EnvioComDesfecho } from './envio-com-desfecho';
import { IDEMPOTENCY_KEY_TOKEN } from './idempotency';

const SEM_REDE = apiFailure(
  {
    type: 'about:blank',
    title: 'Sem resposta',
    status: 0,
    code: 'uniplus.client.network_error',
    traceId: 't',
  },
  0,
  new HttpHeaders(),
);
const RECUSADO = apiFailure(
  {
    type: 'about:blank',
    title: 'Recusado',
    status: 422,
    code: 'uniplus.teste.recusado',
    traceId: 't',
  },
  422,
  new HttpHeaders(),
);
const ACEITO = apiOk('feito', 201, new HttpHeaders());

function montar() {
  const chamadas: { resposta: Subject<ApiResult<string>>; chave: string | null }[] = [];
  const envio = new EnvioComDesfecho<string, string>({
    identificar: (comando) => comando,
    chamar: (_comando, contexto: HttpContext) => {
      const resposta = new Subject<ApiResult<string>>();
      chamadas.push({ resposta, chave: contexto.get(IDEMPOTENCY_KEY_TOKEN) });
      return resposta;
    },
  });
  const responder = (resultado: ApiResult<string>): void => {
    chamadas.at(-1)?.resposta.next(resultado);
    chamadas.at(-1)?.resposta.complete();
  };
  return { envio, chamadas, responder };
}

describe('EnvioComDesfecho', () => {
  it('guarda a resposta aceita até o descarte, e a recusa a apaga', async () => {
    const { envio, responder } = montar();
    const aceito = envio.enviar('um');
    responder(ACEITO);
    await aceito;
    expect(envio.resposta()).toBe('feito');

    const recusado = envio.enviar('dois');
    responder(RECUSADO);
    await recusado;
    expect(envio.resposta()).toBeNull();

    const outro = envio.enviar('três');
    responder(ACEITO);
    await outro;
    envio.descartar();
    expect(envio.resposta()).toBeNull();
  });

  it('envia um comando por vez', async () => {
    const { envio, chamadas, responder } = montar();
    const primeiro = envio.enviar('um');

    await expect(envio.enviar('dois')).resolves.toBeNull();

    expect(chamadas).toHaveLength(1);
    responder(ACEITO);
    await expect(primeiro).resolves.toBe('aceito');
  });

  it('durante a repetição mantém o aviso e o pedido pendente, sob a mesma chave', async () => {
    const { envio, chamadas, responder } = montar();
    const primeiro = envio.enviar('um');
    responder(SEM_REDE);
    await expect(primeiro).resolves.toBe('sem-confirmacao');
    const aviso = envio.aviso();

    const repetido = envio.enviar('um');

    expect(envio.enviando()).toBe(true);
    expect(envio.semConfirmacao()).toBe('um');
    expect(envio.recusa()?.incerta).toBe(true);
    expect(envio.aviso()).toBe(aviso);
    expect(chamadas[1].chave).toBe(chamadas[0].chave);
    responder(ACEITO);
    await expect(repetido).resolves.toBe('aceito');
    expect(envio.semConfirmacao()).toBeNull();
    expect(envio.recusa()).toBeNull();
    expect(envio.aviso()).toBe('');
  });

  it.each([
    ['a primeira recusa prova que nada foi gravado', [RECUSADO], false],
    ['o envio sem resposta deixa o desfecho em aberto', [SEM_REDE], true],
    ['a recusa da repetição não fecha o desfecho', [SEM_REDE, RECUSADO], true],
    ['a repetição aceita fecha o desfecho', [SEM_REDE, ACEITO], false],
    ['uma segunda recusa não fecha o desfecho', [SEM_REDE, RECUSADO, RECUSADO], true],
    ['o aceite depois das recusas fecha o desfecho', [SEM_REDE, RECUSADO, ACEITO], false],
  ])('%s', async (_regra, respostas, esperado) => {
    const { envio, responder } = montar();

    for (const resposta of respostas) {
      const enviado = envio.enviar('um');
      responder(resposta);
      await enviado;
    }

    expect(envio.semDesfecho()).toBe(esperado);
  });

  it('descarta a resposta que chega depois do descarte', async () => {
    const { envio, responder } = montar();
    const enviado = envio.enviar('um');

    envio.descartar();
    responder(ACEITO);

    await expect(enviado).resolves.toBeNull();
    expect(envio.enviado()).toBeNull();
    expect(envio.enviando()).toBe(false);
  });

  it('no envio que segue uma recusa definitiva, a recusa anterior já saiu', async () => {
    const { envio, responder } = montar();
    const primeiro = envio.enviar('um');
    responder(RECUSADO);
    await expect(primeiro).resolves.toBe('recusado');

    void envio.enviar('um');

    expect(envio.recusa()).toBeNull();
    expect(envio.semConfirmacao()).toBeNull();
  });

  it('o segundo pedido durante a repetição não tira o aviso nem o comando pendente', async () => {
    const { envio, responder } = montar();
    const primeiro = envio.enviar('um');
    responder(SEM_REDE);
    await primeiro;
    const aviso = envio.aviso();
    void envio.enviar('um');

    await expect(envio.enviar('dois')).resolves.toBeNull();

    expect(envio.semConfirmacao()).toBe('um');
    expect(envio.aviso()).toBe(aviso);
  });

  it('com outro comando, o anterior fica em tela até a resposta do novo', async () => {
    const { envio, responder } = montar();
    const primeiro = envio.enviar('um');
    responder(SEM_REDE);
    await primeiro;

    const segundo = envio.enviar('dois');

    expect(envio.semConfirmacao()).toBe('um');
    responder(SEM_REDE);
    await expect(segundo).resolves.toBe('sem-confirmacao');
    expect(envio.semConfirmacao()).toBe('dois');
  });

  it('a resposta descartada que chega depois não mexe no envio novo', async () => {
    const { envio, chamadas } = montar();
    const antigo = envio.enviar('um');
    envio.descartar();
    const novo = envio.enviar('dois');

    chamadas[0].resposta.next(ACEITO);
    chamadas[0].resposta.complete();

    await expect(antigo).resolves.toBeNull();
    expect(envio.enviando()).toBe(true);
    expect(envio.enviado()).toBe('dois');
    chamadas[1].resposta.next(ACEITO);
    chamadas[1].resposta.complete();
    await expect(novo).resolves.toBe('aceito');
  });
});
