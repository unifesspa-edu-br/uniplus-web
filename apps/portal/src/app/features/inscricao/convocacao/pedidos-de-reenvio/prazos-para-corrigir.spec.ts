import { describe, expect, it } from 'vitest';

import { ABERTO, comEnvio, ENCERRADO } from '../convocacao.testing';
import { CONVOCACAO_DOS_PEDIDOS, FIM_POR_EXTENSO as FIM } from './pedidos-de-reenvio.testing';
import { prazosParaCorrigir } from './prazos-para-corrigir';

describe('prazosParaCorrigir', () => {
  const de = (...resumos: Parameters<typeof prazosParaCorrigir>[1]) =>
    prazosParaCorrigir(CONVOCACAO_DOS_PEDIDOS, resumos);

  it('não fala do formulário que não foi enviado nesta convocação', () => {
    expect(de(ABERTO, ENCERRADO)).toEqual([]);
  });

  it('distingue formulários de mesmo título pela ordem em que a convocação os lista', () => {
    const outro = { ...comEnvio(ABERTO), codigo: 'OUTRO' };

    expect(de(ABERTO, outro).map((p) => [p.codigo, p.frase, p.link?.nome])).toEqual([
      [
        'OUTRO',
        `Habilitação 2: você pode corrigir e enviar de novo até ${FIM}.`,
        'Abrir o formulário: Habilitação 2',
      ],
    ]);
  });

  it('com o envio recusado sem motivo, não manda corrigir nem enviar', () => {
    expect(de({ ...comEnvio(ABERTO), aceitaEnvio: false }).map((p) => p.frase)).toEqual([
      'Habilitação: Agora não é possível enviar este formulário.',
    ]);
  });

  it('não inventa prazo quando a API não informa o fim', () => {
    expect(de({ ...comEnvio(ABERTO), fimDoEnvio: null })).toEqual([]);
  });
});
