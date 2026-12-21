import { EventEmitter } from 'node:events';
import { expect, test, type FileChooser, type Page } from '@playwright/test';
import { prepararSeletorDeArquivo } from '../support/seletor-de-arquivo';

test('registra o ouvinte imediatamente ao preparar o seletor', () => {
  const pagina = new EventEmitter();
  prepararSeletorDeArquivo(pagina as unknown as Page);
  expect(pagina.listenerCount('filechooser')).toBe(1);
});

test('entrega o seletor emitido e remove o ouvinte após a primeira entrega', async () => {
  const pagina = new EventEmitter();
  const escolha = prepararSeletorDeArquivo(pagina as unknown as Page);
  const seletor = {} as FileChooser;
  pagina.emit('filechooser', seletor);
  expect(pagina.listenerCount('filechooser')).toBe(0);
  expect(await escolha).toBe(seletor);
});
