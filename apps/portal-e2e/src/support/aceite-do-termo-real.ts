import { expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import * as path from 'node:path';
import {
  chamarApi,
  garantirConcessao,
  GESTOR_DE_ACESSOS,
  SEGUNDO_GESTOR_DE_ACESSOS,
  tokenDaPersona,
} from '@uniplus/shared-e2e';
import type { AceitePendente, AceiteRegistrado } from '@uniplus/shared-auth/bootstrap';

const TERMO = '/api/autorizacao/termos-de-responsabilidade';
const PENDENCIAS = '/api/autorizacao/aceites-pendentes';
const REPRESENTANTE = '019a0000-0000-7000-8000-000000000002';
const MIDIA = 'application/vnd.uniplus.aceite-pendente.v1+json';
const ATO = 'Portaria fictícia de teste do termo';
const ARQUIVO_DE_PESSOAS =
  process.env['E2E_FAKE_PEOPLE'] ??
  path.resolve(__dirname, '../../../../../uniplus-developers/src/data/fake-people.json');
const OPERADORES = [GESTOR_DE_ACESSOS, SEGUNDO_GESTOR_DE_ACESSOS, 'betina.neves', 'caroline.jesus'];
const TEXTO =
  '## Finalidade\n\nOs dados pessoais devem ser usados somente para as atividades institucionais autorizadas. ' +
  'A pessoa responsável deve manter os registros **protegidos**, preservar o sigilo e comunicar qualquer incidente ' +
  'à unidade competente, observando as orientações de segurança e a finalidade de cada acesso.';

export async function pendencias(pessoa: string): Promise<readonly AceitePendente[]> {
  const resposta = await chamarApi<readonly AceitePendente[]>(pessoa, 'GET', PENDENCIAS, {
    cabecalhos: { accept: MIDIA },
  });
  expect(resposta.status).toBe(200);
  return resposta.corpo;
}

export async function aceitarPendencias(pessoa: string): Promise<void> {
  for (const pendencia of await pendencias(pessoa)) {
    const resposta = await chamarApi(
      pessoa,
      'POST',
      `${TERMO}/versoes/${pendencia.versao.id}/aceites`,
    );
    expect(resposta.status).toBe(201);
  }
}

async function idDaVersaoAtual(): Promise<string | null> {
  const atual = await chamarApi<AceitePendente['versao']>(
    GESTOR_DE_ACESSOS,
    'GET',
    `${TERMO}/vigente`,
  );
  expect([200, 404]).toContain(atual.status);
  return atual.status === 200 ? atual.corpo.id : null;
}

function corpoDaNovaVersao(versaoVigenteEsperadaId: string | null) {
  return {
    texto: `${TEXTO} ${crypto.randomUUID()}`,
    ato: ATO,
    exigeNovoAceiteDeQuemJaTemAcesso: true,
    versaoVigenteEsperadaId,
  };
}

async function publicar(): Promise<AceitePendente['versao']> {
  const corpo = corpoDaNovaVersao(await idDaVersaoAtual());
  const resposta = await chamarApi<AceitePendente['versao']>(
    GESTOR_DE_ACESSOS,
    'POST',
    `${TERMO}/versoes`,
    { corpo },
  );
  expect(resposta.status).toBe(201);
  return resposta.corpo;
}

async function liberarOperadores(pessoa: string): Promise<void> {
  for (const operador of OPERADORES) {
    if (operador !== pessoa) await aceitarPendencias(operador);
  }
}

async function pessoasDoCatalogo(): Promise<string[]> {
  const pessoas = JSON.parse(await readFile(ARQUIVO_DE_PESSOAS, 'utf-8')) as { username: string }[];
  return [...new Set([...pessoas.map((pessoa) => pessoa.username), ...OPERADORES])];
}

async function temToken(pessoa: string): Promise<boolean> {
  try {
    await tokenDaPersona(pessoa);
    return true;
  } catch (erro) {
    // O catálogo inclui pessoas que não estão no realm ou não possuem credenciais válidas.
    if (
      erro instanceof Error &&
      erro.message.includes('HTTP 400') &&
      erro.message.includes('error="invalid_grant"')
    )
      return false;
    throw erro;
  }
}

async function limparAceitesDaPessoa(pessoa: string): Promise<void> {
  if (!(await temToken(pessoa))) return;
  const resposta = await chamarApi<readonly AceitePendente[]>(pessoa, 'GET', PENDENCIAS, {
    cabecalhos: { accept: MIDIA },
  });
  // Algumas pessoas do catálogo não possuem perfil na API.
  if (resposta.status === 403 || resposta.status === 404) return;
  expect(resposta.status).toBe(200);
  if (resposta.corpo.length === 0) return;
  await aceitarPendencias(pessoa);
  expect(await pendencias(pessoa)).toEqual([]);
}

export async function limparAceites(): Promise<void> {
  for (const pessoa of await pessoasDoCatalogo()) await limparAceitesDaPessoa(pessoa);
}

async function garantirPrimeiraVersao(): Promise<void> {
  const atual = await chamarApi(GESTOR_DE_ACESSOS, 'GET', `${TERMO}/vigente`);
  if (atual.status === 404) {
    await publicar();
    await aceitarPendencias(GESTOR_DE_ACESSOS);
    await aceitarPendencias(SEGUNDO_GESTOR_DE_ACESSOS);
  } else expect(atual.status).toBe(200);
}

export async function preparar(pessoa: string): Promise<AceitePendente> {
  await liberarOperadores(pessoa);
  await garantirPrimeiraVersao();
  await garantirConcessao(pessoa, REPRESENTANTE, '');
  const versao = await publicar();
  const lista = await pendencias(pessoa);
  expect(lista).toHaveLength(1);
  expect(lista[0].versao.id).toBe(versao.id);
  return lista[0];
}

export async function acessoProtegido(pessoa: string) {
  return chamarApi(pessoa, 'GET', '/api/autorizacao/concessoes', {
    cabecalhos: { accept: 'application/vnd.uniplus.concessao.v1+json' },
  });
}

export async function repetirAceite(pessoa: string, versaoId: string, chave: string) {
  return chamarApi<AceiteRegistrado>(pessoa, 'POST', `${TERMO}/versoes/${versaoId}/aceites`, {
    cabecalhos: { 'idempotency-key': chave },
  });
}
