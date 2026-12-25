import type { TestRequest } from '@angular/common/http/testing';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import {
  ResultadoDaAnaliseCodigo,
  type ParecerVigenteDto,
  SituacaoDaVotacaoCodigo,
} from '@uniplus/shared-data/selecao';
import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { ConfirmacaoDeSaida } from '../../processo-seletivo/wizard/shared/saida-com-ato-digitado.guard';
import { URL_DO_CADASTRO } from '../cadastro/cadastro.testing';
import {
  APURADA,
  APURADA_FAVORAVEL,
  CADASTRO_EM_VOTACAO,
  TelaDaVotacao,
  comParticipacao,
} from './votacao.testing';

const URL_DOS_PARECERES = `${URL_DO_CADASTRO}/pareceres-da-votacao`;
const PARECER: ParecerVigenteDto = {
  parecerId: 'p1',
  numero: 1,
  resultado: ResultadoDaAnaliseCodigo.INDEFERIDA,
  motivoId: 'ilegivel',
  fundamentacao: 'Documento sem o verso.',
  itensDoEdital: ['9.14'],
  itens: [],
  marcacoes: [],
  registradoEm: '2027-02-01T12:00:00Z',
};
const COM_PARECER = { ...CADASTRO_EM_VOTACAO, parecerVigente: PARECER };
const AGUARDA = comParticipacao(
  { podeVotar: false, conduz: true, podeRegistrarParecer: true },
  APURADA,
);
const AGUARDA_FAVORAVEL = {
  ...AGUARDA,
  numeroDaVotacao: 3,
  apuracao: APURADA_FAVORAVEL.apuracao,
};
const CONCLUIDA = {
  ...AGUARDA,
  situacao: { codigo: SituacaoDaVotacaoCodigo.CONCLUIDA, rotulo: 'Concluída' },
} as const;
const PUBLICADO = {
  codigo: 'uniplus.selecao.avaliacao.resultado_publicado',
  mensagem: 'O resultado já foi publicado.',
};
const IMPEDIDO = comParticipacao(
  { podeVotar: false, conduz: true, impedimentosDoParecer: [PUBLICADO] },
  APURADA,
);

