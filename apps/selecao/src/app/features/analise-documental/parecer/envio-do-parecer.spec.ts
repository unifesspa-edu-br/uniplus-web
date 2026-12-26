import {
  RespostaDaConferenciaCodigo,
  ResultadoDoDocumentoCodigo,
  SituacaoDoCadastroCodigo,
} from '@uniplus/shared-data/selecao';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ConfirmacaoDeSaida } from '../../processo-seletivo/wizard/shared/saida-com-ato-digitado.guard';
import { IDENTIDADE, RENDA, item } from '../cadastro/cadastro.testing';
import { ParecerNaTela, cadastroAberto } from './parecer.testing';

const REGISTRADO = {
  avaliacaoId: 'a1',
  parecerId: 'r1',
  numero: 1,
  registradoEm: '2027-02-05T12:00:00Z',
  situacao: SituacaoDoCadastroCodigo.CONCLUIDA,
};
const CRIADO = { status: 201, statusText: 'Created' };

describe('envio do parecer', () => {
  let tela: ParecerNaTela;

  beforeEach(() => {
    tela = new ParecerNaTela();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    tela.desmontar();
  });

  it('sem todos decididos não envia, aponta cada documento e leva o foco ao primeiro', async () => {
    await tela.abrir();

    await tela.registrar();

    tela.http.expectNone(() => true);
    for (const titulo of ['Comprovante de renda', 'Documento de identidade']) {
      expect(tela.documento(titulo).textContent).toContain(
        'Decida se o documento é aceito ou não aceito.',
      );
    }
    expect(document.activeElement).toBe(tela.opcao('Comprovante de renda', 'Aceito'));
  });

  it('no não aceito cobra motivo e texto; na conferência, uma resposta por item', async () => {
    await tela.abrir(
      cadastroAberto({ itensDeConferencia: [{ chave: 'legivel', texto: 'Arquivo legível' }] }),
    );
    await tela.decidir('Comprovante de renda', 'Não aceito');
    await tela.decidir('Documento de identidade', 'Aceito');

    await tela.registrar();

    const cartao = tela.documento('Comprovante de renda').textContent;
    expect(cartao).toContain('Escolha o motivo.');
    expect(cartao).toContain('Escreva o texto.');
    expect(tela.um('sel-lista-de-conferencia').textContent).toContain(
      'Marque uma resposta para este item.',
    );
  });

  it('com todos aceitos cobra o motivo favorável e a justificativa', async () => {
    await tela.abrir();
    await tela.decidir('Comprovante de renda', 'Aceito');
    await tela.decidir('Documento de identidade', 'Aceito');

    await tela.registrar();

    const bloco = tela.um('sel-bloco-do-aceite').textContent;
    expect(bloco).toContain('Escolha o motivo.');
    expect(bloco).toContain('Escreva a justificativa do aceite.');
    tela.http.expectNone(() => true);
  });

  it('recusa na tela o texto acima de 2.000 caracteres e mais de 20 itens do edital', async () => {
    await tela.abrir();
    await tela.naoAceitar('Comprovante de renda', 'a'.repeat(2001));
    const campo = tela
      .documento('Comprovante de renda')
      .querySelector('ui-campo-de-etiquetas input');
    const itens = Array.from({ length: 21 }, (_, indice) => `9.${indice}`).join(';');
    await tela.escrever(campo as HTMLInputElement, itens);
    campo?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    await tela.decidir('Documento de identidade', 'Aceito');

    await tela.registrar();

    const cartao = tela.documento('Comprovante de renda').textContent;
    expect(cartao).toContain('O texto pode ter no máximo 2.000 caracteres.');
    expect(cartao).toContain('Informe no máximo 20 itens do edital por documento.');
    tela.http.expectNone(() => true);
  });

  it('manda todos os itens na ordem, com If-Match e chave, sem motivo no aceito', async () => {
    await tela.abrir(
      cadastroAberto({ itensDeConferencia: [{ chave: 'legivel', texto: 'Arquivo legível' }] }),
    );
    await tela.decidir('Documento de identidade', 'Aceito');
    await tela.naoAceitar('Comprovante de renda', '  Falta o verso.  ');
    tela.um<HTMLInputElement>('sel-lista-de-conferencia input[type="radio"]').click();
    await tela.assentar();

    await tela.registrar();

    const pedido = tela.pedidoDoParecer();
    expect(pedido.request.headers.get('If-Match')).toBe('"1"');
    expect(pedido.request.headers.get('Idempotency-Key')).toBeTruthy();
    expect(pedido.request.body).toEqual({
      motivoFavoravelId: null,
      textoDoAceite: null,
      itens: [
        {
          itemId: 'i1',
          resultado: ResultadoDoDocumentoCodigo.NAO_ACEITO,
          motivoId: 'ilegivel',
          texto: 'Falta o verso.',
          itensDoEdital: [],
        },
        {
          itemId: 'i2',
          resultado: ResultadoDoDocumentoCodigo.ACEITO,
          motivoId: null,
          texto: null,
          itensDoEdital: [],
        },
      ],
      marcacoes: [{ chave: 'legivel', resposta: RespostaDaConferenciaCodigo.ATENDIDO }],
    });
    pedido.flush(REGISTRADO, CRIADO);
    await tela.assentar();
    await tela.responder(cadastroAberto({ situacao: SituacaoDoCadastroCodigo.CONCLUIDA }));
    expect(tela.texto()).toContain('Parecer registrado.');
  });

  it('um envio por vez, com o botão indisponível e o motivo escrito', async () => {
    await tela.abrir();
    await tela.aceitarTudo();
    await tela.registrar();

    const botao = tela.botao('Registrar parecer');
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(tela.motivoDo(botao)).toBe('Aguarde o registro do parecer terminar.');
    botao.click();
    tela.pedidoDoParecer().flush(REGISTRADO, CRIADO);
    await tela.assentar();
    await tela.responder(cadastroAberto({ situacao: SituacaoDoCadastroCodigo.CONCLUIDA }));
  });

  it('na queda de rede trava o preenchimento e repete o mesmo pedido com a mesma chave', async () => {
    await tela.abrir();
    await tela.aceitarTudo();
    await tela.registrar();
    const primeiro = tela.pedidoDoParecer();
    primeiro.error(new ProgressEvent('error'));
    await tela.assentar();

    expect(tela.texto()).toContain('não sabemos se o parecer foi registrado');
    expect(tela.opcao('Comprovante de renda', 'Aceito').disabled).toBe(true);
    await tela.clicar('Repetir envio');

    expect(tela.botao('Repetir envio').getAttribute('aria-busy')).toBe('true');
    expect(tela.texto()).toContain('não sabemos se o parecer foi registrado');
    const repetido = tela.pedidoDoParecer();
    expect(repetido.request.body).toEqual(primeiro.request.body);
    expect(repetido.request.headers.get('Idempotency-Key')).toBe(
      primeiro.request.headers.get('Idempotency-Key'),
    );
    repetido.flush(REGISTRADO, CRIADO);
    await tela.assentar();
    await tela.responder(cadastroAberto({ situacao: SituacaoDoCadastroCodigo.CONCLUIDA }));
  });

  it('mostra todas as recusas, cada uma no seu campo, e no resumo as sem campo', async () => {
    await tela.abrir(
      cadastroAberto({ itensDeConferencia: [{ chave: 'legivel', texto: 'Arquivo legível' }] }),
    );
    await tela.naoAceitar('Comprovante de renda');
    await tela.decidir('Documento de identidade', 'Aceito');
    tela.um<HTMLInputElement>('sel-lista-de-conferencia input[type="radio"]').click();
    await tela.assentar();
    await tela.registrar();

    await tela.recusar(tela.pedidoDoParecer(), 422, {
      errors: [
        { field: 'itens[0].motivoId', code: 'c.motivo', message: 'Motivo não disponível.' },
        { field: 'itens[0].texto', code: 'c.formato', message: 'Caractere não aceito.' },
        {
          field: 'itens',
          code: 'uniplus.selecao.parecer_da_banca.item_sem_decisao',
          message: 'Falta decidir um documento.',
          identificadores: [{ lista: 'itens', identificador: 'i2' }],
        },
        {
          field: 'marcacoes',
          code: 'uniplus.selecao.conferencia_da_banca.item_sem_marcacao',
          message: 'Falta marcar um item.',
          identificadores: [{ lista: 'marcacoes', identificador: 'legivel' }],
        },
        { field: 'itens[9].itemId', code: 'c.desconhecido', message: 'Documento desconhecido.' },
        { code: 'c.geral', message: 'Recusa sem campo.' },
      ],
    });

    const renda = tela.documento('Comprovante de renda').textContent;
    expect(renda).toContain('Motivo não disponível.');
    expect(renda).toContain('Caractere não aceito.');
    expect(tela.documento('Documento de identidade').textContent).toContain(
      'Falta decidir um documento.',
    );
    expect(tela.um('sel-lista-de-conferencia').textContent).toContain('Falta marcar um item.');
    const resumo = tela.um('[data-recusa-geral]').textContent;
    expect(resumo).toContain('Documento desconhecido.');
    expect(resumo).toContain('Recusa sem campo.');
    expect(resumo).not.toContain('Motivo não disponível.');
    expect(document.activeElement?.getAttribute('aria-invalid')).toBe('true');
  });

  it('a recusa de um item do edital diz qual foi, no campo dos itens', async () => {
    await tela.abrir();
    await tela.naoAceitar('Comprovante de renda');
    const campo = tela
      .documento('Comprovante de renda')
      .querySelector('ui-campo-de-etiquetas input');
    await tela.escrever(campo as HTMLInputElement, '9.14');
    campo?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    await tela.decidir('Documento de identidade', 'Aceito');
    await tela.registrar();

    await tela.recusar(tela.pedidoDoParecer(), 422, {
      errors: [{ field: 'itens[0].itensDoEdital[0]', code: 'c.rep', message: 'Item repetido.' }],
    });

    const etiquetas = tela.documento('Comprovante de renda').querySelector('ui-campo-de-etiquetas');
    expect(etiquetas?.textContent).toContain('9.14: Item repetido.');
  });

  it('no 412 relê, reaplica o digitado item a item e avisa o que saiu e o que entrou', async () => {
    await tela.abrir();
    await tela.naoAceitar('Comprovante de renda', 'Falta o verso.');
    await tela.naoAceitar('Documento de identidade', 'Foto ilegível.');
    await tela.registrar();

    await tela.recusar(tela.pedidoDoParecer(), 412, {
      code: 'uniplus.selecao.avaliacao.precondicao_falhou',
    });
    const novo = item({ itemId: 'i3', exigencia: { id: 'x3', nome: 'Certidão' } });
    await tela.responder(cadastroAberto({ itens: [RENDA, novo] }), '"2"');

    const aviso = tela.texto();
    expect(aviso).toContain('O cadastro mudou enquanto você o analisava');
    expect(aviso).toContain('Passaram a fazer parte: Certidão.');
    expect(aviso).toContain('Saiu do cadastro: Documento de identidade, Integrante 1.');
    expect(aviso).toContain('Foto ilegível.');
    expect(tela.documento('Comprovante de renda').querySelector('textarea')?.value).toBe(
      'Falta o verso.',
    );
    expect(tela.opcao('Certidão', 'Aceito').checked).toBe(false);
    await tela.decidir('Certidão', 'Aceito');
    await tela.registrar();
    const segundo = tela.pedidoDoParecer();
    expect(segundo.request.headers.get('If-Match')).toBe('"2"');
    segundo.flush(REGISTRADO, CRIADO);
    await tela.assentar();
    await tela.responder(cadastroAberto({ situacao: SituacaoDoCadastroCodigo.CONCLUIDA }));
  });

  const DA_API = 'O cadastro está com outra pessoa.';
  it.each([
    ['nao_atribuida_a_voce', DA_API],
    ['resultado_publicado', 'O resultado foi publicado, e este cadastro não recebe'],
  ])('no 409 %s tira os dados e conserva só o texto digitado', async (codigo, esperado) => {
    await tela.abrir();
    await tela.naoAceitar('Comprovante de renda', 'Falta o verso.');
    await tela.decidir('Documento de identidade', 'Aceito');
    await tela.registrar();

    await tela.recusar(tela.pedidoDoParecer(), 409, {
      code: `uniplus.selecao.avaliacao.${codigo}`,
      detail: DA_API,
    });

    expect(tela.texto()).toContain(esperado);
    expect(tela.texto()).toContain('Falta o verso.');
    expect(tela.texto()).not.toContain('Comprovante de renda');
    expect(tela.texto()).not.toContain('Ampla concorrência');
    expect(tela.todos('article, input, textarea, select')).toHaveLength(0);
  });

  it('retirado pela recusa de um arquivo, o texto digitado continua à vista', async () => {
    const aba = { opener: window, location: { href: '' }, close: vi.fn() };
    vi.spyOn(window, 'open').mockReturnValue(aba as unknown as Window);
    await tela.abrir();
    await tela.naoAceitar('Comprovante de renda', 'Falta o verso.');
    await tela.clicar('Abrir Arquivo 1 de Comprovante de renda (abre em nova aba)');

    await tela.recusar(
      tela.http.expectOne((pedido) => pedido.url.endsWith('/acesso')),
      404,
      {
        code: 'uniplus.selecao.avaliacao.nao_encontrada',
      },
    );

    expect(tela.um('sel-texto-nao-registrado').textContent).toContain('Falta o verso.');
    expect(tela.todos('article, input, textarea, select')).toHaveLength(0);
  });

  it.each([
    [false, false],
    [true, true],
  ])('sem texto digitado sai sem perguntar; com texto, pergunta (%s)', async (digita, pergunta) => {
    const confirmar = vi
      .spyOn(TestBed.inject(ConfirmacaoDeSaida), 'confirmar')
      .mockReturnValue(false);
    await tela.abrir();
    if (digita) await tela.naoAceitar('Comprovante de renda');
    const evento = new Event('beforeunload', { cancelable: true });

    const saiu = tela.fixture.componentInstance.confirmarSaida();
    window.dispatchEvent(evento);

    expect(saiu).toBe(!pergunta);
    expect(confirmar).toHaveBeenCalledTimes(pergunta ? 1 : 0);
    expect(evento.defaultPrevented).toBe(pergunta);
  });

  it('não grava nada no armazenamento do navegador', async () => {
    const gravar = vi.spyOn(Storage.prototype, 'setItem');
    await tela.abrir(cadastroAberto({ itens: [RENDA, IDENTIDADE] }));
    await tela.naoAceitar('Comprovante de renda');

    expect(gravar).not.toHaveBeenCalled();
  });

  it.each([
    [{ podeRegistrarParecer: undefined }, 'O registro do parecer ainda não está disponível.'],
    [
      {
        podeRegistrarParecer: false,
        impedimentosDoParecer: [{ codigo: 'x', mensagem: 'Não há envio.', itemId: 'i1' }],
      },
      'Comprovante de renda: Não há envio.',
    ],
  ])('o registro impedido mostra o motivo e não envia', async (parcial, motivoEscrito) => {
    await tela.abrir(cadastroAberto(parcial));

    const botao = tela.botao('Registrar parecer');
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(tela.motivoDo(botao)).toContain(motivoEscrito);
    botao.click();
    tela.http.expectNone(() => true);
  });

  it('relido como concluído, o texto digitado continua à vista', async () => {
    await tela.abrir();
    await tela.naoAceitar('Comprovante de renda', 'Falta o verso.');
    await tela.decidir('Documento de identidade', 'Aceito');
    await tela.registrar();

    await tela.recusar(tela.pedidoDoParecer(), 412, {
      code: 'uniplus.selecao.avaliacao.precondicao_falhou',
    });
    await tela.responder(cadastroAberto({ situacao: SituacaoDoCadastroCodigo.CONCLUIDA }), '"2"');

    expect(tela.um('sel-texto-nao-registrado').textContent).toContain('Falta o verso.');
  });

  it('a legenda da decisão diz de qual pessoa é o documento', async () => {
    await tela.abrir();

    const legenda = tela.documento('Documento de identidade').querySelector('legend');

    expect(legenda?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Decisão sobre Documento de identidade , Integrante 1',
    );
  });

  it('com o envio da convocação em andamento, mostra o detalhe e mantém o digitado', async () => {
    const detalhe = 'A análise pode começar em 05/02/2027.';
    await tela.abrir();
    await tela.naoAceitar('Comprovante de renda', 'Falta o verso.');
    await tela.decidir('Documento de identidade', 'Aceito');
    await tela.registrar();

    await tela.recusar(tela.pedidoDoParecer(), 409, {
      code: 'uniplus.selecao.avaliacao.envio_em_andamento',
      title: 'O período de envio ainda não terminou',
      detail: detalhe,
    });
    await tela.responder(cadastroAberto());

    expect(tela.texto()).toContain(detalhe);
    expect(tela.documento('Comprovante de renda').querySelector('textarea')?.value).toBe(
      'Falta o verso.',
    );
  });
});
