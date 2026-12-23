import type { ProblemValidationError } from '@uniplus/shared-core/http';
import { describe, expect, it } from 'vitest';
import type { ExigenciasDoFormulario } from './formulario-da-publicacao';
import {
  MENSAGEM_DA_PUBLICACAO_INCONCLUSIVA,
  distribuirRecusaDaPublicacao,
} from './recusa-da-publicacao';

const AVULSO: ExigenciasDoFormulario = {
  motivoDaCorrecao: false,
  atoCorrigido: false,
  tipoDoAto: true,
  confirmacaoDaPolitica: false,
  confirmacaoSemCalculo: false,
};

const GERAL = { code: 'Ato.Bloqueado', message: 'O processo não aceita novos atos.' };

function distribuir(errors?: ProblemValidationError[], status = 422, inconclusiva = false) {
  const problema = { status, errors, code: 'uniplus.selecao.ato_recusado', traceId: 'trace-1' };
  return distribuirRecusaDaPublicacao(problema, {
    motivo: 'Dados inválidos',
    exigencias: AVULSO,
    inconclusiva,
  });
}

describe('distribuirRecusaDaPublicacao', () => {
  it('põe a causa geral no resumo, sem o motivo, quando a API detalha as causas', () => {
    const recusa = distribuir([GERAL]);

    expect(recusa.mensagens).toEqual(['O processo não aceita novos atos.']);
    expect(recusa.dosCampos.size).toBe(0);
  });

  it('leva ao campo todas as causas dele e põe a geral repetida uma vez só', () => {
    const recusa = distribuir([
      { field: 'Numero', code: 'Numero.EmUso', message: 'O número já foi usado.' },
      GERAL,
      { field: 'Numero', code: 'Numero.Formato', message: 'Use o formato 00/0000.' },
      GERAL,
    ]);

    expect(recusa.dosCampos.get('numero')).toEqual([
      'O número já foi usado.',
      'Use o formato 00/0000.',
    ]);
    expect(recusa.mensagens).toEqual(['O processo não aceita novos atos.']);
  });

  it('o campo vazio da raiz não tem controle e vai ao resumo', () => {
    const recusa = distribuir([
      { field: '', code: 'Pedido.Invalido', message: 'O pedido está incompleto.' },
    ]);

    expect(recusa.mensagens).toContain('O pedido está incompleto.');
    expect(recusa.dosCampos.size).toBe(0);
  });

  it('leva ao controle a mensagem do campo que a tela tem', () => {
    const recusa = distribuir([
      { field: 'Assinante', code: 'maxlength', message: 'Assinante longo demais.' },
    ]);

    expect(recusa.dosCampos.get('assinante')).toEqual(['Assinante longo demais.']);
    expect(recusa.mensagens).toEqual([]);
  });

  it('põe no resumo a causa do campo que a tela não mostra no modo atual', () => {
    const recusa = distribuir([
      { field: 'MotivoDaCorrecao', code: 'Motivo.Longo', message: 'O motivo é longo demais.' },
    ]);

    expect(recusa.mensagens).toEqual(['O motivo é longo demais.']);
    expect(recusa.dosCampos.size).toBe(0);
  });

  it('mantém a causa de campo desconhecido e a geral, mesmo com o mesmo código e texto', () => {
    const recusa = distribuir([{ ...GERAL, field: 'Desconhecido' }, GERAL]);

    expect(recusa.mensagens).toEqual([GERAL.message, GERAL.message]);
  });

  it('mantém as causas iguais de campos diferentes que a tela não mostra', () => {
    const recusa = distribuir([
      { ...GERAL, field: 'Desconhecido' },
      { ...GERAL, field: 'OutroDesconhecido' },
    ]);

    expect(recusa.mensagens).toEqual([GERAL.message, GERAL.message]);
  });

  it('no 422 sem causas, o resumo traz só o motivo', () => {
    expect(distribuir(undefined).mensagens).toEqual(['Dados inválidos']);
  });

  it('no 409 com causas, o resumo traz só as causas, sem o motivo', () => {
    expect(distribuir([GERAL], 409).mensagens).toEqual([GERAL.message]);
  });

  it('no 409 sem causas, o resumo traz o motivo', () => {
    expect(distribuir(undefined, 409).mensagens).toEqual(['Dados inválidos']);
  });

  it('na resposta perdida, acrescenta o aviso de que não se sabe se publicou', () => {
    expect(distribuir(undefined, 0, true).mensagens).toEqual([
      'Dados inválidos',
      MENSAGEM_DA_PUBLICACAO_INCONCLUSIVA,
    ]);
  });

  it('na falha do servidor (5xx) ignora a causa de campo e mantém o motivo genérico', () => {
    const causa = { field: 'Numero', code: 'Numero.EmUso', message: 'O número já foi usado.' };

    const recusa = distribuir([causa], 503);

    expect(recusa.dosCampos.size).toBe(0);
    expect(recusa.mensagens).toEqual(['Dados inválidos']);
  });
});