describe('CadastroDaVotacaoPage: parecer final', () => {
  let tela: TelaDaVotacao;

  beforeEach(() => {
    const confirmacao = { provide: ConfirmacaoDeSaida, useValue: { confirmar: () => false } };
    tela = new TelaDaVotacao([confirmacao]);
  });

  afterEach(() => tela.desmontar());

  const doFormulario = <E extends Element>(seletor: string) =>
    tela.um<E>(`sel-formulario-do-parecer-final ${seletor}`);
  const motivo = () => doFormulario<HTMLSelectElement>('select');
  const justificativa = () => doFormulario<HTMLTextAreaElement>('textarea');
  const itens = () => doFormulario<HTMLInputElement>('ui-campo-de-etiquetas input');
  const registrado = () => tela.um('sel-parecer-registrado').textContent ?? '';

  async function incluirItem(item: string): Promise<void> {
    await tela.escrever(itens(), item);
    itens().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    await tela.assentar();
  }

  async function enviarPreenchido(): Promise<TestRequest> {
    await tela.escolher(motivo(), 'ilegivel');
    await tela.escrever(justificativa(), '  Documento sem o verso.  ');
    await incluirItem('9.14');
    await tela.clicar('Registrar parecer');
    return tela.http.expectOne(URL_DOS_PARECERES);
  }

  async function aceitar(pedido: TestRequest): Promise<void> {
    const corpo = { parecerId: 'p1', numeroDaVotacao: 2, registradoEm: '2027-02-01T12:00:00Z' };
    pedido.flush(corpo, { status: 201, statusText: 'Created' });
    await tela.assentar();
    await tela.responder(COM_PARECER, '"2"');
    await tela.responderVotacao(CONCLUIDA);
  }

  it('oferece os motivos do sentido apurado, orienta a justificativa e registra', async () => {
    await tela.abrirCom(AGUARDA);
    expect(Array.from(motivo().options, (opcao) => opcao.value)).toEqual(['', 'ilegivel']);
    expect(tela.motivoDo(justificativa())).toContain(
      'Descreva os aspectos considerados, sem citar votos nem integrantes. A pessoa candidata lerá este texto.',
    );

    const pedido = await enviarPreenchido();
    expect(pedido.request.headers.get('If-Match')).toBe('"1"');
    expect(pedido.request.body).toEqual({
      numeroDaVotacao: 2,
      motivoId: 'ilegivel',
      fundamentacao: 'Documento sem o verso.',
      itensDoEdital: ['9.14'],
    });
    await aceitar(pedido);

    expect(tela.texto()).toContain('Parecer registrado.');
    expect(tela.botao('Corrigir parecer')).toBeDefined();
  });

  it('não limita a quantidade de itens do edital', async () => {
    const lista = Array.from({ length: 25 }, (_, indice) => `8.${indice}`);
    await tela.abrirCom(AGUARDA);
    await incluirItem(lista.join(';'));

    const pedido = await enviarPreenchido();

    expect(pedido.request.body.itensDoEdital).toEqual([...lista, '9.14']);
  });

  it('aponta juntos o motivo e a justificativa que faltam, sem enviar', async () => {
    await tela.abrirCom(AGUARDA);

    await tela.clicar('Registrar parecer');

    tela.http.expectNone(URL_DOS_PARECERES);
    expect(tela.texto()).toContain('Escolha o motivo.');
    expect(tela.texto()).toContain('Escreva a justificativa.');
  });

  const semItens = () => tela.todos('sel-formulario-do-parecer-final ui-campo-de-etiquetas');

  async function passarA(votacao: typeof AGUARDA): Promise<void> {
    await tela.clicar('Atualizar votação');
    await tela.responderVotacao(votacao);
  }

  it('no favorável não pede itens do edital e não envia os do parecer anterior', async () => {
    await tela.abrirCom(AGUARDA_FAVORAVEL, COM_PARECER);
    expect(semItens()).toHaveLength(0);

    await tela.escolher(motivo(), 'favoravel');
    await tela.clicar('Corrigir parecer');

    const { body } = tela.http.expectOne(URL_DOS_PARECERES).request;
    expect(body).toMatchObject({ numeroDaVotacao: 3, itensDoEdital: [] });
  });

  it('o item recusado que saiu da tela não impede o registro nem volta como erro', async () => {
    await tela.abrirCom(AGUARDA);
    await incluirItem('9'.repeat(21));
    await passarA(AGUARDA_FAVORAVEL);
    await tela.escolher(motivo(), 'favoravel');
    await tela.escrever(justificativa(), 'Documento completo.');

    await tela.clicar('Registrar parecer');

    const { body } = tela.http.expectOne(URL_DOS_PARECERES).request;
    expect(body.itensDoEdital).toEqual([]);
  });

  it('o texto recusado volta ao campo quando o resultado volta a desfavorável', async () => {
    await tela.abrirCom(AGUARDA);
    await incluirItem('9'.repeat(21));
    await passarA(AGUARDA_FAVORAVEL);

    await passarA({ ...AGUARDA, numeroDaVotacao: 4 });

    expect(itens().value).toBe('9'.repeat(21));
    expect(tela.texto()).toContain('Encurte para até 20.');
    await tela.escrever(itens(), '');
    const { body } = (await enviarPreenchido()).request;
    expect(body.itensDoEdital).toEqual(['9.14']);
  });

  it('com item do edital recusado no campo, espera a correção', async () => {
    await tela.abrirCom(AGUARDA);
    await tela.escolher(motivo(), 'ilegivel');
    await tela.escrever(justificativa(), 'Documento sem o verso.');
    await incluirItem('9'.repeat(21));

    await tela.clicar('Registrar parecer');

    tela.http.expectNone(URL_DOS_PARECERES);
    expect(tela.texto()).toContain('Corrija ou apague o item recusado antes de registrar.');
  });

  it('na correção, o formulário vem preenchido e o registrado fica no resumo', async () => {
    await tela.abrirCom(CONCLUIDA, COM_PARECER);

    expect(motivo().value).toBe('ilegivel');
    expect(justificativa().value).toBe('Documento sem o verso.');
    expect(doFormulario('ui-campo-de-etiquetas').textContent).toContain('9.14');
    expect(registrado()).toContain('Indeferida');
    expect(registrado()).not.toContain('Justificativa');
  });

  it('quem não conduz lê o parecer inteiro, sem grupos de documentos', async () => {
    await tela.abrirCom(APURADA, COM_PARECER);

    expect(registrado()).toContain('Motivo ilegivel');
    expect(registrado()).toContain('Documento sem o verso.');
    expect(registrado()).toContain('9.14');
    expect(registrado()).not.toContain('Aceitos');
    expect(tela.todos('sel-formulario-do-parecer-final section')).toHaveLength(0);
  });

  it('quem conduz e não pode registrar lê o motivo, sem o formulário', async () => {
    await tela.abrirCom(IMPEDIDO);

    expect(doFormulario('section').textContent).toContain(PUBLICADO.mensagem);
    expect(tela.todos('sel-formulario-do-parecer-final textarea')).toHaveLength(0);
  });

  it('leva a recusa de um item para o campo, dizendo qual é', async () => {
    await tela.abrirCom(AGUARDA);
    const pedido = await enviarPreenchido();

    await tela.recusar(pedido, 422, {
      errors: [
        {
          code: 'uniplus.selecao.parecer_da_banca.item_do_edital_repetido',
          field: 'itensDoEdital[0]',
          message: 'Item repetido.',
        },
      ],
    });
    await tela.responderVotacao(AGUARDA);

    expect(doFormulario('ui-campo-de-etiquetas').textContent).toContain('9.14: Item repetido.');
  });

  it('sem confirmação, trava os campos e repete o envio com a mesma chave', async () => {
    await tela.abrirCom(AGUARDA);
    const primeiro = await enviarPreenchido();
    await tela.recusar(primeiro, 500, {});

    expect(justificativa().disabled).toBe(true);
    expect(motivo().disabled).toBe(true);
    await tela.clicar('Repetir envio');

    const repetido = tela.http.expectOne(URL_DOS_PARECERES);
    expect(repetido.request.body).toEqual(primeiro.request.body);
    expect(repetido.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBe(
      primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN),
    );
    await aceitar(repetido);
  });

  it('outro parecer registrado no meio: conserva o escrito e mostra o registrado', async () => {
    await tela.abrirCom(AGUARDA);
    await tela.escrever(justificativa(), 'Meu texto.');
    await tela.clicar('Registrar parecer');
    await tela.escolher(motivo(), 'ilegivel');
    await tela.clicar('Registrar parecer');

    await tela.recusar(tela.http.expectOne(URL_DOS_PARECERES), 412, {
      code: 'uniplus.selecao.avaliacao.precondicao_falhou',
      detail: 'O cadastro mudou.',
    });
    await tela.responderVotacao(CONCLUIDA);
    await tela.responder(COM_PARECER, '"2"');

    expect(tela.texto()).toContain('O parecer registrado mudou');
    expect(justificativa().value).toBe('Meu texto.');
    expect(registrado()).toContain('Documento sem o verso.');
  });

  it('o escrito para uma votação avisa quando a tela passa a outra', async () => {
    await tela.abrirCom(AGUARDA);
    await tela.escrever(justificativa(), 'Meu texto.');
    expect(tela.texto()).not.toContain('A votação mudou');

    await tela.clicar('Atualizar votação');
    await tela.responderVotacao({ ...AGUARDA, numeroDaVotacao: 4 });

    expect(tela.texto()).toContain('Confira antes de registrar o parecer.');
    expect(justificativa().value).toBe('Meu texto.');
  });

  it('sem poder registrar mais, deixa o texto para copiar e pergunta antes de sair', async () => {
    await tela.abrirCom(AGUARDA);
    await tela.escrever(justificativa(), 'Texto que eu não quero perder.');

    await tela.clicar('Atualizar votação');
    await tela.responderVotacao(IMPEDIDO);

    expect(tela.um('sel-escritos-nao-enviados').textContent).toContain(
      'Texto que eu não quero perder.',
    );
    expect(tela.fixture.componentInstance.confirmarSaida()).toBe(false);
  });

  it('o formulário e o parecer registrado não têm violação de estrutura nem de nomes', async () => {
    await tela.abrirCom(CONCLUIDA, COM_PARECER);

    // O jsdom não desenha: o contraste se confere nas folhas de estilo do shared-ui.
    const resultado = await axe.run(tela.elemento, {
      rules: { region: { enabled: false }, 'color-contrast': { enabled: false } },
    });

    expect(resultado.violations.map((violacao) => violacao.id)).toEqual([]);
  });
});
