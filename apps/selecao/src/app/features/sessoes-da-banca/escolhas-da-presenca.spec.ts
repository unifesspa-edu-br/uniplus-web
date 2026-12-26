import type { ParticipanteDaSessaoDto, PresencaNaSessaoDto } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import {
  escolhasIniciais,
  exigeJustificativa,
  pendenciasDaPresenca,
  quantidadeDeFaltas,
  registrosDoPedido,
  type EscolhaDaPresenca,
} from './escolhas-da-presenca';

const presente: PresencaNaSessaoDto = {
  situacao: { codigo: 'PRESENTE' as PresencaNaSessaoDto['situacao']['codigo'], rotulo: 'Presente' },
  registradaEm: '2027-02-04T12:15:00Z',
  corrigida: false,
};
const falta: PresencaNaSessaoDto = {
  ...presente,
  situacao: { codigo: 'FALTA' as PresencaNaSessaoDto['situacao']['codigo'], rotulo: 'Falta' },
  motivo: { id: 'm1', descricao: 'Ausência' },
};
const participantes: ParticipanteDaSessaoDto[] = [
  { participacaoId: 'p1', convocacaoId: 'c1', numeroInscricao: '1', presenca: presente },
  { participacaoId: 'p2', convocacaoId: 'c2', numeroInscricao: '2', presenca: falta },
  { participacaoId: 'p3', convocacaoId: 'c3', numeroInscricao: '3' },
];

describe('escolhas de presença', () => {
  it('inicia com os registros atuais e sem escolha para quem não tem registro', () => {
    expect(escolhasIniciais(participantes)).toEqual([
      { participacaoId: 'p1', situacao: 'PRESENTE', motivoId: null },
      { participacaoId: 'p2', situacao: 'FALTA', motivoId: 'm1' },
      { participacaoId: 'p3', situacao: null, motivoId: null },
    ]);
  });

  it('envia apenas escolhas novas ou alteradas e omite motivo na presença', () => {
    const escolhas: EscolhaDaPresenca[] = [
      { participacaoId: 'p1', situacao: 'PRESENTE', motivoId: null },
      { participacaoId: 'p2', situacao: 'FALTA', motivoId: 'm2' },
      { participacaoId: 'p3', situacao: 'PRESENTE', motivoId: 'm1' },
    ];
    expect(registrosDoPedido(escolhas, participantes)).toEqual([
      { participacaoId: 'p2', situacao: 'FALTA', motivoId: 'm2' },
      { participacaoId: 'p3', situacao: 'PRESENTE' },
    ]);
  });

  it('identifica correção, conta faltas e reúne as pendências', () => {
    const escolhas: EscolhaDaPresenca[] = [
      { participacaoId: 'p1', situacao: 'FALTA', motivoId: null },
      { participacaoId: 'p2', situacao: null, motivoId: null },
      { participacaoId: 'p3', situacao: 'FALTA', motivoId: 'm1' },
    ];
    const registros = registrosDoPedido(escolhas, participantes);
    expect(exigeJustificativa(registros, participantes)).toBe(true);
    expect(quantidadeDeFaltas(registros)).toBe(2);
    expect(pendenciasDaPresenca(registros, true, '  ')).toEqual({
      faltaSemMotivo: true,
      nadaAEnviar: false,
      justificativaVazia: true,
    });
    expect(pendenciasDaPresenca([], false, '')).toEqual({
      faltaSemMotivo: false,
      nadaAEnviar: true,
      justificativaVazia: false,
    });
    expect(exigeJustificativa(registros.slice(1), participantes)).toBe(false);
    expect(pendenciasDaPresenca(registros.slice(1), true, 'Correção')).toEqual({
      faltaSemMotivo: false,
      nadaAEnviar: false,
      justificativaVazia: false,
    });
  });
});
