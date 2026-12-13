import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';
import { recusasDoProblema } from '@uniplus/shared-core/http';
import {
  recusasDasBancasNoDocumento,
  recusasDasBancasRetiradas,
} from './recusas-das-bancas-no-documento';

const documento = {
  cronograma: {
    fases: [
      {
        chave: 'fase',
        bancasRequeridas: [{ chave: 'primeira', regraDeDeliberacao: { integrantes: 2 } }],
      },
    ],
  },
  etapas: [
    { chave: 'etapa', bancas: [{ chave: 'segunda', regraDeDeliberacao: { integrantes: 1 } }] },
  ],
};
const caminhoDaFase = '/cronograma/fases/0/bancasRequeridas/0/regraDeDeliberacao/integrantes';
const caminhoDaEtapa = '/etapas/0/bancas/0/regraDeDeliberacao/integrantes';

function recusas() {
  return recusasDoProblema({
    code: 'uniplus.selecao.recusa',
    title: 'Falha',
    status: 422,
    type: 'about:blank',
    traceId: '',
    errors: [
      { field: caminhoDaFase, code: 'banca.integrantes_invalidos', message: 'Primeira' },
      { field: caminhoDaEtapa, code: 'outro', message: 'Segunda' },
      { field: caminhoDaFase, code: 'banca.integrantes_abaixo_do_minimo', message: 'Terceira' },
      { field: '/etapas/0/chave', code: 'outro', message: 'Fora' },
    ],
  }).deCampo;
}

describe('recusas das bancas no documento enviado', () => {
  it('associa três recusas às bancas e conserva a ordem e o texto da API', () => {
    const resultado = recusasDasBancasNoDocumento(recusas(), documento, 'Falha');
    expect(resultado.get('primeira')?.map(({ mensagem, ordem }) => [mensagem, ordem])).toEqual([
      ['Primeira', 0],
      ['Terceira', 2],
    ]);
    expect(resultado.get('segunda')?.map(({ mensagem, ordem }) => [mensagem, ordem])).toEqual([
      ['Segunda', 1],
    ]);
    expect(resultado.size).toBe(2);
  });
  it('associa a recusa mesmo quando o campo não foi enviado', () => {
    const enviado = {
      cronograma: {
        fases: [
          { chave: 'fase', bancasRequeridas: [{ chave: 'primeira', regraDeDeliberacao: {} }] },
        ],
      },
    };
    const resultado = recusasDasBancasNoDocumento(recusas(), enviado, 'Falha');
    expect(resultado.get('primeira')?.map(({ mensagem }) => mensagem)).toEqual([
      'Primeira',
      'Terceira',
    ]);
    expect(resultado.has('segunda')).toBe(false);
  });
  it('não associa uma recusa quando a banca não existe no documento enviado', () => {
    const enviado = { cronograma: { fases: [{ chave: 'fase', bancasRequeridas: [] }] } };
    expect(recusasDasBancasNoDocumento(recusas(), enviado, 'Falha').size).toBe(0);
  });
  it('destina ao resumo as recusas da banca retirada', () => {
    const resultado = recusasDasBancasNoDocumento(recusas(), documento, 'Falha');
    const atual = { ...documento, cronograma: { fases: [] } };
    expect(
      recusasDasBancasRetiradas(resultado, atual as unknown as DocumentoDaConfiguracao).map(
        ({ mensagem }) => mensagem,
      ),
    ).toEqual(['Primeira', 'Terceira']);
  });
  it('ignora o campo que não é banca e não quebra sem a banca enviada', () => {
    expect(recusasDasBancasNoDocumento(recusas(), { etapas: [] }, 'Falha').size).toBe(0);
    expect(recusasDasBancasNoDocumento(recusas(), null, 'Falha').size).toBe(0);
  });
});
