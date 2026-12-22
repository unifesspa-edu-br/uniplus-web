import type { Page, Request, Route, TestInfo } from '@playwright/test';
import { prepararTema } from './avisos-no-painel-de-motivos';
import { mockConfiguracaoRuntimeConfig } from './runtime-config';

export const CALENDARIO_ID = '019ff7ee-3c00-7976-860c-eb2f61c9b3d1';

export const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS',
  'access-control-allow-headers': 'authorization, content-type, accept, idempotency-key',
};

/**
 * Dataset cruzando dois anos, com um dia de múltiplas ocorrências (CA-09) —
 * cobre a grade mensal e o drawer introduzidos pela #525.
 */
export const CALENDARIO = {
  id: CALENDARIO_ID,
  versaoDoCalendario: '2026.1',
  inicioDaCobertura: '2026-01-01',
  fimDaCobertura: '2027-12-31',
  vigente: true,
  criadoEm: '2026-08-13T12:00:00Z',
  diasNaoUteis: [
    {
      id: '019ff7ee-3c00-7976-860c-eb2f61c9b301',
      abrangencia: { codigo: 'MUNICIPAL', rotulo: 'Municipal' },
      municipioIbge: '1504208',
      municipioNome: 'Marabá',
      municipioUf: 'PA',
      uf: null,
      data: '2026-04-05',
      descricao: 'Aniversário de Marabá',
    },
    {
      id: '019ff7ee-3c00-7976-860c-eb2f61c9b302',
      abrangencia: { codigo: 'NACIONAL', rotulo: 'Nacional' },
      municipioIbge: null,
      municipioNome: null,
      municipioUf: null,
      uf: null,
      data: '2026-11-15',
      descricao: 'Proclamação da República',
    },
    {
      id: '019ff7ee-3c00-7976-860c-eb2f61c9b303',
      abrangencia: { codigo: 'INSTITUCIONAL', rotulo: 'Institucional' },
      municipioIbge: null,
      municipioNome: null,
      municipioUf: null,
      uf: null,
      data: '2026-11-15',
      descricao: 'Aniversário da Unifesspa',
    },
    {
      id: '019ff7ee-3c00-7976-860c-eb2f61c9b304',
      abrangencia: { codigo: 'NACIONAL', rotulo: 'Nacional' },
      municipioIbge: null,
      municipioNome: null,
      municipioUf: null,
      uf: null,
      data: '2027-01-01',
      descricao: 'Confraternização Universal',
    },
    {
      id: '019ff7ee-3c00-7976-860c-eb2f61c9b305',
      abrangencia: { codigo: 'INSTITUCIONAL', rotulo: 'Institucional' },
      municipioIbge: null,
      municipioNome: null,
      municipioUf: null,
      uf: null,
      data: '2026-06-17',
      // Token único sem espaço, até o limite de 200 caracteres aceito pelo
      // formulário de criação — prova que a prévia quebra a linha em vez de
      // vazar do max-width (CA-06/CA-12).
      descricao: 'A'.repeat(180),
    },
  ],
} as const;

/** Configuração de execução, tema do projeto visual e API simulada do calendário. */
export async function prepararCalendarioSimulado(page: Page, testInfo: TestInfo): Promise<void> {
  await mockConfiguracaoRuntimeConfig(page);
  await prepararTema(page, testInfo);
  await page.route(/\/api\/configuracao\/calendarios-dias-uteis\/[^/?]+$/, responderCalendario);
}

async function responderCalendario(route: Route, request: Request): Promise<void> {
  if (request.method() === 'OPTIONS') {
    await route.fulfill({ status: 204, headers: CORS_HEADERS });
    return;
  }
  if (request.method() !== 'GET') {
    await route.continue();
    return;
  }
  await route.fulfill({
    status: 200,
    headers: { ...CORS_HEADERS, 'content-type': 'application/json' },
    body: JSON.stringify(CALENDARIO),
  });
}
