import { readFile } from 'node:fs/promises';
import * as path from 'node:path';
import {
  chamarApi,
  descricaoDoErroDaApi,
  garantirConcessao,
  garantirPerfil,
  referenciaDoConviteDaPersona,
  type RespostaDaApi,
} from '@uniplus/shared-e2e';

/**
 * O cadastro de quem pode assinar, feito pela API real por quem tem a permissão na unidade, com
 * os dados de uma pessoa de teste do catálogo.
 */

const OPERADORA = 'kevin.carvalho';
const ARQUIVO_DE_PESSOAS =
  process.env['E2E_FAKE_PEOPLE'] ??
  process.env['FAKE_PEOPLE'] ??
  path.resolve(__dirname, '../../../../../uniplus-developers/src/data/fake-people.json');

export interface PessoaDeTeste {
  readonly username: string;
  readonly nome: string;
  readonly cpf: string;
  readonly email: string;
  readonly celular: string;
}

export interface CadastroComConvite {
  readonly pessoa: PessoaDeTeste;
  readonly referencia: string;
  readonly unidade: string;
  /** Passa o cadastro para outra unidade, o que muda o convite que está aberto. */
  readonly transferirPara: (sigla: string) => Promise<void>;
}

async function pessoaDeTeste(username: string): Promise<PessoaDeTeste> {
  const pessoas = JSON.parse(await readFile(ARQUIVO_DE_PESSOAS, 'utf-8')) as PessoaDeTeste[];
  const pessoa = pessoas.find((item) => item.username === username);
  if (pessoa === undefined) throw new Error(`Pessoa de teste ausente do catálogo: ${username}.`);
  return pessoa;
}

async function unidadePelaSigla(sigla: string): Promise<{ id: string; nome: string }> {
  const resposta = await chamarApi<{ id: string; sigla: string; nome: string }[]>(
    OPERADORA,
    'GET',
    '/api/organizacao/unidades?limit=100',
  );
  exigir('listar as unidades', 200, resposta);
  const unidade = resposta.corpo.find((item) => item.sigla === sigla);
  if (unidade === undefined) throw new Error(`Unidade ${sigla} não encontrada.`);
  return unidade;
}

/** A unidade, depois de a operadora ter a permissão de manter os assinantes dela. */
async function unidadeLiberada(sigla: string): Promise<{ id: string; nome: string }> {
  const unidade = await unidadePelaSigla(sigla);
  const perfilId = await garantirPerfil(
    'E2E Manutenção de assinantes',
    'Perfil dos testes ponta a ponta do convite de assinante.',
    ['configuracao:assinantes:manter'],
  );
  await garantirConcessao(OPERADORA, perfilId, unidade.id);
  return unidade;
}

function exigir(passo: string, esperado: number, resposta: RespostaDaApi): void {
  if (resposta.status !== esperado) {
    throw new Error(`Falha ao ${passo}: ${descricaoDoErroDaApi(resposta.status, resposta.corpo)}`);
  }
}

export async function cadastrarAssinante(
  username: string,
  sigla: string,
): Promise<CadastroComConvite> {
  const pessoa = await pessoaDeTeste(username);
  const { id: unidadeId, nome: unidade } = await unidadeLiberada(sigla);
  const depoisDe = new Date();
  const { item, eTag } = await cadastrar(unidadeId, pessoa);
  return {
    pessoa,
    unidade,
    referencia: await referenciaDoConviteDaPersona(username, { email: pessoa.email, depoisDe }),
    transferirPara: (destino) => transferir(item, eTag, destino),
  };
}

/** Devolve o endereço do cadastro criado e a revisão dele. */
async function cadastrar(
  unidadeId: string,
  { nome, cpf, email, celular: telefone }: PessoaDeTeste,
): Promise<{ item: string; eTag: string | null }> {
  const colecao = `/api/configuracao/unidades/${unidadeId}/assinantes`;
  const corpo = { nome, cpf, email, telefone };
  const criado = await chamarApi<{ id: string }>(OPERADORA, 'POST', colecao, { corpo });
  exigir('cadastrar o assinante', 201, criado);
  return { item: `${colecao}/${criado.corpo.id}`, eTag: criado.cabecalhos.get('etag') };
}

async function transferir(item: string, eTag: string | null, sigla: string): Promise<void> {
  const resposta = await chamarApi(OPERADORA, 'POST', `${item}/transferencia`, {
    corpo: { unidadeDeDestinoId: (await unidadePelaSigla(sigla)).id },
    cabecalhos: { 'if-match': eTag ?? '' },
  });
  exigir('transferir o assinante', 200, resposta);
}
