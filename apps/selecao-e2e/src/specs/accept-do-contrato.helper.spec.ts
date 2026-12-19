import { expect, test } from '@playwright/test';
import { recusaPeloAccept } from '../support/accept-do-contrato';

const rota = '/api/selecao/processos-seletivos/1/fases/2/bancas/3/apuracao-da-homologacao';
const correto = 'application/vnd.uniplus.apuracao-da-homologacao.v1+json';
const errado = 'application/vnd.uniplus.inscricao-do-processo.v1+json';

test('confere os tipos aceitos pela operação', () => {
  expect(recusaPeloAccept('GET', rota, errado)).toBe(true);
  expect(recusaPeloAccept('GET', rota, 'application/json')).toBe(false);
  expect(recusaPeloAccept('GET', rota, correto)).toBe(false);
  expect(recusaPeloAccept('GET', rota, '*/*')).toBe(false);
  expect(recusaPeloAccept('GET', rota)).toBe(false);
  expect(recusaPeloAccept('GET', rota, correto.replace('.v1+', '.v2+'))).toBe(true);
  expect(recusaPeloAccept('GET', '/fora-do-contrato', errado)).toBe(false);
  expect(recusaPeloAccept('GET', rota, `${errado}, ${correto};q=0`)).toBe(true);
  expect(recusaPeloAccept('GET', rota, `${errado}, ${correto};q=0.5`)).toBe(false);
});
