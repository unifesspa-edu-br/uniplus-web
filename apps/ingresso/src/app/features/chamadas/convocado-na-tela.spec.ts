import { describe, expect, it } from 'vitest';

import { convocadoNaTela } from './convocado-na-tela';
import { CONVOCADO, LB_PPI, LB_Q } from './convocados-da-proposta.testing';

describe('convocadoNaTela', () => {
  it('escreve a nota com vírgula e as modalidades por extenso', () => {
    const linha = convocadoNaTela(CONVOCADO);

    expect(linha.nota).toBe('800,50');
    expect(linha.concorre).toEqual([
      'AC — Ampla concorrência',
      'LB_PPI — Pretos, pardos e indígenas',
    ]);
    expect(linha.convocacao).toBe('LB_PPI — Pretos, pardos e indígenas');
    expect(linha.vagaDeOrigem).toBeNull();
  });

  it('só mostra a modalidade de origem quando a vaga foi remanejada', () => {
    expect(convocadoNaTela({ ...CONVOCADO, modalidadeDaVaga: LB_Q }).vagaDeOrigem).toBe(
      'LB_Q — Quilombolas',
    );
    expect(convocadoNaTela({ ...CONVOCADO, modalidadeDaVaga: LB_PPI }).vagaDeOrigem).toBeNull();
  });

  it.each([
    [true, 'Solicitou'],
    [false, 'Não solicitou'],
    [undefined, null],
  ])('com o pedido do FADA %s, diz %s', (solicitouFada, texto) => {
    expect(convocadoNaTela({ ...CONVOCADO, solicitouFada }).fada).toBe(texto);
  });

  it('não inventa nome nem CPF que a API não enviou', () => {
    const linha = convocadoNaTela({ ...CONVOCADO, nome: undefined, cpfMascarado: undefined });

    expect(linha.nome).toBeNull();
    expect(linha.cpf).toBeNull();
  });
});
