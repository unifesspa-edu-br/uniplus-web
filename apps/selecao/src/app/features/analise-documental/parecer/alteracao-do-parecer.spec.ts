import { TestBed } from '@angular/core/testing';
import {
  type CadastroAbertoDto,
  type ParecerVigenteDto,
  SituacaoDoCadastroCodigo,
  ResultadoDaAnaliseCodigo,
  RespostaDaConferenciaCodigo,
  ResultadoDoDocumentoCodigo,
} from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ConfirmacaoDeSaida } from '../../processo-seletivo/wizard/shared/saida-com-ato-digitado.guard';
import { IDENTIDADE, RENDA } from '../cadastro/cadastro.testing';
import { ParecerNaTela, PARECER, cadastroAberto } from './parecer.testing';

const CRIADO = { status: 201, statusText: 'Created' };

const COM_PARECER = cadastroAberto({
  situacao: SituacaoDoCadastroCodigo.CONCLUIDA,
  parecerVigente: PARECER,
  itensDeConferencia: [
    {
      chave: 'legivel',
      texto: 'Arquivo legível',
      resposta: RespostaDaConferenciaCodigo.NAO_ATENDIDO,
    },
  ],
});

const ACEITE: ParecerVigenteDto = {
  ...PARECER,
  resultado: ResultadoDaAnaliseCodigo.DEFERIDA,
  motivoFavoravelId: 'favoravel',
  textoDoAceite: 'Tudo comprovado.',
  itens: [
    { itemId: 'i1', resultado: ResultadoDoDocumentoCodigo.ACEITO, itensDoEdital: [] },
    { itemId: 'i2', resultado: ResultadoDoDocumentoCodigo.ACEITO, itensDoEdital: [] },
  ],
  marcacoes: [],
};

