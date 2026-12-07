import { SituacaoDoArquivoDoModeloCodigo } from '@uniplus/shared-data/configuracao';
import { describe, expect, it } from 'vitest';
import {
  arquivosConfirmados,
  arquivosParaMostrar,
  haArquivoEmVerificacao,
  podeAtivar,
  podeRetirarArquivo,
} from './regras-do-modelo-de-documento';
import { ARQUIVO, MODELO, MODELO_ATIVO } from './modelos-documento.testing';

describe('regras de verificação dos arquivos', () => {
  it.each([
    [SituacaoDoArquivoDoModeloCodigo.PENDENTE, false, false, false],
    [SituacaoDoArquivoDoModeloCodigo.EM_VERIFICACAO, true, false, true],
    [SituacaoDoArquivoDoModeloCodigo.CONFIRMADO, true, true, false],
    [SituacaoDoArquivoDoModeloCodigo.RECUSADO, true, false, false],
    [SituacaoDoArquivoDoModeloCodigo.REENVIO_NECESSARIO, true, false, false],
  ])('classifica %s', (codigo, mostrar, confirmado, verificando) => {
    const arquivo = { ...ARQUIVO, situacao: { codigo, rotulo: codigo } };
    const modelo = { ...MODELO, arquivos: [arquivo] };
    expect(arquivosParaMostrar(modelo)).toHaveLength(Number(mostrar));
    expect(arquivosConfirmados(modelo)).toHaveLength(Number(confirmado));
    expect(podeAtivar(modelo)).toBe(confirmado);
    expect(haArquivoEmVerificacao(modelo)).toBe(verificando);
  });

  it('conta apenas confirmados para retirar em modelo ativo', () => {
    const verificando = {
      ...ARQUIVO,
      id: 'outro',
      situacao: {
        codigo: SituacaoDoArquivoDoModeloCodigo.EM_VERIFICACAO,
        rotulo: 'Em verificação',
      },
    };
    expect(podeRetirarArquivo({ ...MODELO_ATIVO, arquivos: [ARQUIVO, verificando] })).toBe(false);
    expect(
      podeRetirarArquivo({ ...MODELO_ATIVO, arquivos: [ARQUIVO, { ...ARQUIVO, id: 'outro' }] }),
    ).toBe(true);
  });
});
