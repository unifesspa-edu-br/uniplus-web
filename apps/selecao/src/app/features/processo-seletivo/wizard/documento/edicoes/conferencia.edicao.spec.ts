import { describe, expect, it } from 'vitest';
import { OperadorDaCondicao } from '@uniplus/shared-data/selecao';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { reservasComAsChavesDe } from '../chaves-tomadas';
import {
  alterarItemDeConferencia,
  definirEtapaProdutoraDaConferencia,
  definirFaseProdutoraDaConferencia,
  incluirItemDeConferencia,
  reordenarItemDeConferencia,
  retirarItemDeConferencia,
} from './conferencia.edicao';

const etapa = {
  chave: 'conferencia',
  nome: 'Conferência',
  bancas: [{ chave: 'banca', tipoBancaCodigo: 'TIPO' }],
};
const documento: DocumentoDaConfiguracao = {
  formato: 'uniplus.selecao.configuracao',
  versaoFormato: 1,
  etapas: [etapa],
};

describe('edição da conferência', () => {
  it('troca a produtora e preserva os demais campos', () => {
    const etapaComCampo = { ...etapa, campoFuturo: 'preservado' };
    const comFase = definirFaseProdutoraDaConferencia(etapaComCampo, 'fase');
    const comEtapa = definirEtapaProdutoraDaConferencia(comFase, 'etapa');
    expect(comEtapa).toMatchObject({ etapaProdutoraChave: 'etapa', campoFuturo: 'preservado' });
    expect(comEtapa.faseProdutoraChave).toBeUndefined();
    expect(definirEtapaProdutoraDaConferencia(comEtapa, undefined)).toEqual(etapaComCampo);
  });

  it('reserva chaves, altera condições e conserva a ordem', () => {
    const banca = etapa.bancas[0];
    const reservas = { original: documento, criadas: [] as readonly string[] };
    const primeira = incluirItemDeConferencia(documento, banca, 'Documento', reservas);
    const comPrimeira = { ...documento, etapas: [{ ...etapa, bancas: [primeira] }] };
    const atualizadas = reservasComAsChavesDe(reservas, comPrimeira);
    const chave = primeira.itensDeConferencia?.[0].chave ?? '';
    const retirada = retirarItemDeConferencia(primeira, chave);
    const segunda = incluirItemDeConferencia(documento, retirada, 'Documento', atualizadas);
    expect(segunda.itensDeConferencia?.[0].chave).not.toBe(chave);
    const terceira = incluirItemDeConferencia(documento, segunda, 'Outro', atualizadas);
    const outra = terceira.itensDeConferencia?.[1].chave ?? '';
    const condicoes = [
      [
        {
          codigoDoDado: 'DADO',
          operador: OperadorDaCondicao.IGUAL,
          valor: true,
        },
      ],
    ];
    const alterada = alterarItemDeConferencia(terceira, outra, { condicoes });
    expect(reordenarItemDeConferencia(alterada, outra, 0).itensDeConferencia).toEqual([
      { chave: outra, texto: 'Outro', condicoes },
      segunda.itensDeConferencia?.[0],
    ]);
  });
  it('preserva os três estados das condições ao editar o texto de um item', () => {
    const condicao = {
      codigoDoDado: 'DADO',
      operador: OperadorDaCondicao.IGUAL,
      valor: true,
    };
    const itens = [
      { chave: 'omitida', texto: 'Antes' },
      { chave: 'vazia', texto: 'Antes', condicoes: [] },
      { chave: 'preenchida', texto: 'Antes', condicoes: [[condicao]] },
    ];
    const banca = { ...etapa.bancas[0], itensDeConferencia: itens };
    for (const item of itens) {
      const resultado = alterarItemDeConferencia(banca, item.chave, { texto: 'Depois' });
      expect(resultado.itensDeConferencia?.find((atual) => atual.chave === item.chave)).toEqual({
        ...item,
        texto: 'Depois',
      });
    }
  });
});
