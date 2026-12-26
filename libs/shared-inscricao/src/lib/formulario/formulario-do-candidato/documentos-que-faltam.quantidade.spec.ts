import { describe, expect, it } from 'vitest';

import { exigidasDe } from './documento-que-recebe';
import { type DocumentoAvaliado, situacoesEArquivosDosDocumentos } from './documentos-avaliados';
import { documento, FAMILIA, MAE, ou, PAI } from './documentos-avaliados.testing';
import { contarObrigatorios, documentosQueFaltam } from './documentos-que-faltam';
import type { ArquivoEnviado, SituacaoDoArquivo } from './envio-de-documentos';
import { CONFIRMADO } from './envio-do-documento.testing';
import { regrasDeDocumentos } from './regras-de-documentos';

const arquivo = (
  pessoa: string,
  apresentacaoId: string,
  situacao: SituacaoDoArquivo = 'VERIFICADO',
): ArquivoEnviado => ({ ...CONFIRMADO, chave: `exigencia-RG:${pessoa}`, situacao, apresentacaoId });

/**
 * O RG de cada pessoa é pedido sozinho, com um arquivo, e também vale para a escolha «prova de idade ou
 * CNH», que pede outra quantidade dele.
 */
function comProvaDeIdade(
  pessoas: readonly string[],
  quantidadeMinima: number,
  doRG = 'SATISFEITA',
): DocumentoAvaliado[] {
  const naEscolha = { grupos: [ou('b1')], grupoDoFormularioParaRepeticao: 'FAMILIA' };
  return pessoas.flatMap((ocorrenciaId) => {
    const daPessoa = { grupoCodigo: 'FAMILIA', ocorrenciaId };
    const prova = { exigenciaDeEnvioId: 'exigencia-RG', quantidadeMinima };
    return [
      documento('RG', { ...daPessoa, situacao: doRG }),
      documento('Prova de idade', { ...daPessoa, ...naEscolha, ...prova }),
      documento('CNH', { ...daPessoa, ...naEscolha }),
    ];
  });
}

function medir(documentos: readonly DocumentoAvaliado[], arquivos: readonly ArquivoEnviado[]) {
  const regras = regrasDeDocumentos(documentos, [FAMILIA], { FAMILIA: [MAE, PAI] });
  const fontes = {
    regras,
    exigidas: exigidasDe(regras),
    situacoes: situacoesEArquivosDosDocumentos(documentos).situacoes,
    arquivos,
    permissao: null,
  };
  return {
    contagem: contarObrigatorios(fontes, new Set()),
    faltas: documentosQueFaltam(fontes).length,
  };
}

describe('a escolha que pede mais arquivos que o documento pedido sozinho', () => {
  const umDeCada = [arquivo('o2', 'a1'), arquivo('o3', 'a1')];

  it('espera a verificação do segundo arquivo, ainda que os pedidos sozinhos estejam cumpridos', () => {
    const segundos = ['o2', 'o3'].map((p) => arquivo(p, 'a2', 'EM_VERIFICACAO'));

    const { contagem } = medir(comProvaDeIdade(['o2', 'o3'], 2), [...umDeCada, ...segundos]);

    expect(contagem).toMatchObject({ total: 3, enviados: 3, faltam: 0, emVerificacao: 1 });
  });

  it.each([
    [['o2'], 2],
    [['o2', 'o3'], 3],
  ])('conta a escolha como o que falta sem o segundo arquivo de %j', (pessoas, total) => {
    const { contagem, faltas } = medir(comProvaDeIdade(pessoas, 2), umDeCada);

    expect(contagem).toMatchObject({ total, enviados: total - 1, faltam: 1, emVerificacao: 0 });
    expect(faltas).toBe(1);
  });

  it.each([
    ['falta enviar', 'PENDENTE', [], { total: 1, enviados: 0, faltam: 1, emVerificacao: 0 }],
    [
      'está em verificação',
      'PENDENTE',
      [arquivo('o2', 'a1', 'EM_VERIFICACAO')],
      { total: 1, enviados: 1, faltam: 0, emVerificacao: 1 },
    ],
    ['está cumprido', 'SATISFEITA', umDeCada, { total: 1, enviados: 1, faltam: 0 }],
  ])('com a mesma quantidade, conta uma vez só o que %s', (_, doRG, arquivos, esperado) => {
    expect(medir(comProvaDeIdade(['o2'], 1, doRG), arquivos).contagem).toMatchObject(esperado);
  });
});
