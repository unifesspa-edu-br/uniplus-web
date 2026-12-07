import { describe, expect, it, vi } from 'vitest';
import { ProblemI18nService } from './problem-i18n.service';
import { errorResult, mockProblemDetails, okResult } from './api-result.testing';
import {
  baixarPeloAcesso,
  falhaDoArmazenamento,
  exigirEtagDoEnvio,
  ENDERECO_DE_ENVIO_VENCIDO,
} from './envio-pre-assinado';

describe('falhaDoArmazenamento', () => {
  it('distingue endereço vencido de outras falhas', () => {
    expect(
      falhaDoArmazenamento({ ok: false, status: 403, expirada: true }, new ProblemI18nService()),
    ).toEqual({ ok: false, mensagem: ENDERECO_DE_ENVIO_VENCIDO });
    expect(
      falhaDoArmazenamento({ ok: false, status: 0, expirada: false }, new ProblemI18nService()),
    ).toEqual({ ok: false, mensagem: new ProblemI18nService().semResposta().title });
  });
});

describe('baixarPeloAcesso', () => {
  const acesso = () =>
    Promise.resolve(okResult({ url: 'https://armazenamento.exemplo/arquivo?assinatura=x' }));

  it('leva o navegador até a URL assinada', async () => {
    const navegar = vi.fn();

    const desfecho = await baixarPeloAcesso(acesso, navegar);

    expect(desfecho).toEqual({ situacao: 'iniciado' });
    expect(navegar).toHaveBeenCalledWith('https://armazenamento.exemplo/arquivo?assinatura=x');
  });

  it('acesso recusado: devolve o problema e não navega', async () => {
    const navegar = vi.fn();
    const problem = mockProblemDetails({ status: 404 });

    const desfecho = await baixarPeloAcesso(() => Promise.resolve(errorResult(problem)), navegar);

    expect(desfecho).toEqual({ situacao: 'recusado', problem });
    expect(navegar).not.toHaveBeenCalled();
  });
});

describe('exigirEtagDoEnvio', () => {
  it('preserva a falha de envio, inclusive quando expirada', () => {
    const falha = { ok: false as const, status: 403, expirada: true };
    expect(exigirEtagDoEnvio(falha)).toBe(falha);
  });

  it('recusa o envio com ETag nulo', () => {
    expect(exigirEtagDoEnvio({ ok: true, etag: null })).toEqual({
      ok: false,
      status: 0,
      expirada: false,
    });
  });

  it('recusa o envio com ETag vazio', () => {
    expect(exigirEtagDoEnvio({ ok: true, etag: '' })).toEqual({
      ok: false,
      status: 0,
      expirada: false,
    });
  });

  it('mantém o ETag preenchido', () => {
    expect(exigirEtagDoEnvio({ ok: true, etag: 'etag-do-arquivo' })).toEqual({
      ok: true,
      etag: 'etag-do-arquivo',
    });
  });
});
