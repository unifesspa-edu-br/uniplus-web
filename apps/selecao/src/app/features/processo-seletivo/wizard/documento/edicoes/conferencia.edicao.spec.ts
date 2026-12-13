import { describe, expect, it } from 'vitest';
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

  it('reserva chaves, altera modalidades e conserva a ordem', () => {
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
    const alterada = alterarItemDeConferencia(terceira, outra, {
      modalidadesDaConvocacao: ['A', 'A'],
    });
    expect(reordenarItemDeConferencia(alterada, outra, 0).itensDeConferencia).toEqual([
      { chave: outra, texto: 'Outro', modalidadesDaConvocacao: ['A'] },
      segunda.itensDeConferencia?.[0],
    ]);
  });
});
