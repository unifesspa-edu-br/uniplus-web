import { describe, expect, it } from 'vitest';
import type { PedidosDeReenvioDto } from '@uniplus/shared-data/selecao';

import { ABERTO, comEnvio, CONVOCACAO } from '../convocacao.testing';
import { avisoDaConferencia, conferenciaNaTela } from './conferencia-na-tela';
import {
  CONVOCACAO_DOS_PEDIDOS,
  EXPLICACAO,
  TEXTO_DO_PARECER,
  umaConferencia,
  umParecer,
  umPedido,
} from './pedidos-de-reenvio.testing';

const PRORROGADO = '2027-02-06T02:59:00Z';
const PRORROGACAO = 'O prazo de Habilitação agora termina em 05/02/2027, 23:59, horário de Belém.';
const ENVIADA = { ...CONVOCACAO, formularios: [comEnvio(ABERTO)] };

const montar = (resposta: PedidosDeReenvioDto) =>
  conferenciaNaTela(CONVOCACAO_DOS_PEDIDOS, resposta, ENVIADA);

describe('conferenciaNaTela', () => {
  it('junta os pedidos, os pareceres e o prazo do formulário enviado', () => {
    const tela = montar(umaConferencia([umPedido()], [umParecer()]));

    expect(tela.formularios.map((f) => f.codigo)).toEqual(['HABILITACAO']);
    expect(tela.pareceres.map((p) => p.etapa)).toEqual(['Pré-análise documental']);
    expect(tela.prazos.map((p) => p.codigo)).toEqual(['HABILITACAO']);
  });
});

describe('avisoDaConferencia', () => {
  const antes = montar(umaConferencia([umPedido()]));

  it('não anuncia o que não mudou', () => {
    expect(avisoDaConferencia(antes, montar(umaConferencia([umPedido()])))).toBe('');
  });

  it('anuncia de uma vez o prazo e o parecer, sem o texto de quem avaliou', () => {
    const prorrogado = umPedido({ fimDoPrazo: PRORROGADO });

    const aviso = avisoDaConferencia(antes, montar(umaConferencia([prorrogado], [umParecer()])));

    expect(aviso).toBe(`${PRORROGACAO} O parecer preliminar foi atualizado.`);
    expect(aviso).not.toContain(EXPLICACAO);
    expect(aviso).not.toContain(TEXTO_DO_PARECER);
  });
});
