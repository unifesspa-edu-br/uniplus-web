import { SituacaoDaConcessaoNaRevisaoCodigo } from '@uniplus/shared-data/autorizacao';
import { describe, expect, it } from 'vitest';
import { orientacaoDaPropria } from './janela/rotulos-da-janela';
import { TEXTOS_DA_CONTENCAO } from './versoes/textos-da-contencao';

/** Os textos que dizem quem decide seguem a ADR-0162: decide o Representante do controlador. */
const TEXTOS = [
  ...Object.values(TEXTOS_DA_CONTENCAO).flatMap((t) => Object.values(t).map(String)),
  ...Object.values(
    orientacaoDaPropria(SituacaoDaConcessaoNaRevisaoCodigo.AGUARDANDO_PROTECAO_DE_DADOS),
  ),
];

describe('papéis nos textos de versões, revisão e reclassificação', () => {
  it('nenhum texto atribui decisão ao Encarregado de dados', () => {
    expect(TEXTOS.filter((texto) => /encarregad/i.test(texto))).toEqual([]);
  });

  it('nenhum texto diz que a proteção de dados decide', () => {
    expect(TEXTOS.filter((texto) => /a proteção de dados decide/i.test(texto))).toEqual([]);
  });

  it('a concessão própria na etapa protegida aguarda outro Representante do controlador', () => {
    expect(
      orientacaoDaPropria(SituacaoDaConcessaoNaRevisaoCodigo.AGUARDANDO_PROTECAO_DE_DADOS),
    ).toEqual({
      titulo: 'Na etapa de proteção de dados: outro Representante do controlador decide',
      dica: 'Concessões em que você é a pessoa beneficiada aguardam a decisão de outro Representante do controlador.',
      legenda: 'Concessões suas que aguardam outro Representante do controlador',
    });
  });
});
