import type { ProblemDetails } from '@uniplus/shared-core/http';
import { describe, expect, it } from 'vitest';

import { CAMPOS_DA_PARTE, recusasPorCampo } from './recusas-por-campo';

const PREFIXO = 'uniplus.selecao.notas_do_enem.';
const BASE_DAS_PAGINAS = 'https://api.exemplo.test/erros/';

function problema(errors: ProblemDetails['errors']): ProblemDetails {
  const code = `${PREFIXO}retorno_de_envio_superado`;
  return {
    type: `${BASE_DAS_PAGINAS}${code}`,
    title: 'O envio informado foi substituído por um envio mais recente',
    status: 422,
    code,
    traceId: '',
    errors,
  };
}

describe('recusasPorCampo', () => {
  it('leva ao bloco do campo as causas de envioId e de numeroDaParte, na ordem da API', () => {
    const recusas = recusasPorCampo(
      problema([
        { field: 'numeroDaParte', code: `${PREFIXO}parte_do_envio_nao_encontrada`, message: 'b' },
        { field: 'arquivo', code: `${PREFIXO}arquivo_vazio`, message: 'c' },
        { field: 'envioId', code: `${PREFIXO}retorno_de_envio_superado`, message: 'a' },
      ]),
      CAMPOS_DA_PARTE,
    );

    expect(recusas).toEqual([
      {
        codigo: `${PREFIXO}parte_do_envio_nao_encontrada`,
        mensagem: 'b',
        pagina: `${BASE_DAS_PAGINAS}${PREFIXO}parte_do_envio_nao_encontrada`,
      },
      {
        codigo: `${PREFIXO}retorno_de_envio_superado`,
        mensagem: 'a',
        pagina: `${BASE_DAS_PAGINAS}${PREFIXO}retorno_de_envio_superado`,
      },
    ]);
  });

  it('não leva as causas gerais nem as de outros campos', () => {
    const recusas = recusasPorCampo(
      problema([
        { code: `${PREFIXO}retorno_de_envio_superado`, message: 'geral' },
        { field: 'leiauteCodigo', code: `${PREFIXO}leiaute_indisponivel`, message: 'outro' },
      ]),
      CAMPOS_DA_PARTE,
    );

    expect(recusas).toEqual([]);
  });

  it('mostra só a mensagem e o código quando o tipo do problema não aponta página', () => {
    const recusas = recusasPorCampo(
      {
        ...problema([
          { field: 'envioId', code: `${PREFIXO}retorno_de_envio_superado`, message: 'a' },
        ]),
        type: 'about:blank',
      },
      CAMPOS_DA_PARTE,
    );

    expect(recusas).toEqual([
      { codigo: `${PREFIXO}retorno_de_envio_superado`, mensagem: 'a', pagina: null },
    ]);
  });

  it('é vazio quando o problema não traz causas', () => {
    expect(recusasPorCampo(problema(undefined), CAMPOS_DA_PARTE)).toEqual([]);
  });
});
