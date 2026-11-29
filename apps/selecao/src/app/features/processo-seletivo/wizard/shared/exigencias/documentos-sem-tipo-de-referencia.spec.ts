import { describe, expect, it } from 'vitest';

import type { PrazoDeEmissao, ValidadeDoDocumento } from '../../processo-seletivo.models';
import {
  MENSAGEM_REFERENCIA_SEM_TIPO,
  recusasDaReferenciaSemTipo,
} from './documentos-sem-tipo-de-referencia';
import { exigencia, rascunho } from './exigencias.testing';

const SEM_TIPO = { tipo: null, data: null, faseCodigo: null, faseIdLido: null };
const COM_TIPO = { ...SEM_TIPO, tipo: 'FIM_DAS_INSCRICOES' };
const prazo = (referencia: PrazoDeEmissao['referencia']): PrazoDeEmissao => ({
  escolha: 'COM_PRAZO',
  valor: 3,
  unidade: 'DIAS',
  referencia,
  efeitoForaDoPrazo: 'RECUSAR_DOCUMENTO',
});
const validade = (referencia: ValidadeDoDocumento['referencia']): ValidadeDoDocumento => ({
  escolha: 'EXIGE_DOCUMENTO_VALIDO',
  referencia,
  efeitoDoVencimento: 'RECUSAR_DOCUMENTO',
});

describe('data de referência sem tipo', () => {
  it('aponta o campo do tipo no prazo e na validade, cada um no seu documento', () => {
    const documentos = rascunho(
      exigencia({ prazoDeEmissao: prazo(SEM_TIPO), validade: validade(COM_TIPO) }),
      exigencia({ prazoDeEmissao: prazo(COM_TIPO), validade: validade(SEM_TIPO) }),
    );
    const recusas = recusasDaReferenciaSemTipo(documentos);
    expect(recusas.map((recusa) => recusa.campo)).toEqual([
      'documento.requisitos.prazoDeEmissao.referencia.tipo',
      'documento.requisitos.validade.referencia.tipo',
    ]);
    expect(new Set(recusas.map((recusa) => recusa.identificadorDaRegra)).size).toBe(2);
    expect(recusas.every((recusa) => recusa.mensagem === MENSAGEM_REFERENCIA_SEM_TIPO)).toBe(true);
    expect(recusas.every((recusa) => recusa.codigo === 'uniplus.validacao.obrigatorio')).toBe(true);
  });

  it('soma as duas recusas do mesmo documento', () => {
    const documentos = rascunho(
      exigencia({ prazoDeEmissao: prazo(SEM_TIPO), validade: validade(SEM_TIPO) }),
    );
    expect(recusasDaReferenciaSemTipo(documentos)).toHaveLength(2);
  });

  it('não aponta referência com tipo nem critério sem referência', () => {
    const documentos = rascunho(
      exigencia({ prazoDeEmissao: prazo(COM_TIPO), validade: validade(null) }),
      exigencia({ prazoDeEmissao: null, validade: null }),
    );
    expect(recusasDaReferenciaSemTipo(documentos)).toEqual([]);
  });
});
