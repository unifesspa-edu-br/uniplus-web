import { ligarRelogioControlado, passarOTempo } from '@uniplus/shared-testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CORPO_DO_PEDIDO_EM_PROCESSAMENTO,
  TITULO_DA_FALHA_DO_SERVIDOR,
  falhaDoServidorComCausa,
} from '../../shared/formulario/recusas.testing';
import { criado, problema } from './calendario-dias-uteis.testing';
import {
  montarNovo,
  preencherCobertura,
  type PaginaNova,
} from './calendario-dias-uteis-novo.testing';

describe('CalendarioDiasUteisNovoPage — envio sem desfecho', () => {
  let p: PaginaNova;

  beforeEach(async () => {
    ligarRelogioControlado();
    p = await montarNovo();
    await preencherCobertura(p, '2026-01-01', '2026-12-31');
    p.escrever(p.versao(), '2026.1');
    await p.preencherDia(await p.adicionarDia(), 'NACIONAL', '2026-09-07');
  });
  afterEach(() => {
    vi.useRealTimers();
    p.http.verify();
  });

  it('pedido em processamento trava os dados e o reenvio leva a mesma chave e o mesmo corpo', async () => {
    const primeira = await p.enviar();
    primeira.flush(...problema(409, CORPO_DO_PEDIDO_EM_PROCESSAMENTO));
    await p.propagar();

    expect(p.versao().matches(':disabled')).toBe(true);
    const segunda = await p.enviar();
    expect(segunda.request.headers.get('Idempotency-Key')).toBe(
      primeira.request.headers.get('Idempotency-Key'),
    );
    expect(segunda.request.body).toEqual(primeira.request.body);
    segunda.flush(...criado());
    await passarOTempo(0);
  });

  it('falha 503 com causa de campo não marca o campo e mostra o texto geral', async () => {
    (await p.enviar()).flush(...problema(503, falhaDoServidorComCausa('versaoDoCalendario')));
    await p.propagar();

    expect(p.versao().getAttribute('aria-invalid')).not.toBe('true');
    expect(p.elemento('ui-alert').textContent).toContain(TITULO_DA_FALHA_DO_SERVIDOR);
  });
});
