import { ErrorHandler } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TipoDeCampoCodigo } from '@uniplus/shared-data/selecao';

import { campoColetado, comCampoColetado } from '../formulario/inscricao-do-candidato.testing';
import {
  CenarioDaConvocacao,
  ENCERRADO,
  OUTRA_CONVOCACAO,
  PEDIDO,
  formularioAberto,
  recusaDaApi,
} from './convocacao.testing';
import { LeituraDaConvocacao } from './leitura-da-convocacao';

const SEM_RESPOSTA = 'O servidor não está respondendo no momento. Tente de novo em alguns minutos.';

describe('LeituraDaConvocacao', () => {
  let cenario: CenarioDaConvocacao;
  let leitura: LeituraDaConvocacao;
  const handleError = vi.fn();

  beforeEach(() => {
    handleError.mockReset();
    cenario = new CenarioDaConvocacao();
    TestBed.configureTestingModule({
      providers: [
        ...cenario.provedores(),
        LeituraDaConvocacao,
        { provide: ErrorHandler, useValue: { handleError } },
      ],
    });
    leitura = TestBed.inject(LeituraDaConvocacao);
  });

  afterEach(() => {
    cenario.conferirPedidos();
  });

  it('junta o formulário à convocação pedida, entre as várias da pessoa', () => {
    leitura.abrir({ ...PEDIDO, convocacaoId: OUTRA_CONVOCACAO.id });
    expect(leitura.estado()).toEqual({ tipo: 'carregando' });

    cenario.responder(formularioAberto(), OUTRA_CONVOCACAO.id);

    expect(leitura.carregada()?.convocacao).toEqual(OUTRA_CONVOCACAO);
    expect(leitura.carregada()?.dadosConhecidos).toEqual({
      MODALIDADE_CONVOCACAO: 'LB_EP',
      FAIXA_ETARIA: 56,
    });
    expect(leitura.formularios().map((f) => f.formulario.codigo)).toEqual(['HABILITACAO']);
    expect(leitura.formularios()[0].termosAceitos).toEqual(['VERACIDADE']);
  });

  it('a nova leitura cancela a anterior, que não chega à tela', () => {
    leitura.abrir(PEDIDO);
    const anterior = cenario.pedidoDoFormulario();
    const listaAnterior = cenario.pedidoDaLista();

    leitura.abrir({ ...PEDIDO, convocacaoId: OUTRA_CONVOCACAO.id });
    expect(anterior.cancelled).toBe(true);
    expect(listaAnterior.cancelled).toBe(true);

    cenario.responder(formularioAberto(), OUTRA_CONVOCACAO.id);
    expect(leitura.carregada()?.convocacao.id).toBe(OUTRA_CONVOCACAO.id);
  });

  it('o formulário que não existe para a pessoa não é falha a repetir', () => {
    leitura.abrir(PEDIDO);
    cenario.recusar(404, 'A convocação não pede este formulário.');

    expect(leitura.estado()).toEqual({
      tipo: 'inexistente',
      mensagem: 'A convocação não pede este formulário.',
    });
    expect(leitura.formularios()).toEqual([]);
  });

  it('o 404 sem o erro da API é falha, porque nada diz que a convocação não existe', () => {
    leitura.abrir(PEDIDO);
    cenario.pedidoDoFormulario().flush('<html></html>', { status: 404, statusText: 'Not Found' });
    cenario.pedidoDaLista().flush([]);

    expect(leitura.estado()).toEqual({ tipo: 'falha', mensagem: SEM_RESPOSTA });
  });

  it('a falha só na lista também impede a abertura, com o título da API', () => {
    leitura.abrir(PEDIDO);
    cenario.pedidoDoFormulario().flush(formularioAberto());
    cenario.pedidoDaLista().flush(...recusaDaApi(422, 'A inscrição foi cancelada.'));

    expect(leitura.estado()).toEqual({ tipo: 'falha', mensagem: 'A inscrição foi cancelada.' });
  });

  it('a lista sem a convocação aberta vira falha, e o erro registrado não leva dado da pessoa', () => {
    leitura.abrir(PEDIDO);
    cenario.pedidoDoFormulario().flush(formularioAberto());
    cenario.pedidoDaLista().flush([OUTRA_CONVOCACAO]);

    expect(leitura.estado()).toEqual({ tipo: 'falha', mensagem: SEM_RESPOSTA });
    expect(handleError).toHaveBeenCalledExactlyOnceWith(
      new Error('Não foi possível montar o formulário da convocação.'),
    );
  });

  it('a resposta que a tela não sabe montar vira falha, sem carregar para sempre', () => {
    leitura.abrir(PEDIDO);
    cenario.pedidoDoFormulario().flush({ eTag: '"1"' });
    cenario.pedidoDaLista().flush([{ id: PEDIDO.convocacaoId }]);

    expect(leitura.estado()).toEqual({ tipo: 'falha', mensagem: SEM_RESPOSTA });
    expect(handleError).toHaveBeenCalledExactlyOnceWith(
      new Error('Não foi possível montar o formulário da convocação.'),
    );
  });

  describe('o município que chegou sem nome', () => {
    const { formulario } = formularioAberto();
    const comMunicipio = {
      formulario: comCampoColetado(
        formulario,
        campoColetado('NATURALIDADE', 'Município de nascimento', TipoDeCampoCodigo.MUNICIPIO),
      ),
      respostas: { NATURALIDADE: '2927408' },
    };

    it('recebe o nome quando o formulário aparece', () => {
      leitura.abrir(PEDIDO);
      cenario.responder(formularioAberto(comMunicipio));

      expect(cenario.lerMunicipio).toHaveBeenCalledExactlyOnceWith('2927408');
    });

    it('não é consultado quando o formulário não aparece', () => {
      leitura.abrir(PEDIDO);
      cenario.responder(formularioAberto({ ...comMunicipio, resumo: ENCERRADO }));

      expect(cenario.lerMunicipio).not.toHaveBeenCalled();
    });
  });
});
