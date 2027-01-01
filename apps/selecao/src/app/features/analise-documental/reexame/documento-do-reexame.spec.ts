import {
  FormatoPermitidoCodigo,
  ResultadoDoDocumentoCodigo,
  SituacaoDaEntregaCodigo,
  SituacaoDoArquivoNoReexameCodigo,
  SituacaoDoDocumentoNoReexameCodigo,
  SituacaoDoReexameCodigo,
  type ItemDoReexameDto,
  type ReexameAbertoDto,
} from '@uniplus/shared-data/selecao';
import { describe, expect, expectTypeOf, it } from 'vitest';

import { documentosDoReexame } from './documento-do-reexame';

const ARQUIVO = {
  arquivoId: 'q1',
  rotulo: 'Arquivo 1',
  formato: { codigo: FormatoPermitidoCodigo.PDF, rotulo: 'PDF' },
  tamanhoBytes: 482_113,
};

function situacaoDeArquivo(codigo: SituacaoDoArquivoNoReexameCodigo, rotulo: string) {
  return { codigo, rotulo };
}

function item(parcial: Partial<ItemDoReexameDto> = {}): ItemDoReexameDto {
  return {
    itemId: 'i1',
    exigencia: { id: 'x1', nome: 'Comprovante de renda' },
    formularioCodigo: 'F',
    situacao: { codigo: SituacaoDaEntregaCodigo.ENTREGUE, rotulo: 'Entregue' },
    situacaoDoReexame: {
      codigo: SituacaoDoDocumentoNoReexameCodigo.PENDENTE,
      rotulo: 'Pendente',
    },
    ...parcial,
  };
}

function reexame(
  itens: readonly ItemDoReexameDto[],
  parcial: Partial<ReexameAbertoDto> = {},
): ReexameAbertoDto {
  return {
    recursoId: 'r1',
    numeroInscricao: '2027000001',
    nome: 'Leandro Teste',
    situacao: { codigo: SituacaoDoReexameCodigo.PENDENTE, rotulo: 'Pendente' },
    itens: [...itens],
    motivos: [],
    impedimentos: [],
    ...parcial,
  };
}

