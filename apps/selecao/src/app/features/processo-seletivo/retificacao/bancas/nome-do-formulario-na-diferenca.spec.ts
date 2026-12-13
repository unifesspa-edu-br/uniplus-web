import { expect, it } from 'vitest';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { diferencasDasBancas } from './diferencas-das-bancas';

const base = {
  formato: 'uniplus.selecao.configuracao',
  versaoFormato: 1,
  cronograma: {
    fases: [{ chave: 'fase', tipoFaseCodigo: 'TIPO', noMesmoMomentoDaAnterior: false }],
  },
  formularios: [{ codigo: 'formulario', faseChave: 'fase', titulo: '  ' }],
} as DocumentoDaConfiguracao;

it('descreve formulário sem título com o mesmo nome das demais telas', () => {
  const atual = {
    ...base,
    formularios: [
      { codigo: 'formulario', faseChave: 'fase', titulo: '  ', etapaProdutoraChave: 'etapa' },
    ],
  };
  const diferenca = diferencasDasBancas(base, atual).find((item) => item.estado === 'formulario');
  expect(diferenca?.descricao).toContain('Formulário sem título informado');
});
