import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { aparelhoNoFuso } from '@uniplus/shared-testing';
import { ABERTO, ENCERRADO, NAO_ABERTO, comEnvio } from './convocacao.testing';
import { situacaoDoEnvio } from './situacao-do-envio';

const DE_3 = '03/02/2027, 09:00, horário de Belém';
const ATE_4 = '04/02/2027, 18:00, horário de Belém';
const ENVIO = '03/02/2027, 10:22, horário de Belém';

describe.each(['Asia/Tokyo', 'America/Los_Angeles'])(
  'situacaoDoEnvio, com o aparelho em %s',
  (fusoDoAparelho) => {
    beforeEach(() => {
      aparelhoNoFuso(fusoDoAparelho);
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('o aparelho está mesmo em outro fuso', () => {
      expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(fusoDoAparelho);
    });

    it('não aberto: diz quando abre e quando termina, sem o formulário', () => {
      expect(situacaoDoEnvio(NAO_ABERTO)).toEqual({
        variante: 'info',
        titulo: 'O prazo de envio ainda não começou',
        texto: `Você poderá preencher este formulário a partir de ${DE_3}. O prazo termina em ${ATE_4}.`,
        mostraFormulario: false,
      });
    });

    it('aberto: diz até quando vai e mostra o formulário', () => {
      expect(situacaoDoEnvio(ABERTO)).toEqual({
        variante: 'info',
        titulo: 'O prazo de envio está aberto',
        texto: `O prazo termina em ${ATE_4}.`,
        mostraFormulario: true,
      });
    });

    it('enviado com o prazo aberto: diz o que vale e mantém o formulário', () => {
      expect(situacaoDoEnvio(comEnvio(ABERTO))).toEqual({
        variante: 'success',
        titulo: 'Formulário enviado',
        texto: `Enviado em ${ENVIO}. O prazo termina em ${ATE_4}. Vale o que você enviou: uma mudança feita aqui só passa a valer depois de um novo envio.`,
        mostraFormulario: true,
      });
    });

    it('encerrado e enviado: diz que as respostas não mudam mais, sem o formulário', () => {
      expect(situacaoDoEnvio(comEnvio(ENCERRADO))).toEqual({
        variante: 'success',
        titulo: 'Formulário enviado',
        texto: `Enviado em ${ENVIO}. O prazo de envio terminou em ${ATE_4}. Vale o que você enviou, e não é mais possível alterar as respostas.`,
        mostraFormulario: false,
      });
    });

    it('encerrado sem envio: diz que não foi enviado, sem o formulário', () => {
      expect(situacaoDoEnvio(ENCERRADO)).toEqual({
        variante: 'warning',
        titulo: 'O prazo terminou e o formulário não foi enviado',
        texto: `O prazo de envio desta convocação terminou em ${ATE_4}. Não é mais possível preencher nem enviar este formulário.`,
        mostraFormulario: false,
      });
    });
  },
);

describe('situacaoDoEnvio: o que a API informa', () => {
  it.each([
    ['sem início', { inicioDoEnvio: null }],
    ['sem fim', { fimDoEnvio: null }],
    ['sem início e sem fim', { inicioDoEnvio: null, fimDoEnvio: null }],
  ])('o prazo %s ainda não foi definido, e nenhuma data é prometida', (_, datas) => {
    const situacao = situacaoDoEnvio({ ...NAO_ABERTO, ...datas });

    expect(situacao.titulo).toBe('O prazo de envio ainda não foi definido');
    expect(situacao.texto).toBe(
      'Você poderá preencher este formulário quando o prazo de envio começar.',
    );
    expect(situacao.mostraFormulario).toBe(false);
  });

  it('a data que falta tira só a frase dela', () => {
    const situacao = situacaoDoEnvio({ ...comEnvio(ENCERRADO), enviadoEm: null, fimDoEnvio: null });

    expect(situacao.texto).toBe(
      'Vale o que você enviou, e não é mais possível alterar as respostas.',
    );
  });

  it.each([
    ['com o prazo ainda por começar', NAO_ABERTO],
    ['com o prazo aberto', ABERTO],
    ['com o prazo encerrado', ENCERRADO],
  ])(
    'enviado em outra convocação, %s: diz que não há novo envio, sem o formulário',
    (_, resumo) => {
      const situacao = situacaoDoEnvio({ ...resumo, jaEnviado: true });

      expect(situacao.titulo).toBe('Formulário enviado em outra convocação');
      expect(situacao.mostraFormulario).toBe(false);
    },
  );

  it('encerrado com documento mudado depois do envio: diz que a mudança não vale', () => {
    const mudado = { ...comEnvio(ENCERRADO), alteracaoNaoEnviada: true };

    expect(situacaoDoEnvio(mudado).texto).toContain(
      'Os documentos que você acrescentou ou retirou depois do envio não foram enviados e não valem.',
    );
  });
});