describe('alteração do parecer registrado', () => {
  let tela: ParecerNaTela;

  beforeEach(() => {
    tela = new ParecerNaTela();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    tela.desmontar();
  });

  const textoDe = (titulo: string) =>
    tela.documento(titulo).querySelector('textarea') as HTMLTextAreaElement;
  const motivoDe = (titulo: string) =>
    tela.documento(titulo).querySelector('select') as HTMLSelectElement;
  const confirmacao = () =>
    vi.spyOn(TestBed.inject(ConfirmacaoDeSaida), 'confirmar').mockReturnValue(false);

  function esperarPreenchido(): void {
    expect(tela.opcao('Comprovante de renda', 'Não aceito').checked).toBe(true);
    expect(tela.opcao('Documento de identidade', 'Aceito').checked).toBe(true);
    expect(motivoDe('Comprovante de renda').value).toBe('ilegivel');
    expect(textoDe('Comprovante de renda').value).toBe('Falta o verso.');
    expect(tela.documento('Comprovante de renda').textContent).toContain('9.14');
    expect(
      tela.um<HTMLInputElement>('sel-lista-de-conferencia input[value="NAO_ATENDIDO"]').checked,
    ).toBe(true);
  }

  it.each<[string, Partial<CadastroAbertoDto>]>([
    ['concluído que ainda aceita parecer', {}],
    ['de volta à análise', { situacao: SituacaoDoCadastroCodigo.EM_ANALISE }],
  ])('no cadastro %s o formulário abre com o parecer vigente', async (_caso, parcial) => {
    const confirmar = confirmacao();

    await tela.abrir({ ...COM_PARECER, ...parcial });

    esperarPreenchido();
    const registrado = tela.um('sel-parecer-registrado');
    expect(registrado.textContent).toContain('Indeferida');
    expect(registrado.querySelectorAll('article, sel-decisao-registrada')).toHaveLength(0);
    expect(tela.texto()).toContain('Um novo registro substitui o anterior');
    expect(tela.fixture.componentInstance.confirmarSaida()).toBe(true);
    expect(confirmar).not.toHaveBeenCalled();
  });

  it('abre com o motivo e a justificativa do aceite', async () => {
    await tela.abrir(
      cadastroAberto({ situacao: SituacaoDoCadastroCodigo.CONCLUIDA, parecerVigente: ACEITE }),
    );

    const bloco = tela.um('sel-bloco-do-aceite');
    expect(bloco.querySelector('select')?.value).toBe('favoravel');
    expect(bloco.querySelector('textarea')?.value).toBe('Tudo comprovado.');
  });

  it('registra o parecer novo com o que foi alterado e o que foi mantido', async () => {
    await tela.abrir(COM_PARECER);
    await tela.escrever(textoDe('Comprovante de renda'), 'Falta a assinatura.');

    await tela.registrar();

    const pedido = tela.pedidoDoParecer();
    expect(pedido.request.body).toMatchObject({
      itens: [
        {
          itemId: 'i1',
          resultado: ResultadoDoDocumentoCodigo.NAO_ACEITO,
          motivoId: 'ilegivel',
          texto: 'Falta a assinatura.',
          itensDoEdital: ['9.14'],
        },
        { itemId: 'i2', resultado: ResultadoDoDocumentoCodigo.ACEITO },
      ],
      marcacoes: [{ chave: 'legivel', resposta: RespostaDaConferenciaCodigo.NAO_ATENDIDO }],
    });
    pedido.flush({}, CRIADO);
    await tela.assentar();
    await tela.responder(cadastroAberto({ situacao: SituacaoDoCadastroCodigo.CONCLUIDA }));
  });

  it('depois de registrar, reabre com o registrado e sai sem perguntar', async () => {
    const confirmar = confirmacao();
    await tela.abrir();
    await tela.naoAceitar('Comprovante de renda', 'Falta o verso.');
    await tela.decidir('Documento de identidade', 'Aceito');
    await tela.registrar();
    tela.pedidoDoParecer().flush({}, CRIADO);
    await tela.assentar();
    await tela.responder(
      cadastroAberto({ situacao: SituacaoDoCadastroCodigo.CONCLUIDA, parecerVigente: PARECER }),
      '"2"',
    );

    expect(textoDe('Comprovante de renda').value).toBe('Falta o verso.');
    expect(tela.fixture.componentInstance.confirmarSaida()).toBe(true);
    expect(confirmar).not.toHaveBeenCalled();
  });

  it('quando a API já não aceita parecer, o registrado fica só em leitura', async () => {
    await tela.abrir({ ...COM_PARECER, podeRegistrarParecer: false });

    expect(tela.todos('sel-formulario-do-parecer, input[type="radio"]')).toHaveLength(0);
    expect(tela.todos('sel-parecer-registrado')).toHaveLength(1);
  });

  it('avisa o que o parecer registrado tinha e o cadastro já não comporta', async () => {
    const registrado: ParecerVigenteDto = {
      ...PARECER,
      itens: [
        { ...PARECER.itens[0], motivoId: 'retirado' },
        { ...PARECER.itens[0], itemId: 'i9', texto: 'Texto do documento que saiu.' },
      ],
    };

    await tela.abrir(cadastroAberto({ parecerVigente: registrado, itens: [RENDA, IDENTIDADE] }));

    const aviso = tela.um('sel-aviso-do-parecer-vigente').textContent?.replace(/\s+/g, ' ');
    expect(aviso).toContain('1 documento decidido no parecer registrado já não faz parte');
    expect(aviso).toContain('Texto do documento que saiu.');
    expect(aviso).toContain('já não é oferecido: Comprovante de renda.');
    expect(aviso).toContain('A lista de conferência mudou');
    expect(motivoDe('Comprovante de renda').value).toBe('');
  });

  it('os campos que a API omite não contam como motivo que deixou de existir', async () => {
    const aceito = { resultado: ResultadoDoDocumentoCodigo.ACEITO, itensDoEdital: [] } as const;
    const omitidos: ParecerVigenteDto = {
      parecerId: 'r1',
      numero: 1,
      resultado: ResultadoDaAnaliseCodigo.INDEFERIDA,
      itens: [PARECER.itens[0], { itemId: 'i2', ...aceito }],
      marcacoes: [],
      registradoEm: '2027-02-05T12:00:00Z',
    };

    await tela.abrir(cadastroAberto({ parecerVigente: omitidos }));

    expect(tela.um('sel-aviso-do-parecer-vigente').textContent).not.toContain('já não é oferecido');
  });

  it('na releitura o alterado fica e o que não foi alterado acompanha o registrado', async () => {
    await tela.abrir(COM_PARECER);
    await tela.escrever(textoDe('Comprovante de renda'), 'Falta a assinatura.');
    await tela.registrar();
    await tela.recusar(tela.pedidoDoParecer(), 412, {
      code: 'uniplus.selecao.avaliacao.precondicao_falhou',
    });
    const outro: ParecerVigenteDto = {
      ...PARECER,
      itens: [
        { ...PARECER.itens[0], texto: 'Texto de outro registro.' },
        { ...PARECER.itens[0], itemId: 'i2', texto: 'Foto ilegível.' },
      ],
    };

    await tela.responder({ ...COM_PARECER, parecerVigente: outro }, '"2"');

    expect(textoDe('Comprovante de renda').value).toBe('Falta a assinatura.');
    expect(tela.opcao('Documento de identidade', 'Não aceito').checked).toBe(true);
    expect(textoDe('Documento de identidade').value).toBe('Foto ilegível.');
  });

  it('retirado o cadastro, guarda só o que foi alterado, não o já registrado', async () => {
    await tela.abrir(COM_PARECER);
    await tela.naoAceitar('Documento de identidade', 'Foto ilegível.');
    await tela.registrar();

    await tela.recusar(tela.pedidoDoParecer(), 409, {
      code: 'uniplus.selecao.avaliacao.resultado_publicado',
    });

    expect(tela.texto()).toContain('Foto ilegível.');
    expect(tela.texto()).not.toContain('Falta o verso.');
  });

  it('quem recebeu o cadastro por redistribuição começa com a lista sem marcação', async () => {
    await tela.abrir(
      cadastroAberto({
        parecerVigente: PARECER,
        itensDeConferencia: [{ chave: 'legivel', texto: 'Arquivo legível' }],
      }),
    );

    const marcadas = tela.todos('sel-lista-de-conferencia input:checked');
    expect(marcadas).toHaveLength(0);
  });

  it('diz por que falta o motivo do documento que quem lê não pode abrir', async () => {
    const semAcesso = { itemId: 'i1', resultado: ResultadoDoDocumentoCodigo.NAO_ACEITO } as const;
    const parecerVigente = { ...PARECER, itens: [semAcesso, PARECER.itens[1]] };

    await tela.abrir({ ...COM_PARECER, podeRegistrarParecer: false, parecerVigente });

    const registrado = tela.um('sel-parecer-registrado').textContent;
    expect(registrado).toContain('não aparecem para quem não pode abrir o documento');
    expect(registrado).not.toContain('Itens do edital');
  });
});
