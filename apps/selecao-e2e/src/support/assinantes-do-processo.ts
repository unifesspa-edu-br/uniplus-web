import { expect } from '@playwright/test';
import {
  aceitarConviteDeAssinante,
  chamarApi,
  garantirAssinante,
  identidadeDoToken,
  OPERADOR_DO_ROTEIRO,
  tokenDaPersona,
} from '@uniplus/shared-e2e';
import type { Configuracao, Fase } from '../fixtures/retificacao-da-api';

/** Lista de assinantes de cada fase que tem alguém, pelo código do tipo da fase. */
export type AssinantesPorFase = Record<string, readonly string[]>;

export interface DocumentoComAssinantes {
  readonly texto: string;
  readonly assinantes: AssinantesPorFase;
}

/**
 * Deixa a pessoa fictícia pronta para assinar pela unidade: cadastrada, ativa e com o aceite em vigor.
 * Devolve o código da conta dela, que é o que a fase guarda.
 */
export async function prepararAssinante(unidadeId: string, persona: string): Promise<string> {
  const { sub, name, cpf, email } = identidadeDoToken(await tokenDaPersona(persona));
  if (name === undefined || cpf === undefined) {
    throw new Error(`O token de ${persona} não traz o nome e o CPF da conta.`);
  }
  const id = await garantirAssinante(unidadeId, { nome: name, cpf, email });
  if (!(await temAceiteEmVigor(unidadeId, id))) await aceitarConviteDeAssinante(persona);
  return sub;
}

interface CadastroDoAssinante {
  readonly aceiteVigente: boolean;
  readonly situacao: { readonly codigo: string };
}

/** Cadastro inativo não assina, mesmo com o aceite em vigor. */
async function temAceiteEmVigor(unidadeId: string, id: string): Promise<boolean> {
  const resposta = await chamarApi<CadastroDoAssinante>(
    OPERADOR_DO_ROTEIRO,
    'GET',
    `/api/configuracao/unidades/${unidadeId}/assinantes/${id}`,
  );
  expect(resposta.status, 'Ler o cadastro do assinante').toBe(200);
  expect(resposta.corpo.situacao.codigo, 'Situação do cadastro do assinante').toBe('ATIVA');
  return resposta.corpo.aceiteVigente;
}

/**
 * As duas pessoas na primeira fase, em ordem decrescente de código, para que uma reordenação
 * apareça, e uma só na segunda.
 */
function escolherOsAssinantes(
  [primeira, segunda]: readonly Fase[],
  codigos: readonly string[],
): AssinantesPorFase {
  const decrescente = [...codigos].sort().reverse();
  return {
    [primeira.tipoFaseCodigo]: decrescente,
    [segunda.tipoFaseCodigo]: decrescente.slice(-1),
  };
}

export function declararAssinantes(
  texto: string,
  codigos: readonly string[],
): DocumentoComAssinantes {
  const documento = JSON.parse(texto) as Configuracao;
  const assinantes = escolherOsAssinantes(documento.cronograma.fases, codigos);
  for (const fase of documento.cronograma.fases) {
    const lista = assinantes[fase.tipoFaseCodigo];
    if (lista !== undefined) fase.assinantes = [...lista];
  }
  return { texto: JSON.stringify(documento, null, 2), assinantes };
}

/**
 * O campo de cada fase que o traz, mesmo nulo ou vazio: a versão publicada omite o campo da fase
 * sem assinantes, e qualquer outra forma precisa aparecer na comparação.
 */
export function assinantesDoDocumento({ cronograma }: Configuracao): Record<string, unknown> {
  return Object.fromEntries(
    cronograma.fases.flatMap((fase) =>
      'assinantes' in fase ? [[fase.tipoFaseCodigo, fase.assinantes]] : [],
    ),
  );
}

/** A consulta do processo devolve lista vazia na fase sem assinantes: ela não entra. */
export function porFase(
  fases: readonly (readonly [string, readonly string[] | null | undefined])[],
): AssinantesPorFase {
  return Object.fromEntries(
    fases.flatMap(([codigo, assinantes]) => (assinantes?.length ? [[codigo, assinantes]] : [])),
  );
}
