import type { ConferenciaDoResultadoPreliminar } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import type { ModoDaPublicacao } from './modo-da-publicacao';
import { textosDaPublicacao } from './publicacao-da-chamada';

function daChamada(extra: Partial<ConferenciaDoResultadoPreliminar>): ModoDaPublicacao {
  const conferencia = {
    chamadaNumero: 1,
    faseNome: 'Habilitação',
    totalDePessoas: 1,
    ...extra,
  } as ConferenciaDoResultadoPreliminar;
  return { tipo: 'chamada', conferencia } as ModoDaPublicacao;
}

describe('textosDaPublicacao', () => {
  it('concorda uma pessoa só e diz quando não há prazo previsto', () => {
    expect(textosDaPublicacao(daChamada({ prazoPrevisto: null })).confirmacao).toBe(
      '1ª chamada · Habilitação: 1 pessoa. Não há prazo de recurso previsto para mostrar. A publicação não pode ser desfeita.',
    );
  });

  it('nos demais atos, mantém os textos do documento', () => {
    const textos = textosDaPublicacao({ tipo: 'avulso' });

    expect(textos.tituloDaConfirmacao).toBe('Publicar o documento?');
    expect(textos.publicado.titulo).toBe('Documento publicado');
    expect(textos.semConfirmacao).toBeUndefined();
  });
});