describe('documentos do reexame', () => {
  it('identifica o documento da pessoa candidata e o do familiar', () => {
    const familiar = item({
      itemId: 'i2',
      exigencia: { id: 'x2', nome: 'Documento de identidade' },
      pessoa: {
        grupoCodigo: 'MEMBROS',
        ocorrenciaId: 'membro-1',
        rotulo: 'Integrante 1',
        nome: 'Marlene Teste',
      },
    });

    const [candidata, deFamiliar] = documentosDoReexame(reexame([item(), familiar]));

    expect(candidata.exigencia).toBe('Comprovante de renda');
    expect(candidata.pessoa).toEqual({ id: 'candidata', rotulo: 'Pessoa candidata' });
    expect(candidata.titulo).toBe('Comprovante de renda');
    expect(deFamiliar.exigencia).toBe('Documento de identidade');
    expect(deFamiliar.pessoa).toEqual({ id: 'MEMBROS:membro-1', rotulo: 'Integrante 1' });
    expect(deFamiliar.titulo).toBe('Documento de identidade, Integrante 1');
  });

  it('abre só o arquivo verificado e guarda os demais com o rótulo da API', () => {
    const arquivos = [
      {
        ...ARQUIVO,
        situacao: situacaoDeArquivo(SituacaoDoArquivoNoReexameCodigo.VERIFICADO, 'Verificado'),
      },
      {
        ...ARQUIVO,
        arquivoId: 'q2',
        rotulo: 'Arquivo 2',
        situacao: situacaoDeArquivo(
          SituacaoDoArquivoNoReexameCodigo.EM_VERIFICACAO,
          'Em verificação',
        ),
      },
      {
        ...ARQUIVO,
        arquivoId: 'q3',
        rotulo: 'Arquivo 3',
        situacao: situacaoDeArquivo(
          SituacaoDoArquivoNoReexameCodigo.RECUSADO,
          'Recusado na verificação',
        ),
      },
      {
        ...ARQUIVO,
        arquivoId: 'q4',
        rotulo: 'Arquivo 4',
        situacao: situacaoDeArquivo(SituacaoDoArquivoNoReexameCodigo.NAO_RECEBIDO, 'Não recebido'),
      },
    ];

    const [documento] = documentosDoReexame(reexame([item({ arquivos })]));

    expect(documento.arquivos).toEqual([ARQUIVO]);
    expect(documento.arquivosFechados).toEqual([
      { arquivoId: 'q2', rotulo: 'Arquivo 2', situacao: 'Em verificação' },
      { arquivoId: 'q3', rotulo: 'Arquivo 3', situacao: 'Recusado na verificação' },
      { arquivoId: 'q4', rotulo: 'Arquivo 4', situacao: 'Não recebido' },
    ]);
  });

  it('não marca o arquivo reenviado como diferente dos demais', () => {
    const arquivos = [
      {
        ...ARQUIVO,
        situacao: situacaoDeArquivo(SituacaoDoArquivoNoReexameCodigo.VERIFICADO, 'Verificado'),
      },
    ];

    const [documento] = documentosDoReexame(reexame([item({ arquivos })]));

    expect(documento.arquivoReenviado).toBeUndefined();
    expect(documento.aviso).toBeUndefined();
    expect(documento.arquivos).toEqual([ARQUIVO]);
  });

  it('não abre nenhum arquivo quando o documento não foi reexaminado', () => {
    const itens = [
      item({
        situacaoDoReexame: {
          codigo: SituacaoDoDocumentoNoReexameCodigo.NAO_REEXAMINADO,
          rotulo: 'Não reexaminado',
        },
        arquivos: [
          {
            ...ARQUIVO,
            situacao: situacaoDeArquivo(
              SituacaoDoArquivoNoReexameCodigo.RECUSADO,
              'Recusado na verificação',
            ),
          },
          {
            ...ARQUIVO,
            arquivoId: 'q2',
            rotulo: 'Arquivo 2',
            situacao: situacaoDeArquivo(
              SituacaoDoArquivoNoReexameCodigo.NAO_RECEBIDO,
              'Não recebido',
            ),
          },
        ],
      }),
    ];

    const [documento] = documentosDoReexame(reexame(itens));

    expect(documento.arquivos).toEqual([]);
    expect(documento.arquivosFechados).toEqual([
      { arquivoId: 'q1', rotulo: 'Arquivo 1', situacao: 'Recusado na verificação' },
      { arquivoId: 'q2', rotulo: 'Arquivo 2', situacao: 'Não recebido' },
    ]);
    expect(documento.conclusao).toBeNull();
    expect(documento.recusaAnterior).toBeNull();
  });

  it('usa as datas pedidas mesmo quando a entrega original não foi entregue', () => {
    const semEntrega = item({
      situacao: { codigo: SituacaoDaEntregaCodigo.NAO_ENTREGUE, rotulo: 'Não entregue' },
      pedeDataDeEmissao: true,
      pedeDataDeVencimento: true,
    });

    const [documento] = documentosDoReexame(reexame([semEntrega]));

    expect(documento.entrega).toBe('Não entregue');
    expect(documento.datasQuandoAceito).toEqual(['dataDeEmissao', 'dataDeVencimento']);
  });

  it('guarda a recusa anterior e a conclusão do documento', () => {
    const recusa = {
      motivo: { motivoDeDecisaoId: 'ilegivel', codigo: 'ILEGIVEL', descricao: 'Motivo ilegivel' },
      texto: 'A primeira folha não se lê.',
      itensDoEdital: ['9.14'],
    };
    const conclusao = {
      resultado: ResultadoDoDocumentoCodigo.ACEITO,
      itensDoEdital: ['9.14'],
      dataDeEmissao: '2027-01-10',
    };
    const concluido = item({
      recusa,
      conclusao,
      situacaoDoReexame: {
        codigo: SituacaoDoDocumentoNoReexameCodigo.CONCLUIDO,
        rotulo: 'Concluído',
      },
    });

    const [documento] = documentosDoReexame(reexame([concluido]));

    expect(documento.recusaAnterior).toEqual(recusa);
    expect(documento.conclusao).toEqual(conclusao);
    expect(documento.situacaoDoReexame).toEqual({
      codigo: SituacaoDoDocumentoNoReexameCodigo.CONCLUIDO,
      rotulo: 'Concluído',
    });
  });

  it('marca a entrega sem acesso e não inventa dados comprovados', () => {
    const semAcesso = item({
      situacao: { codigo: SituacaoDaEntregaCodigo.ENTREGUE_SEM_ACESSO, rotulo: 'Sem acesso' },
    });

    const [documento] = documentosDoReexame(reexame([semAcesso]));

    expect(documento.semAcesso).toBe(true);
    expect(documento.dadosComprovados).toEqual([]);
    expect(documento.cpfDoDono).toBeNull();
  });

  it('não traz texto, respostas nem documento complementar do recurso', () => {
    expectTypeOf<
      Extract<keyof ReexameAbertoDto, 'texto' | 'respostas' | 'documentoComplementar'>
    >().toEqualTypeOf<never>();
  });
});
