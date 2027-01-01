import { describe, expect, it } from 'vitest';
import {
  MENSAGEM_PEDIDO_NAO_ENVIADO,
  ProblemI18nService,
  pedidoNaoEnviado,
} from '@uniplus/shared-core/http';
import { textoDaRecusaDoArquivo } from './recusa-do-arquivo';

describe('textoDaRecusaDoArquivo', () => {
  const problemas = new ProblemI18nService();

  it('aceita nova tentativa quando o pedido não foi enviado por falta de resposta do login', () => {
    expect(textoDaRecusaDoArquivo(pedidoNaoEnviado(), problemas)).toEqual({
      mensagem: MENSAGEM_PEDIDO_NAO_ENVIADO,
      podeTentarDeNovo: true,
    });
  });
});
