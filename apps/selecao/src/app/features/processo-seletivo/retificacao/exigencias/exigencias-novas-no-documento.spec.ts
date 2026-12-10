import type { ProcessoSeletivoDto } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import { comDocumentosExigidos } from '../../wizard/documento/exigencias/exigencias.testing';
import {
  exigenciaNova,
  regraDeDocumento,
} from '../../wizard/shared/exigencias/exigencias-documentais';
import {
  exigenciasNovasNoDocumento,
  type DadosDasNovasExigencias,
} from './exigencias-novas-no-documento';

const base = comDocumentosExigidos(
  {
    exigencias: [{ chave: 'exigencia_publicada', obrigatorio: true }],
    regrasDeComprovacao: [{ forma: 'DOCUMENTO', exigenciaChave: 'exigencia_publicada' }],
  },
  [{ chave: 'fase_base', tipoFaseCodigo: 'INSCRICAO', etapas: [{ chave: 'etapa_base' }] }],
);
const processo = {
  cronogramaFases: [{ id: 'fase-id', codigo: 'INSCRICAO' }],
  etapas: [{ id: 'etapa-id', chave: 'etapa_base' }],
  formularios: [{ faseId: 'fase-id', codigo: 'FORMULARIO_INSCRICAO' }],
} as unknown as ProcessoSeletivoDto;
const dados: DadosDasNovasExigencias = {
  base,
  processo,
  tiposDeDocumento: [
    { id: 'tipo-id', codigo: 'RG' },
    { id: 'outro-id', codigo: 'CNH' },
  ],
  chavesDeVersoesAnteriores: ['exigencia_rg'],
  modalidadesOfertadas: [],
};
const documento = { ...exigenciaNova('tipo-id', 'INSCRICAO'), etapaChave: 'etapa_base' };
const rascunho = { regrasDeComprovacao: [regraDeDocumento(documento)], emTodasAsFases: [] };

describe('exigências novas no documento', () => {
  it('prepara código, formulário, fase e etapa sem converter publicadas', () => {
    const resultado = exigenciasNovasNoDocumento(rascunho, dados);
    expect(resultado.rascunho).toBe(rascunho);
    expect(resultado.exigencias).toHaveLength(1);
    expect(resultado.exigencias[0]).toMatchObject({
      tipoDocumentoCodigo: 'RG',
      formularioCodigo: 'FORMULARIO_INSCRICAO',
      faseChave: 'fase_base',
      etapaChave: 'etapa_base',
      chave: 'exigencia_rg_2',
    });
    expect(resultado.regras[0].exigenciaChave).toBe('exigencia_rg_2');
  });

  it('atribui o mesmo formulário aos documentos do grupo', () => {
    const primeira = regraDeDocumento(documento);
    const segunda = regraDeDocumento(exigenciaNova('outro-id', 'INSCRICAO'));
    const grupo = {
      ...primeira,
      forma: 'QUANTIDADE_MINIMA_DE_ITENS' as const,
      documento: null,
      quantidadeMinima: 1,
      itens: [primeira, segunda],
    };
    const resultado = exigenciasNovasNoDocumento(
      { ...rascunho, regrasDeComprovacao: [grupo] },
      dados,
    );
    expect(resultado.exigencias.map((item) => item.formularioCodigo)).toEqual([
      'FORMULARIO_INSCRICAO',
      'FORMULARIO_INSCRICAO',
    ]);
    expect(resultado.regras[0].itens).toHaveLength(2);
  });

  it('reserva também chaves da base e recalcula com as mesmas chaves', () => {
    const comChaveNaBase = {
      ...dados,
      base: comDocumentosExigidos(
        {
          exigencias: [{ chave: 'exigencia_rg_2', obrigatorio: true }],
        },
        base.cronograma?.fases,
      ),
    };
    const primeira = exigenciasNovasNoDocumento(rascunho, comChaveNaBase);
    expect(primeira.exigencias[0].chave).toBe('exigencia_rg_3');
    expect(exigenciasNovasNoDocumento(rascunho, comChaveNaBase)).toEqual(primeira);
  });

  it('prepara condições da mesma forma que a gravação', () => {
    const condicao = { clausula: 1, dado: 'MODALIDADE', operador: 'ALGUM_DE', valor: '["A","B"]' };
    const regra = regraDeDocumento({
      ...documento,
      aplicabilidade: 'CONDICIONAL',
      condicoes: [condicao],
    });
    const resultado = exigenciasNovasNoDocumento(
      { ...rascunho, regrasDeComprovacao: [regra] },
      { ...dados, modalidadesOfertadas: ['A'] },
    );
    expect(resultado.exigencias[0].condicoes?.[0]?.[0].valor).toEqual(['A']);
  });

  it('não aponta para uma etapa que saiu do processo', () => {
    const semEtapas = { ...dados, processo: { ...processo, etapas: [] } };
    const resultado = exigenciasNovasNoDocumento(rascunho, semEtapas);
    expect(resultado.exigencias[0].etapaChave).toBeUndefined();
  });
});
