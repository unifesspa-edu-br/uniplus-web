import registro from '@uniplus/shared-data/openapi/codigos-de-erro.json';
import type { ProblemDetails } from '@uniplus/shared-core/http';
import { describe, expect, it } from 'vitest';

import { explicarRecusa, pedeRelerEnvios } from './recusas-do-enem';

const PREFIXO = 'uniplus.selecao.notas_do_enem.';

const ORIENTACAO_POR_CODIGO = {
  parte_do_envio_nao_informada: 'Escolha o envio e a parte.',
  retorno_de_envio_superado: 'Há envio mais recente; confira as partes do envio atual.',
  retorno_nao_corresponde_a_parte:
    'Confira se o arquivo é o retorno da parte escolhida; não o edite.',
  envio_ao_inep_nao_encontrado: 'Releia o histórico de envios.',
  parte_do_envio_nao_encontrada: 'Releia o histórico de envios.',
} as const;

const CODIGOS = Object.keys(ORIENTACAO_POR_CODIGO) as (keyof typeof ORIENTACAO_POR_CODIGO)[];

function doRegistro(sufixo: string) {
  const entrada = registro.codigos.find(({ codigo }) => codigo === `${PREFIXO}${sufixo}`);
  if (entrada === undefined) throw new Error(`Código ausente do registro: ${sufixo}`);
  return entrada;
}

function problemaDoRegistro(sufixo: string): ProblemDetails {
  const { codigo, status, titulo } = doRegistro(sufixo);
  return { type: 'about:blank', title: titulo, status, code: codigo, traceId: '' };
}

describe('recusas do envio em partes', () => {
  it.each(CODIGOS)('o código %s existe no registro de códigos de erro da API', (sufixo) => {
    expect(doRegistro(sufixo).codigo).toBe(`${PREFIXO}${sufixo}`);
  });

  it.each(CODIGOS)('orienta a recusa %s ao importar o retorno', (sufixo) => {
    const recusa = explicarRecusa(problemaDoRegistro(sufixo), 'importacao');

    expect(recusa.orientacao).toBe(ORIENTACAO_POR_CODIGO[sufixo]);
    expect(recusa.explicacao).toBe(doRegistro(sufixo).titulo);
    expect(recusa.nivel).toBe('danger');
  });
});

describe('pedeRelerEnvios', () => {
  it.each([
    'retorno_de_envio_superado',
    'retorno_nao_corresponde_a_parte',
    'envio_ao_inep_nao_encontrado',
    'parte_do_envio_nao_encontrada',
  ])('é verdadeiro quando a recusa é %s', (sufixo) => {
    expect(pedeRelerEnvios(problemaDoRegistro(sufixo))).toBe(true);
  });

  it('é falso quando a pessoa só deixou de escolher a parte', () => {
    expect(pedeRelerEnvios(problemaDoRegistro('parte_do_envio_nao_informada'))).toBe(false);
  });

  it('é falso para recusas que nada têm com o envio escolhido', () => {
    expect(pedeRelerEnvios(problemaDoRegistro('arquivo_fora_do_leiaute'))).toBe(false);
  });
});
