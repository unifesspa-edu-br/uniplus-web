import {
  ResultadoDoDocumentoCodigo,
  type ConclusaoDoDocumentoDto,
  type PedidoDeReexameDto,
} from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import { conclusaoDaConsultaDoReexame } from './conclusao-da-consulta-do-reexame';
import {
  DOCUMENTO_AGUARDANDO_VERIFICACAO,
  DOCUMENTO_CONCLUIDO,
  DOCUMENTO_NAO_REEXAMINADO,
  reenviado,
  reexameAberto,
} from './reexame.testing';

const TEXTO = 'Continua ilegível.';
const DECISAO = {
  itemId: 'i1',
  resultado: ResultadoDoDocumentoCodigo.NAO_ACEITO,
  motivoId: 'ilegivel',
  texto: TEXTO,
  itensDoEdital: ['9.14'],
} as const;
const CONCLUSAO: ConclusaoDoDocumentoDto = {
  resultado: ResultadoDoDocumentoCodigo.NAO_ACEITO,
  motivo: { motivoDeDecisaoId: 'ilegivel', codigo: 'ILEGIVEL', descricao: 'Motivo ilegível' },
  texto: TEXTO,
  itensDoEdital: ['9.14'],
};

function pedido(itens: PedidoDeReexameDto['itens']): PedidoDeReexameDto {
  return { itens };
}

function concluido(conclusao: Partial<ConclusaoDoDocumentoDto> = {}) {
  return reenviado({
    situacaoDoReexame: DOCUMENTO_CONCLUIDO,
    conclusao: { ...CONCLUSAO, ...conclusao },
  });
}

describe('conclusão da consulta do reexame', () => {
  it('reconhece o envio quando a conclusão gravada é igual, sem espaços nas pontas', () => {
    const enviado = pedido([{ ...DECISAO, texto: `  ${TEXTO} ` }]);
    const reexame = reexameAberto({ itens: [concluido({ texto: TEXTO })] });

    expect(conclusaoDaConsultaDoReexame(enviado, reexame)).toBe('registrado');
  });

  it('reconhece o aceite com as datas gravadas', () => {
    const aceito = {
      itemId: 'i1',
      resultado: ResultadoDoDocumentoCodigo.ACEITO,
      motivoId: null,
      texto: null,
      itensDoEdital: [],
      dataDeEmissao: '2027-02-01',
      dataDeVencimento: '2028-02-01',
    };
    const reexame = reexameAberto({
      itens: [
        concluido({
          resultado: ResultadoDoDocumentoCodigo.ACEITO,
          motivo: null,
          texto: null,
          itensDoEdital: [],
          dataDeEmissao: '2027-02-01',
          dataDeVencimento: '2028-02-01',
        }),
      ],
    });

    expect(conclusaoDaConsultaDoReexame(pedido([aceito]), reexame)).toBe('registrado');
  });

  it('diz diferente quando texto, motivo, itens, data ou resultado mudaram', () => {
    const mudancas: ConclusaoDoDocumentoDto[] = [
      { ...CONCLUSAO, texto: 'Outro texto.' },
      { ...CONCLUSAO, motivo: { motivoDeDecisaoId: 'outro', codigo: 'X', descricao: 'Outro' } },
      { ...CONCLUSAO, itensDoEdital: [] },
      { ...CONCLUSAO, dataDeEmissao: '2027-03-01' },
      { ...CONCLUSAO, resultado: ResultadoDoDocumentoCodigo.ACEITO },
    ];
    for (const conclusao of mudancas) {
      const reexame = reexameAberto({ itens: [concluido(conclusao)] });
      expect(conclusaoDaConsultaDoReexame(pedido([DECISAO]), reexame)).toBe('diferente');
    }
  });

  it('diz não registrado quando os itens enviados seguem pendentes ou aguardando', () => {
    expect(
      conclusaoDaConsultaDoReexame(pedido([DECISAO]), reexameAberto({ itens: [reenviado()] })),
    ).toBe('nao-registrado');
    const aguardando = reenviado({
      situacaoDoReexame: DOCUMENTO_AGUARDANDO_VERIFICACAO,
      conclusao: null,
    });
    expect(
      conclusaoDaConsultaDoReexame(pedido([DECISAO]), reexameAberto({ itens: [aguardando] })),
    ).toBe('nao-registrado');
  });

  it('diz diferente com item ausente, sem conclusão, conjunto vazio ou envio misto', () => {
    const gravado = concluido();
    const pendente = reenviado();
    const semConclusao = reenviado({ situacaoDoReexame: DOCUMENTO_CONCLUIDO, conclusao: null });
    const naoReexaminado = reenviado({ situacaoDoReexame: DOCUMENTO_NAO_REEXAMINADO });

    expect(conclusaoDaConsultaDoReexame(pedido([DECISAO]), reexameAberto({ itens: [] }))).toBe(
      'diferente',
    );
    expect(
      conclusaoDaConsultaDoReexame(pedido([DECISAO]), reexameAberto({ itens: [semConclusao] })),
    ).toBe('diferente');
    expect(
      conclusaoDaConsultaDoReexame(pedido([DECISAO]), reexameAberto({ itens: [naoReexaminado] })),
    ).toBe('diferente');
    expect(
      conclusaoDaConsultaDoReexame(pedido([DECISAO]), reexameAberto({ itens: [pendente] })),
    ).toBe('nao-registrado');
    expect(conclusaoDaConsultaDoReexame(pedido(null), reexameAberto())).toBe('diferente');

    const dois = pedido([DECISAO, { ...DECISAO, itemId: 'i2', texto: 'Outro.' }]);
    expect(
      conclusaoDaConsultaDoReexame(
        dois,
        reexameAberto({
          itens: [
            gravado,
            reenviado({
              itemId: 'i2',
              situacaoDoReexame: DOCUMENTO_CONCLUIDO,
              conclusao: { ...CONCLUSAO, texto: 'Outro.' },
            }),
          ],
        }),
      ),
    ).toBe('registrado');
    expect(
      conclusaoDaConsultaDoReexame(
        dois,
        reexameAberto({ itens: [gravado, reenviado({ itemId: 'i2' })] }),
      ),
    ).toBe('diferente');
  });
});
