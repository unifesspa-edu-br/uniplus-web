import { randomUUID } from 'node:crypto';
import { expect } from '@playwright/test';
import { chamarApi } from '@uniplus/shared-e2e';
import { PERSONA_DA_CONFIGURACAO } from './vocabularios-reais';

export interface CampusGravado {
  readonly id: string;
  readonly sigla: string;
}

const dadosDoCampus = (sigla: string) => ({
  sigla,
  nome: `Campus de teste ${sigla}`,
  cidadeCodigoIbge: '1504208',
  cidadeNome: 'Marabá',
  cidadeUf: 'PA',
});

export async function criarCampus(): Promise<CampusGravado> {
  const sigla = `E2E${randomUUID().replaceAll('-', '').slice(0, 17).toUpperCase()}`;
  const resposta = await chamarApi<string>(
    PERSONA_DA_CONFIGURACAO,
    'POST',
    '/api/configuracao/admin/campi',
    {
      corpo: dadosDoCampus(sigla),
    },
  );
  expect(resposta.status, 'Criação do campus').toBe(201);
  return { id: resposta.corpo, sigla };
}

export async function lerCampus(id: string): Promise<CampusGravado> {
  const resposta = await chamarApi<CampusGravado>(
    PERSONA_DA_CONFIGURACAO,
    'GET',
    `/api/configuracao/campi/${id}`,
  );
  expect(resposta.status, 'Leitura do campus').toBe(200);
  return resposta.corpo;
}

export async function removerCampus(id: string): Promise<void> {
  const resposta = await chamarApi(
    PERSONA_DA_CONFIGURACAO,
    'DELETE',
    `/api/configuracao/admin/campi/${id}`,
  );
  expect(resposta.status, 'Remoção do campus').toBeLessThan(300);
}
