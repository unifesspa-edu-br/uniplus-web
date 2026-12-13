import { expect, it, vi } from 'vitest';
import * as extracao from '../bancas/bancas-do-documento';
import { chavesRepetidas } from './chaves-repetidas';
import { conflitosComEdicao } from './conflitos-com-edicao';

const documento = { formato: 'uniplus.selecao.configuracao' as const, versaoFormato: 1 as const };
const inclusoes = {
  fases: [],
  etapas: [],
  formularios: [],
  exigencias: [],
  regras: [],
  motivos: [],
};

it('usa a extração compartilhada para conferir duplicidades', () => {
  const extrair = vi.spyOn(extracao, 'bancasDoDocumento');
  chavesRepetidas(documento);
  expect(extrair).toHaveBeenCalledWith(documento);
  extrair.mockRestore();
});

it('usa a extração compartilhada para conferir conflitos', () => {
  const extrair = vi.spyOn(extracao, 'bancasDoDocumento');
  conflitosComEdicao(documento, documento, inclusoes);
  expect(extrair).toHaveBeenCalledWith(documento);
  extrair.mockRestore();
});
