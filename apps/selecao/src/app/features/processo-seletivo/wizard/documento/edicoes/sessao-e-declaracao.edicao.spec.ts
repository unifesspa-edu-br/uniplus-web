import { FormaDaSessaoDaBanca } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';
import { bancaParaDocumento, bancaParaModelo } from '../adaptadores/banca.adaptador';
import {
  definirFormaDaSessao,
  definirDataDeLiberacao,
  dataDeLiberacaoParaEdicao,
} from './sessao-e-declaracao.edicao';

const banca = { chave: 'banca', tipoBancaCodigo: 'TIPO', futuro: 7 };

function bancaComSessaoEDeclaracao() {
  return {
    ...banca,
    formaDaSessao: {
      forma: FormaDaSessaoDaBanca.PRESENCIAL,
      local: 'Sala',
    },
    declaracaoDeParticipacao: { liberacao: { data: '2027-01-12T13:30:00Z' } },
  };
}

function sessaoPresencial() {
  return definirFormaDaSessao(banca, {
    forma: FormaDaSessaoDaBanca.PRESENCIAL,
    local: 'Sala',
    enderecoInstitucional: 'antigo',
  });
}

describe('sessao e declaracao', () => {
  it('preserva os campos e as ausencias na ida e volta', () => {
    const atual = bancaComSessaoEDeclaracao();
    expect(bancaParaDocumento(atual, bancaParaModelo(atual))).toEqual(atual);
    expect(bancaParaDocumento(banca, bancaParaModelo(banca))).toEqual(banca);
    const modelo = bancaParaModelo(banca);
    expect(
      bancaParaDocumento(banca, {
        ...modelo,
        formaDaSessao: atual.formaDaSessao,
        declaracaoDeParticipacao: atual.declaracaoDeParticipacao,
      }),
    ).toEqual(atual);
  });
  it('troca a forma e retira o dado anterior', () => {
    const presencial = sessaoPresencial();
    const remota = definirFormaDaSessao(presencial, {
      forma: FormaDaSessaoDaBanca.VIDEOCONFERENCIA,
      local: 'Sala',
      enderecoInstitucional: 'endereco',
    });
    expect(remota.formaDaSessao).toEqual({
      forma: FormaDaSessaoDaBanca.VIDEOCONFERENCIA,
      enderecoInstitucional: 'endereco',
    });
    expect(
      definirFormaDaSessao(remota, {
        forma: FormaDaSessaoDaBanca.PRESENCIAL,
        local: 'Sala',
      }),
    ).toEqual(presencial);
  });
  it('converte a data institucional e permite retirar a declaracao', () => {
    const editada = definirDataDeLiberacao(banca, '2027-01-12T10:30');
    expect(editada.declaracaoDeParticipacao?.liberacao?.data).toBe('2027-01-12T13:30:00Z');
    expect(dataDeLiberacaoParaEdicao(editada)).toBe('2027-01-12T10:30');
    expect(definirDataDeLiberacao(editada, '')).toEqual(banca);
    expect(definirDataDeLiberacao(banca, '')).toEqual(banca);
  });
  it('preserva os demais dados ao alterar a data e aceita o mesmo instante', () => {
    const atual = {
      ...banca,
      declaracaoDeParticipacao: {
        futuro: 1,
        liberacao: { data: '2027-01-12T13:30:00.000Z', outro: 2 },
      },
    };
    expect(definirDataDeLiberacao(atual, '2027-01-12T10:30')).toEqual(atual);
    expect(definirDataDeLiberacao(atual, '2027-01-12T11:30').declaracaoDeParticipacao).toEqual({
      futuro: 1,
      liberacao: { data: '2027-01-12T14:30:00Z', outro: 2 },
    });
    expect(definirDataDeLiberacao(atual, 'invalida')).toEqual(atual);
  });
});
