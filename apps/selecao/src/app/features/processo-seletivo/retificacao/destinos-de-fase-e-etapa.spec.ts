import { describe, expect, it } from 'vitest';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import type { ArquivosDaRetificacao } from './arquivos-da-retificacao';
import { dadosDoCampo } from './campos-da-retificacao';

const documento = {
  cronograma: {
    fases: [
      { chave: 'primeira', tipoFaseNome: 'Primeira' },
      { chave: 'segunda', tipoFaseNome: 'Segunda' },
    ],
  },
  etapas: [{ chave: 'primeira' }, { chave: 'segunda', nome: 'Etapa nova' }],
} as unknown as DocumentoDaConfiguracao;

describe('destinos das recusas de fase e etapa', () => {
  it.each([
    ['/cronograma/fases/1/inicio', 'retificacao-fase-1-inicio'],
    ['/cronograma/fases/1/fim', 'retificacao-fase-1-fim'],
    ['/etapas/1/faseCodigo', 'retificacao-parte-segunda'],
  ])('encontra o destino de %s', (campo, id) => {
    const dados = dadosDoCampo(campo, documento, {} as ArquivosDaRetificacao, {
      contexto: { fases: [], exigencias: [] },
      tipos: [],
    });
    expect(dados?.id).toBe(id);
  });
});
