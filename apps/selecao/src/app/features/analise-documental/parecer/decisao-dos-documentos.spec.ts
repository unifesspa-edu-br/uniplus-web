import {
  type PedidoDeParecerDto,
  SituacaoDaEntregaCodigo,
  SituacaoDoCadastroCodigo,
} from '@uniplus/shared-data/selecao';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ConfirmacaoDeSaida } from '../../processo-seletivo/wizard/shared/saida-com-ato-digitado.guard';
import { IDENTIDADE, RENDA, item } from '../cadastro/cadastro.testing';
import { cadastroDaPessoa } from '../cadastro/dados-da-pessoa.testing';
import { AVISO_DE_VINCULO_NAO_VERIFICADO } from '../cadastro/documento-do-cadastro';
import { PARECER, ParecerNaTela, cadastroAberto } from './parecer.testing';

describe('decisão dos documentos', () => {
  let tela: ParecerNaTela;

  beforeEach(() => {
    tela = new ParecerNaTela();
  });

  afterEach(() => tela.desmontar());

  const grupos = () => tela.titulos('sel-documentos-por-situacao h3');
  const pessoas = () => tela.titulos('sel-documentos-por-situacao h4');

  it('começa com todos em ainda não analisados, agrupados por pessoa, com os títulos', async () => {
    await tela.abrir();

    expect(grupos()).toEqual(['Ainda não analisados (2)', 'Aceitos (0)', 'Não aceitos (0)']);
    expect(pessoas()).toEqual(['Documentos do cadastro', 'Integrante 1']);
  });

  it('o documento decidido passa ao grupo, o foco fica na opção e a decisão pode mudar', async () => {
    await tela.abrir();
    const opcao = tela.opcao('Comprovante de renda', 'Aceito');

    await tela.decidir('Comprovante de renda', 'Aceito');

    expect(grupos()).toEqual(['Ainda não analisados (1)', 'Aceitos (1)', 'Não aceitos (0)']);
    expect(document.activeElement).toBe(opcao);
    expect(tela.texto()).toContain('Comprovante de renda: grupo Aceitos.');
    await tela.decidir('Comprovante de renda', 'Não aceito');
    expect(grupos()).toEqual(['Ainda não analisados (1)', 'Aceitos (0)', 'Não aceitos (1)']);
    expect(document.activeElement).toBe(tela.opcao('Comprovante de renda', 'Não aceito'));
  });

  it('o que foi digitado continua no documento que muda de lugar', async () => {
    await tela.abrir();
    await tela.naoAceitar('Documento de identidade', 'Falta o verso.');

    await tela.decidir('Comprovante de renda', 'Aceito');

    const texto = tela.documento('Documento de identidade').querySelector('textarea');
    expect(texto?.value).toBe('Falta o verso.');
  });

  it('só o documento não aceito pede motivo desfavorável, texto e itens do edital', async () => {
    await tela.abrir();
    const cartao = () => tela.documento('Comprovante de renda');

    await tela.decidir('Comprovante de renda', 'Aceito');
    expect(cartao().querySelector('textarea')).toBeNull();

    await tela.decidir('Comprovante de renda', 'Não aceito');
    const opcoes = Array.from(cartao().querySelectorAll('option'), (o) => o.textContent?.trim());
    expect(opcoes).toEqual(['Escolha o motivo', 'Motivo ilegivel']);
    expect(cartao().querySelector('textarea')).not.toBeNull();
    expect(cartao().querySelector('ui-campo-de-etiquetas')).not.toBeNull();
  });

  it('o aceite só é pedido com todos aceitos', async () => {
    await tela.abrir();
    await tela.decidir('Comprovante de renda', 'Aceito');
    expect(tela.todos('sel-bloco-do-aceite')).toHaveLength(0);

    await tela.decidir('Documento de identidade', 'Aceito');
    expect(tela.todos('sel-bloco-do-aceite')).toHaveLength(1);

    await tela.decidir('Documento de identidade', 'Não aceito');
    expect(tela.todos('sel-bloco-do-aceite')).toHaveLength(0);
  });

  it('antes do envio diz só quantos faltam decidir, sem calcular o resultado', async () => {
    await tela.abrir();
    expect(tela.texto()).toContain('Falta decidir 2 documentos.');

    await tela.decidir('Comprovante de renda', 'Aceito');
    expect(tela.texto()).toContain('Falta decidir 1 documento.');

    await tela.decidir('Documento de identidade', 'Aceito');
    expect(tela.texto()).not.toContain('Falta decidir');
    expect(tela.texto()).not.toMatch(/deferida/i);
  });

  it('não conta documentos não pedidos entre os que faltam decidir', async () => {
    await tela.abrir(cadastroDaPessoa());

    expect(tela.texto()).toContain('Falta decidir 2 documentos.');
    expect(grupos()).toEqual(['Ainda não analisados (2)', 'Aceitos (0)', 'Não aceitos (0)']);
  });

  it('o obrigatório não entregue aparece como não apresentado, e quem avalia decide', async () => {
    const naoEntregue = item({
      situacao: { codigo: SituacaoDaEntregaCodigo.NAO_ENTREGUE, rotulo: 'Não entregue' },
      arquivos: undefined,
    });
    await tela.abrir(cadastroAberto({ itens: [naoEntregue] }));

    const cartao = tela.documento('Comprovante de renda');
    expect(cartao.textContent).toContain('Situação da entrega: Não apresentado');
    expect(tela.opcao('Comprovante de renda', 'Aceito').checked).toBe(false);
    expect(tela.opcao('Comprovante de renda', 'Não aceito').checked).toBe(false);
  });

  it.each([
    [SituacaoDaEntregaCodigo.ENTREGUE, 'Entregue', 'Entregue (documento facultativo)'],
    [
      SituacaoDaEntregaCodigo.NAO_ENTREGUE,
      'Não entregue',
      'Não apresentado (documento facultativo)',
    ],
  ])('no cartão de decisão, o facultativo %s é dito', async (codigo, rotulo, esperado) => {
    const facultativo = item({ obrigatoria: false, situacao: { codigo, rotulo } });

    await tela.abrir(cadastroAberto({ itens: [facultativo] }));

    const cartao = tela.documento('Comprovante de renda');
    expect(cartao.textContent).toContain(`Situação da entrega: ${esperado}`);
  });

  it('não limita a quantidade de itens do edital de um documento', async () => {
    const itens = Array.from({ length: 25 }, (_, indice) => `9.${indice}`);
    await tela.abrir();
    await tela.naoAceitar('Comprovante de renda', 'Falta o verso.');
    const campo = tela
      .documento('Comprovante de renda')
      .querySelector('ui-campo-de-etiquetas input') as HTMLInputElement;
    await tela.escrever(campo, itens.join(';'));
    campo.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    await tela.decidir('Documento de identidade', 'Aceito');

    await tela.registrar();

    const corpo = tela.pedidoDoParecer().request.body as PedidoDeParecerDto;
    expect(corpo.itens.flatMap(({ itensDoEdital }) => itensDoEdital ?? [])).toEqual(itens);
  });

  it('o documento sem acesso não se decide e impede o registro, com o motivo escrito', async () => {
    const semAcesso = item({
      situacao: {
        codigo: SituacaoDaEntregaCodigo.ENTREGUE_SEM_ACESSO,
        rotulo: 'Entregue, sem acesso',
      },
      arquivos: undefined,
    });
    await tela.abrir(cadastroAberto({ itens: [semAcesso, IDENTIDADE] }));

    const cartao = tela.documento('Comprovante de renda');
    expect(cartao.textContent).toContain('Entregue, sem acesso');
    expect(cartao.querySelectorAll('input[type="radio"]')).toHaveLength(0);
    const botao = tela.botao('Registrar parecer');
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(tela.motivoDo(botao)).toContain('Você não tem acesso a um dos documentos.');
    botao.click();
    tela.http.expectNone(() => true);
  });

  it('o vínculo não verificado é avisado e não impede decidir o documento', async () => {
    await tela.abrir(cadastroAberto({ itens: [item({ vinculoNaoVerificado: true })] }));

    const documento = tela.documento('Comprovante de renda');
    expect(documento.textContent).toContain(AVISO_DE_VINCULO_NAO_VERIFICADO);
    expect(documento.querySelectorAll('input[type="radio"]:not(:disabled)')).not.toHaveLength(0);
  });

  it('a exigência sem documento a decidir aparece à parte, sem opções de decisão', async () => {
    const facultativa = item({
      itemId: undefined,
      exigencia: { id: 'x3', nome: 'Laudo' },
      obrigatoria: false,
      situacao: { codigo: SituacaoDaEntregaCodigo.NAO_ENTREGUE, rotulo: 'Não entregue' },
      arquivos: undefined,
    });
    await tela.abrir(cadastroAberto({ itens: [RENDA, facultativa] }));

    expect(grupos()[0]).toBe('Ainda não analisados (1)');
    expect(tela.texto()).toContain('Exigências sem documento a decidir');
    expect(tela.documento('Laudo').querySelectorAll('input')).toHaveLength(0);
  });

  it('o documento só para conferir aparece à parte e não impede o parecer, mesmo sem acesso', async () => {
    const foto = item({
      itemId: undefined,
      soParaConferir: true,
      exigencia: { id: 'x4', nome: 'Foto' },
      situacao: {
        codigo: SituacaoDaEntregaCodigo.ENTREGUE_SEM_ACESSO,
        rotulo: 'Entregue, sem acesso',
      },
      arquivos: undefined,
    });
    await tela.abrir(cadastroAberto({ itens: [RENDA, foto] }));

    expect(grupos()[0]).toBe('Ainda não analisados (1)');
    expect(tela.texto()).toContain('Só para conferir');
    expect(tela.texto()).not.toContain('Exigências sem documento a decidir');
    expect(tela.documento('Foto').querySelectorAll('input')).toHaveLength(0);
    expect(tela.botao('Registrar parecer').getAttribute('aria-disabled')).toBeNull();
  });

  it('a lista de conferência liga cada opção ao texto do item e some quando não há', async () => {
    await tela.abrir(
      cadastroAberto({ itensDeConferencia: [{ chave: 'legivel', texto: 'Arquivo legível' }] }),
    );

    const grupo = tela.um('sel-lista-de-conferencia fieldset');
    expect(grupo.querySelector('legend')?.textContent?.trim()).toBe('Arquivo legível');
    expect(
      Array.from(grupo.querySelectorAll('label'), (rotulo) => rotulo.textContent?.trim()),
    ).toEqual(['Atendido', 'Não atendido', 'Não se aplica']);
    expect(tela.texto()).not.toContain('Análise sem lista de conferência.');
  });

  it('sem lista de conferência, avisa sem título nem itens e envia o parecer sem marcações', async () => {
    await tela.abrir();

    expect(tela.texto()).toContain('Análise sem lista de conferência.');
    expect(tela.texto()).not.toContain('Lista de conferência');
    expect(tela.todos('sel-lista-de-conferencia')).toHaveLength(0);
    await tela.aceitarTudo();
    await tela.registrar();

    const corpo = tela.pedidoDoParecer().request.body as PedidoDeParecerDto;
    expect(corpo.marcacoes).toEqual([]);
  });

  it('enquanto o cadastro carrega, o aviso de análise sem lista não aparece', async () => {
    await tela.assentar();

    expect(tela.texto()).toContain('Carregando o cadastro');
    expect(tela.texto()).not.toContain('Análise sem lista de conferência.');
    await tela.responder(cadastroAberto());
    expect(tela.texto()).toContain('Análise sem lista de conferência.');
  });

  it('no parecer registrado sem lista de conferência, a tela não avisa', async () => {
    await tela.abrir(
      cadastroAberto({
        situacao: SituacaoDoCadastroCodigo.CONCLUIDA,
        atribuidaAMim: false,
        parecerVigente: { ...PARECER, marcacoes: [] },
        itensDeConferencia: [],
      }),
    );

    expect(tela.texto()).toContain('Parecer registrado');
    expect(tela.texto()).not.toContain('Lista de conferência');
    expect(tela.texto()).not.toContain('Análise sem lista de conferência.');
  });

  const campoDosItens = () =>
    tela
      .documento('Comprovante de renda')
      .querySelector<HTMLInputElement>('ui-campo-de-etiquetas input') as HTMLInputElement;

  it('o item do edital ainda não incluído faz a saída perguntar antes', async () => {
    const confirmar = vi
      .spyOn(TestBed.inject(ConfirmacaoDeSaida), 'confirmar')
      .mockReturnValue(false);
    await tela.abrir();
    await tela.decidir('Comprovante de renda', 'Não aceito');

    await tela.escrever(campoDosItens(), '9.14');

    expect(tela.fixture.componentInstance.confirmarSaida()).toBe(false);
    expect(confirmar).toHaveBeenCalledOnce();
  });

  it('o item recusado continua no campo depois de aceitar e voltar atrás', async () => {
    await tela.abrir();
    await tela.decidir('Comprovante de renda', 'Não aceito');
    await tela.escrever(campoDosItens(), 'item comprido demais para a lista');

    await tela.decidir('Comprovante de renda', 'Aceito');
    await tela.decidir('Comprovante de renda', 'Não aceito');

    expect(campoDosItens().value).toBe('item comprido demais para a lista');
    expect(campoDosItens().getAttribute('aria-invalid')).toBe('true');
  });
});
