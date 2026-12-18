import { VENDOR_MIME_TOKEN } from '@uniplus/shared-core/http';
import { describe, expect, it } from 'vitest';
import { apuracaoDaHomologacaoRequest } from './apuracao-da-homologacao.request';
import type { FiltroDaApuracao } from './apuracao-da-homologacao.contrato';

const local = { processoId: 'p/1', faseId: 'f 1', bancaId: 'b/1' };
const padrao: FiltroDaApuracao = {
  sugestao: 'todas',
  situacaoDoParecer: 'todas',
  numeroDaInscricao: null,
};

describe('apuracaoDaHomologacaoRequest', () => {
  it('pede a primeira página sem filtros padrão', () => {
    const req = apuracaoDaHomologacaoRequest('/base', local, padrao, { limit: 20 });
    expect(req.url).toBe(
      '/base/api/selecao/processos-seletivos/p%2F1/fases/f%201/bancas/b%2F1/apuracao-da-homologacao',
    );
    expect(String(req.params)).toBe('limit=20&include_total=true');
    expect(req.context?.get(VENDOR_MIME_TOKEN)).toEqual({
      resource: 'inscricao-do-processo',
      version: 1,
    });
  });

  it('envia filtros e cursor com direção', () => {
    const req = apuracaoDaHomologacaoRequest(
      '/base',
      local,
      {
        sugestao: 'nao-deferir',
        situacaoDoParecer: 'sem-parecer',
        numeroDaInscricao: '  123  ',
      },
      { cursor: 'abc', direction: 'prev', limit: 20 },
    );
    expect(String(req.params)).toBe(
      'sugestao=nao-deferir&situacaoDoParecer=sem-parecer&numeroDaInscricao=123&cursor=abc&direction=prev&include_total=true',
    );
  });

  it('omite número vazio e aceita as demais opções', () => {
    const req = apuracaoDaHomologacaoRequest(
      '/base',
      local,
      {
        sugestao: 'sem-sugestao',
        situacaoDoParecer: 'com-parecer',
        numeroDaInscricao: '  ',
      },
      {},
    );
    expect(String(req.params)).toBe(
      'sugestao=sem-sugestao&situacaoDoParecer=com-parecer&limit=100&include_total=true',
    );
  });
});
