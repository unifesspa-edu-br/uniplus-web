import { TestBed } from '@angular/core/testing';
import { throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CODIGO_ESPERA_ESGOTADA } from '@uniplus/shared-core/idempotency';
import { RecursosDaInscricaoApi } from '@uniplus/shared-data/selecao';
import { esperarUmTurno } from '@uniplus/shared-testing';

import {
  ACEITE,
  CLASSIFICACAO,
  CenarioDoRecurso,
  JUSTIFICATIVA,
  NOTA,
  naListaComRecurso,
  preenchimento,
  recibo,
  recusar,
} from './recurso.testing';

const TEXTO = 'Peço a revisão da nota de redação usada no cálculo.';

describe('EnvioDoRecurso: envio e recibo', () => {
  let cenario: CenarioDoRecurso;

  beforeEach(() => {
    cenario = CenarioDoRecurso.preparar();
  });

  afterEach(() => cenario.api.verify());

  /** Envia, devolve a chave de repetição do pedido e o deixa sem resposta da API. */
  async function enviarSemResposta(texto = TEXTO): Promise<string | null> {
    void cenario.envio.enviar(preenchimento(texto));
    const pedido = cenario.pedidoDeEnvio();
    pedido.error(new ProgressEvent('error'));
    await esperarUmTurno();
    return pedido.request.headers.get('Idempotency-Key');
  }

  it('apresenta por POST o conteúdo completo, sem If-Match, e guarda o recibo', async () => {
    cenario.abrirParaApresentar();

    void cenario.envio.enviar(preenchimento(TEXTO));
    const pedido = cenario.pedidoDeEnvio();
    pedido.flush(recibo(1));
    await esperarUmTurno();

    expect(pedido.request.method).toBe('POST');
    expect(pedido.request.headers.has('If-Match')).toBe(false);
    expect(pedido.request.body).toEqual({
      decisoes: [CLASSIFICACAO.decisao],
      respostas: { [JUSTIFICATIVA]: TEXTO },
      grupos: {},
      aceites: [ACEITE],
    });
    expect(cenario.envio.recebido()).toEqual({ recibo: recibo(1), efeito: 'apresentado' });
    expect(cenario.envio.anuncio.aviso().texto).toBe(
      'Recurso apresentado. Vale a versão 1, recebida em 27/01/2027, 11:05, horário de Belém.',
    );
  });

  it('altera por PUT com o ETag lido, as decisões já contestadas e a que a pessoa acrescentou', async () => {
    const situacao = naListaComRecurso(1, { decisoesContestaveis: [CLASSIFICACAO, NOTA] });
    cenario.abrirParaAlterar(1, situacao);

    void cenario.envio.enviar(preenchimento(TEXTO, { decisoesMarcadas: [NOTA.decisao] }));
    const pedido = cenario.pedidoDeEnvio();
    pedido.flush(recibo(2));
    await esperarUmTurno();

    expect(pedido.request.method).toBe('PUT');
    expect(pedido.request.headers.get('If-Match')).toBe('"1"');
    expect(pedido.request.body.decisoes).toEqual([CLASSIFICACAO.decisao, NOTA.decisao]);
    expect(cenario.envio.recebido()?.efeito).toBe('alterado');
  });

  it('a alteração que devolve a mesma versão não é anunciada como alteração enviada', async () => {
    cenario.abrirParaAlterar(2);

    void cenario.envio.enviar(preenchimento(TEXTO));
    await cenario.aceitarEnvio(2);

    expect(cenario.envio.recebido()?.efeito).toBe('semMudanca');
    expect(cenario.envio.anuncio.aviso().texto).toBe(
      'O conteúdo enviado é igual ao da versão 2, que continua valendo. Nenhuma versão nova foi criada.',
    );
  });

  it('enquanto envia, diz o motivo da espera e não envia outra vez', async () => {
    cenario.abrirParaApresentar();

    void cenario.envio.enviar(preenchimento(TEXTO));
    void cenario.envio.enviar(preenchimento(TEXTO));

    expect(cenario.envio.operacao()).toBe('enviando');
    expect(cenario.envio.motivoDaIndisponibilidade()).toBe('O recurso está sendo enviado.');
    await cenario.aceitarEnvio(1);
    expect(cenario.envio.operacao()).toBeNull();
  });

  it('depois do recibo, não aceita outro envio nesta página', async () => {
    cenario.abrirParaApresentar();
    void cenario.envio.enviar(preenchimento(TEXTO));
    await cenario.aceitarEnvio(1);

    void cenario.envio.enviar(preenchimento('Outro texto.'));

    expect(cenario.envio.aceitaEnvio()).toBe(false);
    cenario.api.expectNone(({ method }) => method !== 'GET');
  });

  it('sem resposta, repetir o mesmo envio usa a mesma chave', async () => {
    cenario.abrirParaApresentar();

    const primeira = await enviarSemResposta();
    expect(cenario.envio.recusaGeral()?.titulo).toBe('Não conseguimos confirmar o envio');
    const segunda = await enviarSemResposta();

    expect(primeira).not.toBeNull();
    expect(segunda).toBe(primeira);
  });

  it('o pedido interrompido antes de chegar à API não deixa a tela presa no envio', async () => {
    cenario.abrirParaApresentar();
    const api = TestBed.inject(RecursosDaInscricaoApi);
    vi.spyOn(api, 'apresentar').mockReturnValueOnce(throwError(() => new Error('interrompido')));

    await cenario.envio.enviar(preenchimento(TEXTO));

    expect(cenario.envio.operacao()).toBeNull();
    expect(cenario.envio.recusaGeral()?.titulo).toBe('Não conseguimos confirmar o envio');
  });

  it('sem resposta, outro texto vai com outra chave', async () => {
    cenario.abrirParaApresentar();

    const primeira = await enviarSemResposta();
    const segunda = await enviarSemResposta('Outro texto.');

    expect(segunda).not.toBe(primeira);
  });

  it('o envio anterior ainda em processamento pede para esperar', async () => {
    cenario.abrirParaApresentar();

    void cenario.envio.enviar(preenchimento(TEXTO));
    await cenario.recusarEnvio(409, 'uniplus.idempotency.processing_conflict');

    expect(cenario.envio.recusaGeral()?.texto).toContain('ainda está sendo processado');
    expect(cenario.envio.motivoDaIndisponibilidade()).toBeNull();
  });

  it('a espera esgotada diz que nada foi gravado e troca a chave', async () => {
    cenario.abrirParaApresentar();
    void cenario.envio.enviar(preenchimento(TEXTO));
    const recusado = cenario.pedidoDeEnvio();
    const chave = recusado.request.headers.get('Idempotency-Key');
    recusar(recusado, { status: 503, code: CODIGO_ESPERA_ESGOTADA });
    await esperarUmTurno();

    expect(cenario.envio.recusaGeral()?.titulo).toBe('O recurso não foi enviado');
    expect(await enviarSemResposta()).not.toBe(chave);
  });
});
