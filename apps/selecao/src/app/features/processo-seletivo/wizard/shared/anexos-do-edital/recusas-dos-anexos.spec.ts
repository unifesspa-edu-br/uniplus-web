import { describe, expect, it } from 'vitest';

import type { AnexoDoEdital } from '../../processo-seletivo.models';
import type { RecusaOrdenada } from '../recusas/ordem-das-recusas';
import { separarRecusasDosAnexos } from './recusas-dos-anexos';

function recusa(campo: string): RecusaOrdenada {
  return {
    campo,
    codigo: 'INVALIDO',
    mensagem: campo,
    pagina: null,
    ordem: 0,
    resposta: 1,
    origem: 'gravacao',
    aConferir: false,
  };
}

function anexo(id: string): AnexoDoEdital {
  return {
    id,
    documentoAPublicarId: id,
    nome: id,
    nomeArquivo: id,
    fase: 'confirmado',
    progress: 100,
  };
}

describe('separarRecusasDosAnexos', () => {
  it('associa posições da lista inteira e conserva todas as demais recusas', () => {
    const recusas = [
      'anexos',
      'anexos[1].documentoId',
      'anexos[0].nome',
      'anexos[1].nome',
      'anexos[8].nome',
      '',
    ].map(recusa);
    const resultado = separarRecusasDosAnexos(recusas, [anexo('a'), anexo('b')]);
    expect(resultado.porDocumento.get('a')).toEqual([recusas[2]]);
    expect(resultado.porDocumento.get('b')).toEqual([recusas[1], recusas[3]]);
    expect(resultado.daLista).toEqual([recusas[0], recusas[4], recusas[5]]);
  });
});
