import type { RecusaDoProblema } from '@uniplus/shared-core/http';
import { describe, expect, it } from 'vitest';

import { umaFaseDoCronograma } from '../../../shared/fase-do-cronograma.testing';
import { NO_TOPO_DA_FASE } from '../../fase/campo-da-fase';
import { distribuirRecusasDasFases } from './distribuicao-das-recusas-das-fases';

const COM_UMA_BANCA = umaFaseDoCronograma({
  tipoFaseId: 'fase-1',
  produtos: [{ atoCodigo: 'EDITAL', papel: 'PRELIMINAR' }],
  bancasRequeridas: [
    {
      id: null,
      identificadorLocal: 'banca',
      consequenciaDaAusencia: null,
      copiaDoTipo: null,
      tipoBancaId: 'banca',
      categoriasDocumentoIds: [],
      regraDeDeliberacao: null,
    },
  ],
});

const recusa = (campo: string): RecusaDoProblema => ({
  campo,
  codigo: 'uniplus.selecao.fase_cronograma.categoria_documento_nao_encontrada',
  mensagem: 'Recusa.',
  pagina: null,
  ordem: 0,
  identificadores: [],
});

const camposDistribuidos = (...campos: string[]): string[] => {
  const { porFase } = distribuirRecusasDasFases(1, [COM_UMA_BANCA], campos.map(recusa), () => true);
  return (porFase.get('fase-1') ?? []).map((guardada) => guardada.campo);
};

describe('distribuirRecusasDasFases: recusa sem tratamento próprio nas linhas das listas da fase', () => {
  it('deixa a recusa à regra de uma banca na banca que a fase enviada tinha', () => {
    expect(camposDistribuidos('fases[0].bancasRequeridas[0].regraDeDeliberacao.quorum')).toEqual([
      'bancasRequeridas.banca.quorum',
    ]);
  });

  it('leva à lista de bancas a recusa a uma banca que a fase enviada não tinha', () => {
    expect(camposDistribuidos('fases[0].bancasRequeridas[1].regraDeDeliberacao.quorum')).toEqual([
      'bancasRequeridas',
    ]);
  });

  it('conta as linhas de cada lista por si', () => {
    expect(camposDistribuidos('fases[0].produtos[0].papel', 'fases[0].produtos[1].papel')).toEqual([
      'produtos.0.papel',
      'produtos',
    ]);
  });
});

describe('distribuirRecusasDasFases: recusa a um assinante da fase', () => {
  const SEGUNDA = umaFaseDoCronograma({ tipoFaseId: 'fase-2', assinantes: ['conta-a', 'conta-b'] });
  const NAO_CADASTRADO = {
    ...recusa('fases[1].assinantes[1]'),
    codigo: 'uniplus.selecao.assinantes.nao_cadastrado',
  };

  it('fica no topo da fase da posição recusada, e não no resumo do passo', () => {
    const { porFase, semLugar } = distribuirRecusasDasFases(
      1,
      [COM_UMA_BANCA, SEGUNDA],
      [NAO_CADASTRADO],
      () => true,
    );

    expect(semLugar).toEqual([]);
    expect(porFase.get('fase-1')).toBeUndefined();
    expect(porFase.get('fase-2')?.map((guardada) => guardada.campo)).toEqual([NO_TOPO_DA_FASE]);
  });
});
