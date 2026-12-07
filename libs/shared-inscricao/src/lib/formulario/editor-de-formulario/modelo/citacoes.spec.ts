import { describe, expect, it } from 'vitest';

import type { DocumentoExigidoDoFormulario } from '../../editor-de-documentos-exigidos/documentos-exigidos';
import {
  dadosCitadosPeloConteudo,
  dadosCitaveisPeloItem,
  dadosQueExigemResposta,
} from './citacoes';
import { conteudo, exibidoQuando, item, secao } from './conteudos-de-exemplo.testing';

const documento = {
  faseCodigo: 'INSCRICAO',
  tipoDocumentoCodigo: 'COMPROVANTE',
  obrigatorio: true,
  quando: null,
  consequenciaDoDescumprimento: null,
  basesLegais: null,
};

const grupoDeDocumentos = (documentos: DocumentoExigidoDoFormulario[]) => ({
  quantidadeMinima: 1,
  indeferimento: null,
  documentos,
});

describe('citações entre campos', () => {
  it('as condições do item citam só os campos anteriores e os pressupostos, nunca o próprio', () => {
    const atual = conteudo({
      paginas: [secao('S1', 0)],
      pressupostos: ['P'],
      itens: [item('A', 0, 'S1'), item('B', 1, 'S1'), item('C', 2, 'S1')],
    });

    expect([...dadosCitaveisPeloItem(atual, 'B')].sort()).toEqual(['A', 'P']);
  });

  it('o campo citado por negação ou com impedimento precisa de resposta; o citado por igualdade não', () => {
    const atual = conteudo({
      itens: [
        item('X', 0, 'S1', {
          regras: {
            exibicao: [
              [
                { dado: 'NEGADO', operador: 'NENHUM_DE', valor: ['A'] },
                { dado: 'IGUAL', operador: 'IGUAL', valor: true },
              ],
            ],
          },
        }),
        item('IMPEDIDO', 1, 'S1', { regras: { impedimento: { quando: null, mensagem: null } } }),
      ],
    });

    expect([...dadosQueExigemResposta(atual)].sort()).toEqual(['IMPEDIDO', 'NEGADO']);
  });
});

describe('citações em documentos exigidos', () => {
  it.each(['NENHUM_DE', 'DIFERENTE'])(
    'exige resposta para o campo citado por %s em documento de grupo',
    (operador) => {
      const atual = conteudo({
        gruposDeDocumentos: [
          grupoDeDocumentos([{ ...documento, quando: exibidoQuando('CAMPO', operador) }]),
        ],
      });
      expect(dadosQueExigemResposta(atual)).toEqual(new Set(['CAMPO']));
    },
  );

  it('exige resposta para o campo citado por negação em documento avulso', () => {
    const atual = conteudo({
      documentosExigidos: [{ ...documento, quando: exibidoQuando('AVULSO', 'DIFERENTE') }],
    });
    expect(dadosQueExigemResposta(atual)).toEqual(new Set(['AVULSO']));
  });

  it('exige resposta para os campos citados por negação em documentos avulso e de grupo', () => {
    const atual = conteudo({
      documentosExigidos: [{ ...documento, quando: exibidoQuando('AVULSO', 'DIFERENTE') }],
      gruposDeDocumentos: [
        grupoDeDocumentos([{ ...documento, quando: exibidoQuando('GRUPO', 'NENHUM_DE') }]),
      ],
    });
    expect(dadosQueExigemResposta(atual)).toEqual(new Set(['AVULSO', 'GRUPO']));
  });

  it('não exige resposta para o campo citado por igualdade em documento de grupo', () => {
    const atual = conteudo({
      gruposDeDocumentos: [grupoDeDocumentos([{ ...documento, quando: exibidoQuando('CAMPO') }])],
    });
    expect(dadosQueExigemResposta(atual)).toEqual(new Set());
  });

  it('não exige resposta para o campo usado por opção em documento de grupo', () => {
    const atual = conteudo({
      gruposDeDocumentos: [
        grupoDeDocumentos([{ ...documento, porOpcao: { dadoCodigo: 'CAMPO', exceto: [] } }]),
      ],
    });
    expect(dadosQueExigemResposta(atual)).toEqual(new Set());
  });

  it('inclui o campo citado pela condição de documento de grupo entre os dados citados', () => {
    const atual = conteudo({
      gruposDeDocumentos: [grupoDeDocumentos([{ ...documento, quando: exibidoQuando('CAMPO') }])],
    });
    expect(dadosCitadosPeloConteudo(atual)).toEqual(new Set(['CAMPO']));
  });
});
