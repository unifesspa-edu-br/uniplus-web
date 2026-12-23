import { expect, it } from 'vitest';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { blocosAusentes, ordemPassaAoPreenchimento } from './blocos-da-configuracao';

const cabecalho = { formato: 'uniplus.selecao.configuracao', versaoFormato: 1 } as const;

it('nomeia os blocos que o arquivo não traz, sem os que só a API preenche', () => {
  const publicado = {
    ...cabecalho,
    id: 'documento',
    versao: 1,
    ordemDeRemanejamento: {},
    coleta: {},
    etapas: [],
    documentosExigidos: {},
  } as DocumentoDaConfiguracao;
  const arquivo = { ...cabecalho, coleta: {}, etapas: null } as unknown as DocumentoDaConfiguracao;
  expect(blocosAusentes(publicado, arquivo)).toEqual([
    'Ordem de remanejamento',
    'Etapas',
    'Documentos exigidos',
  ]);
});

it('não aponta bloco que a versão publicada também não tem', () => {
  expect(blocosAusentes(cabecalho, { ...cabecalho, coleta: {} })).toEqual([]);
});

it('não dá por ausente a ordem de remanejamento que passou ao preenchimento das vagas', () => {
  const publicado = { ...cabecalho, ordemDeRemanejamento: {} } as DocumentoDaConfiguracao;
  const comPreenchimento = {
    ...cabecalho,
    preenchimentoDasVagas: {},
  } as unknown as DocumentoDaConfiguracao;
  expect(blocosAusentes(publicado, comPreenchimento)).toEqual([]);
  expect(ordemPassaAoPreenchimento(publicado, comPreenchimento)).toBe(true);
  expect(ordemPassaAoPreenchimento(publicado, cabecalho)).toBe(false);
  expect(ordemPassaAoPreenchimento(cabecalho, comPreenchimento)).toBe(false);
});
