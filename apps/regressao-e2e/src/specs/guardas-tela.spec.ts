import * as fs from 'node:fs';
import { expect, test } from '@playwright/test';
import { conferirCodigosDosTermos } from '../cliente/termos-da-tela';

test('exige os termos esperados e recusa os indevidos', () => {
  expect(() => conferirCodigosDosTermos(['A', 'B'], ['A', 'B'], ['C'])).not.toThrow();
  expect(() => conferirCodigosDosTermos(['A'], ['A', 'B'], ['C'])).toThrow();
  expect(() => conferirCodigosDosTermos(['A', 'B', 'C'], ['A', 'B'], ['C'])).toThrow();
});

test('workflow seleciona apenas cenários de tela que pode executar e mantém mídia desligada', () => {
  const workflow = fs.readFileSync('.github/workflows/regressao-processo-seletivo.yml', 'utf8');
  expect(workflow).toContain('--grep-invert TELA-03');
  expect(workflow).toContain("REGRESSAO_CAPTURAR_MIDIA_SUCESSO: 'false'");
});
