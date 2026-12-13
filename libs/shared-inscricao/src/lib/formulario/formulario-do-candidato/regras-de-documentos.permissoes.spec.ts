import { describe, expect, it } from 'vitest';
import { documento } from './documentos-avaliados.testing';
import { regrasDeDocumentos } from './regras-de-documentos';

describe('Permissões por ocorrência do documento', () => {
  it('preserva a permissão de cada integrante reunido na mesma exigência', () => {
    const grupo = {
      grupoId: 'grupo',
      forma: { codigo: 'TODOS_OS_ITENS', rotulo: 'Todos' },
      minimo: null,
      grupoDoFormularioParaRepeticao: null,
    };
    const comum = { grupos: [grupo], grupoDoFormularioParaRepeticao: 'MEMBROS' };
    const itens = regrasDeDocumentos(
      [
        documento('Laudo', { ...comum, ocorrenciaId: 'um', acoes: { podeEnviarArquivo: true } }),
        documento('Laudo', { ...comum, ocorrenciaId: 'dois', acoes: { podeEnviarArquivo: false } }),
      ],
      [],
      {},
    );
    const primeiro = itens[0];
    expect(primeiro.forma).toBe('TODOS_OS_ITENS');
    if (primeiro.forma === 'DOCUMENTO') throw new Error('Grupo esperado');
    const reunido = primeiro.itens[0];
    if (reunido.forma !== 'DOCUMENTO') throw new Error('Documento esperado');
    expect(
      reunido.documento.exigidas.map((exigencia) => [
        exigencia.ocorrenciaId,
        exigencia.acoes.podeEnviarArquivo,
      ]),
    ).toEqual([
      ['um', true],
      ['dois', false],
    ]);
  });
});
