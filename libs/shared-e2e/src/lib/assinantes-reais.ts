import { chamarApi, type RespostaDaApi } from './backend-real';
import { garantirConcessao } from './concessoes-reais';
import { OPERADOR_DO_ROTEIRO } from './simulacao-real';
import { garantirPerfil } from './versoes-de-perfil-reais';

/** Pessoa fictícia a cadastrar como assinante; o telefone tem 10 ou 11 dígitos. */
export interface AssinanteDeTeste {
  readonly nome: string;
  readonly cpf: string;
  readonly email: string;
  readonly telefone?: string;
}

interface AssinanteListado {
  readonly id: string;
  readonly nome: string;
  readonly cpfMascarado: string;
}

const PERMISSAO_DE_ASSINANTES = 'configuracao:assinantes:manter';
const TELEFONE_DE_TESTE = '94991234567';

/** Concede à persona manter o cadastro de assinantes da unidade. Pode rodar de novo. */
export async function garantirGestaoDeAssinantes(
  unidadeId: string,
  persona: string = OPERADOR_DO_ROTEIRO,
): Promise<void> {
  const perfil = await garantirPerfil(
    'Cadastro de assinantes (E2E)',
    'Permite manter o cadastro de quem assina documentos pela unidade.',
    [PERMISSAO_DE_ASSINANTES],
  );
  await garantirConcessao(persona, perfil, unidadeId);
}

/**
 * Cadastra a pessoa como assinante da unidade, com o aceite pendente, e devolve o identificador do
 * cadastro. Com o CPF já cadastrado na unidade, devolve o do cadastro existente.
 */
export async function garantirAssinante(
  unidadeId: string,
  pessoa: AssinanteDeTeste,
  persona: string = OPERADOR_DO_ROTEIRO,
): Promise<string> {
  await garantirGestaoDeAssinantes(unidadeId, persona);
  const rota = `/api/configuracao/unidades/${unidadeId}/assinantes`;
  const corpo = { telefone: TELEFONE_DE_TESTE, ...pessoa };
  const criado = await chamarApi<AssinanteListado>(persona, 'POST', rota, { corpo });
  if (criado.status === 201) return criado.corpo.id;
  return assinanteJaCadastrado(await chamarApi(persona, 'GET', rota), pessoa, criado.status);
}

/** A lista traz o CPF mascarado: a mesma pessoa tem o mesmo nome e os mesmos dígitos visíveis. */
function ehAMesmaPessoa(assinante: AssinanteListado, { nome, cpf }: AssinanteDeTeste): boolean {
  const cpfMascarado = `***.${cpf.slice(3, 6)}.${cpf.slice(6, 9)}-**`;
  return assinante.nome === nome && assinante.cpfMascarado === cpfMascarado;
}

function assinanteJaCadastrado(
  lista: RespostaDaApi<unknown>,
  pessoa: AssinanteDeTeste,
  statusDoCadastro: number,
): string {
  const cadastrados = Array.isArray(lista.corpo) ? (lista.corpo as AssinanteListado[]) : [];
  const existente = cadastrados.find((assinante) => ehAMesmaPessoa(assinante, pessoa));
  if (statusDoCadastro === 409 && existente !== undefined) return existente.id;
  throw new Error(
    `Não foi possível cadastrar o assinante de teste: o cadastro respondeu ${statusDoCadastro} ` +
      'e a unidade não tem essa pessoa (o CPF pode estar cadastrado em outra unidade).',
  );
}
