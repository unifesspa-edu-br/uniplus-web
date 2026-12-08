import { SituacaoDaAprovacaoCodigo } from '@uniplus/shared-data/configuracao';
import {
  ClassificacaoDeProtecaoCodigo,
  HipoteseLegalTratamentoCodigo,
} from '@uniplus/shared-data/configuracao';
import { codigoComRotulo } from '@uniplus/shared-testing/contrato';
import { DecidirProtecaoDoCatalogoRequestDecisao } from '@uniplus/shared-data/configuracao';
import { describe, expect, it } from 'vitest';
import type { AprovacaoDaProtecaoDto, AtoDaProtecaoDto } from '@uniplus/shared-data/configuracao';
import { justificativaDaSituacao } from './justificativa-da-situacao';

const APROVADA: AprovacaoDaProtecaoDto = {
  situacao: { codigo: SituacaoDaAprovacaoCodigo.APROVADA, rotulo: 'Aprovada' },
  ciclo: 2,
  solicitadaEm: null,
  decididaEm: null,
  classificacaoRecomendada: null,
  justificativa: null,
  aceitaEm: null,
  manifestadaEm: null,
  manifestacaoDesfavoravel: false,
  manifestacoesNoCiclo: 0,
};

const aprovacao = (ciclo: number, justificativa: string | null): AtoDaProtecaoDto => ({
  ato: DecidirProtecaoDoCatalogoRequestDecisao.APROVACAO,
  instante: '2026-11-10T12:00:00Z',
  atorNome: 'Betina Neves',
  classificacaoProtecao: codigoComRotulo(ClassificacaoDeProtecaoCodigo.PESSOAL, 'Pessoal'),
  hipoteseLegal: codigoComRotulo(
    HipoteseLegalTratamentoCodigo.EXECUCAO_POLITICAS_PUBLICAS,
    'Execução de políticas públicas',
  ),
  finalidadeTratamento: 'Conferir o laudo.',
  classificacaoRecomendada: null,
  justificativa,
  ciclo,
  dianteDeManifestacaoDesfavoravel: justificativa !== null,
});

describe('justificativa da situação do item', () => {
  it('na aprovação, lê o ato de aprovação mais recente do ciclo atual', () => {
    const atos = [aprovacao(1, 'Do ciclo anterior.'), aprovacao(2, 'A pessoal basta.')];

    expect(justificativaDaSituacao(APROVADA, atos)).toBe('A pessoal basta.');
  });

  it('na aprovação sem ato do ciclo, não há justificativa', () => {
    expect(justificativaDaSituacao(APROVADA, [aprovacao(1, 'Do ciclo anterior.')])).toBeNull();
  });

  it('no ajuste e na devolução, vale a justificativa da própria aprovação', () => {
    const devolvida = {
      ...APROVADA,
      situacao: { codigo: SituacaoDaAprovacaoCodigo.DEVOLVIDA, rotulo: 'Devolvida' },
      justificativa: 'Falta a base.',
    };

    expect(justificativaDaSituacao(devolvida, [aprovacao(2, 'Ignorada.')])).toBe('Falta a base.');
  });
});
