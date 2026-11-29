import { describe, expect, it } from 'vitest';
import type { ProblemDetails } from '@uniplus/shared-core/http';
import {
  nomeDoCampoDoEndereco,
  recusasDoEndereco,
  textoDasRecusasDoEndereco,
} from './recusas-do-endereco';

const DO_CEP = { field: 'endereco.cep', code: 'cep_invalido', message: 'CEP inválido.' };
const DO_NUMERO = { field: 'endereco.numero', code: 'longo', message: 'Número longo.' };

/** A recusa com a causa do CEP repetida e uma causa sem campo. */
const COM_CAUSA_REPETIDA = {
  type: 'x',
  title: 'Recusado',
  status: 422,
  code: 'uniplus.validacao',
  traceId: 't',
  errors: [DO_CEP, DO_NUMERO, DO_CEP, { code: 'geral', message: 'Outra causa.' }],
} satisfies ProblemDetails;

describe('recusas do endereço', () => {
  it('nomeia cada campo pelo último trecho do caminho endereco.<campo>', () => {
    expect(nomeDoCampoDoEndereco('endereco.cep')).toBe('CEP');
    expect(nomeDoCampoDoEndereco('Endereco.Logradouro')).toBe('Logradouro');
    expect(nomeDoCampoDoEndereco('endereco.cidade.codigoIbge')).toBe('Cidade');
    expect(nomeDoCampoDoEndereco('endereco.desconhecido')).toBeNull();
  });

  it('sem recusa não há texto, e uma recusa só também leva o nome do campo', () => {
    expect(textoDasRecusasDoEndereco([])).toBeNull();
    expect(
      textoDasRecusasDoEndereco([{ field: 'endereco.numero', message: 'Número muito longo.' }]),
    ).toBe('Número: Número muito longo.');
  });

  it('uma recusa a caminho que não nomeia campo segue como a API a escreveu', () => {
    expect(
      textoDasRecusasDoEndereco([{ field: 'endereco.outro', message: 'Valor recusado.' }]),
    ).toBe('Valor recusado.');
  });

  it('soma todas as recusas, cada uma com o nome do seu campo', () => {
    expect(
      textoDasRecusasDoEndereco([
        { field: 'endereco.cep', message: 'CEP inválido.' },
        { field: 'endereco.numero', message: 'Número muito longo.' },
        { field: 'endereco.outro', message: 'Valor recusado.' },
      ]),
    ).toBe('CEP: CEP inválido. Número: Número muito longo. Valor recusado.');
  });

  it('a mesma causa do endereço repetida pela API aparece uma vez só', () => {
    expect(recusasDoEndereco(COM_CAUSA_REPETIDA)).toEqual([DO_CEP, DO_NUMERO]);
  });

  it('o texto das recusas repetidas pela API traz cada causa do endereço uma vez', () => {
    expect(textoDasRecusasDoEndereco(recusasDoEndereco(COM_CAUSA_REPETIDA))).toBe(
      'CEP: CEP inválido. Número: Número longo.',
    );
  });
});
