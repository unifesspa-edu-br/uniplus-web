import {
  RespostaDaConferenciaCodigo,
  ResultadoDaAnaliseCodigo,
  SentidoDoMotivoCodigo,
  SituacaoDaVotacaoCodigo,
  type CadastroAbertoDto,
  type ParecerVigenteDto,
  type VotacaoDto,
  type VotoDto,
} from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PARECER_REGISTRADO } from '../parecer/envio-do-parecer';
import { EnvioDaVotacaoNaTela } from './envio-sem-resposta.testing';
import { MENSAGENS_DO_VOTO, VOTO_REGISTRADO } from './textos-da-votacao';
import { APURADA, CADASTRO_EM_VOTACAO, VOTACAO_ABERTA, comParticipacao } from './votacao.testing';

const OBSERVACAO = 'Conferi a gravação.';
const COM_DOIS_CRITERIOS: CadastroAbertoDto = {
  ...CADASTRO_EM_VOTACAO,
  itensDeConferencia: [
    { chave: 'c1', texto: 'Documento legível' },
    { chave: 'c2', texto: 'Documento assinado' },
  ],
};
const ENVIADO: VotoDto = {
  sentido: { codigo: SentidoDoMotivoCodigo.DESFAVORAVEL, rotulo: 'Desfavorável' },
  marcacoes: [
    { chave: 'c1', texto: 'Documento legível', resposta: RespostaDaConferenciaCodigo.ATENDIDO },
    {
      chave: 'c2',
      texto: 'Documento assinado',
      resposta: RespostaDaConferenciaCodigo.NAO_ATENDIDO,
    },
  ],
  observacao: OBSERVACAO,
};
const OUTRO: VotoDto = {
  sentido: { codigo: SentidoDoMotivoCodigo.FAVORAVEL, rotulo: 'Favorável' },
  marcacoes: [
    { chave: 'c1', texto: 'Documento legível', resposta: RespostaDaConferenciaCodigo.NAO_ATENDIDO },
    { chave: 'c2', texto: 'Documento assinado', resposta: RespostaDaConferenciaCodigo.ATENDIDO },
  ],
  observacao: 'Registrado por outro caminho.',
};
const COM_O_ENVIADO = comParticipacao({ meuVoto: ENVIADO });
const COM_OUTRO = comParticipacao({ meuVoto: OUTRO });
const VOTACAO_FECHADA: VotacaoDto = {
  ...comParticipacao({ podeVotar: false }),
  situacao: { codigo: SituacaoDaVotacaoCodigo.AGUARDA_PARECER, rotulo: 'Aguarda o parecer final' },
};

const ESCRITA = 'Documento sem o verso.';
const VIGENTE_ENVIADO: ParecerVigenteDto = {
  parecerId: 'p2',
  numero: 2,
  resultado: ResultadoDaAnaliseCodigo.INDEFERIDA,
  motivoId: 'ilegivel',
  fundamentacao: ESCRITA,
  itensDoEdital: ['9.14'],
  itens: [],
  marcacoes: [],
  registradoEm: '2027-02-05T15:00:00Z',
};
const COM_PARECER_ENVIADO = { ...CADASTRO_EM_VOTACAO, parecerVigente: VIGENTE_ENVIADO };
const COM_OUTRO_PARECER = {
  ...CADASTRO_EM_VOTACAO,
  parecerVigente: {
    ...VIGENTE_ENVIADO,
    parecerId: 'p3',
    motivoId: 'favoravel',
    fundamentacao: 'Texto de outra pessoa.',
    itensDoEdital: ['1.1'],
  },
};
const AGUARDA = comParticipacao(
  { podeVotar: false, conduz: true, podeRegistrarParecer: true },
  APURADA,
);
const SEM_REGISTRAR = comParticipacao({ podeVotar: false, conduz: true }, APURADA);

describe('o resultado da consulta não escreve no que a pessoa preencheu', () => {
  let envio: EnvioDaVotacaoNaTela;

  beforeEach(() => {
    envio = new EnvioDaVotacaoNaTela();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    envio.tela.desmontar();
  });

  const valores = (seletor: string) =>
    envio.tela.todos<HTMLInputElement>(seletor).map((campo) => campo.value);
  const doParecer = <E extends Element>(seletor: string) =>
    envio.tela.um<E>(`sel-formulario-do-parecer-final ${seletor}`);

  const camposDoVoto = () => ({
    marcados: valores('sel-formulario-do-voto input[type="radio"]:checked'),
    observacao: envio.tela.um<HTMLTextAreaElement>('sel-formulario-do-voto textarea').value,
  });

  const camposDoParecer = () => ({
    motivo: doParecer<HTMLSelectElement>('select').value,
    justificativa: doParecer<HTMLTextAreaElement>('textarea').value,
    itens: envio.tela
      .todos('sel-formulario-do-parecer-final .campo-de-etiquetas__texto')
      .map((item) => item.textContent?.trim()),
    emDigitacao: doParecer<HTMLInputElement>('ui-campo-de-etiquetas input').value,
  });

  async function enviarOVoto(): Promise<void> {
    await envio.tela.abrirCom(VOTACAO_ABERTA, COM_DOIS_CRITERIOS);
    await envio.marcar('sel-formulario-do-voto input[value="DESFAVORAVEL"]');
    await envio.marcar('sel-lista-de-conferencia fieldset:nth-of-type(1) input[value="ATENDIDO"]');
    await envio.marcar(
      'sel-lista-de-conferencia fieldset:nth-of-type(2) input[value="NAO_ATENDIDO"]',
    );
    await envio.tela.escrever(envio.tela.um('sel-formulario-do-voto textarea'), OBSERVACAO);
    await envio.tela.clicar('Registrar voto');
    await envio.perder(envio.pedidoDe('/votos'));
  }

  async function mostrarDoVoto(consulta: VotacaoDto, releitura: VotacaoDto): Promise<void> {
    await envio.tela.responderVotacao(consulta);
    await envio.reler(releitura, COM_DOIS_CRITERIOS);
  }

  async function enviarOParecer(): Promise<void> {
    await envio.tela.abrirCom(AGUARDA);
    await envio.tela.escolher(doParecer<HTMLSelectElement>('select'), 'ilegivel');
    await envio.tela.escrever(doParecer<HTMLTextAreaElement>('textarea'), ESCRITA);
    const itens = doParecer<HTMLInputElement>('ui-campo-de-etiquetas input');
    await envio.tela.escrever(itens, '9.14');
    itens.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    await envio.tela.assentar();
    await envio.tela.escrever(itens, '7.3');
    await envio.tela.clicar('Registrar parecer');
    await envio.perder(envio.pedidoDe('/pareceres-da-votacao'));
  }

  async function mostrarDoParecer(
    consulta: CadastroAbertoDto,
    releitura: CadastroAbertoDto,
    votacao = AGUARDA,
  ): Promise<void> {
    await envio.tela.responder(consulta);
    await envio.tela.responder(releitura, '"2"');
    await envio.tela.responderVotacao(votacao);
  }

  it.each([
    ['registrado', COM_O_ENVIADO, COM_OUTRO, VOTO_REGISTRADO],
    ['não registrado', VOTACAO_ABERTA, COM_OUTRO, MENSAGENS_DO_VOTO['nao-registrado']],
    ['diferente', COM_OUTRO, COM_OUTRO, MENSAGENS_DO_VOTO.diferente],
  ])('voto %s: os campos ficam como a pessoa deixou', async (_caso, consulta, relida, aviso) => {
    await enviarOVoto();
    const preenchido = camposDoVoto();
    expect(preenchido).toEqual({
      marcados: ['DESFAVORAVEL', 'ATENDIDO', 'NAO_ATENDIDO'],
      observacao: OBSERVACAO,
    });

    await mostrarDoVoto(consulta, relida);

    expect(envio.tela.texto()).toContain(aviso);
    expect(camposDoVoto()).toEqual(preenchido);
  });

  it.each([
    ['registrado', COM_PARECER_ENVIADO, COM_OUTRO_PARECER, PARECER_REGISTRADO],
    ['não registrado', CADASTRO_EM_VOTACAO, COM_OUTRO_PARECER, 'ainda não aparece'],
    ['diferente', COM_OUTRO_PARECER, COM_OUTRO_PARECER, 'Já há um parecer registrado'],
  ])('parecer %s: os campos ficam como a pessoa deixou', async (_caso, consulta, relido, aviso) => {
    await enviarOParecer();
    const preenchido = camposDoParecer();
    expect(preenchido).toEqual({
      motivo: 'ilegivel',
      justificativa: ESCRITA,
      itens: ['9.14'],
      emDigitacao: '7.3',
    });

    await mostrarDoParecer(consulta, relido);

    expect(envio.tela.texto()).toContain(aviso);
    expect(camposDoParecer()).toEqual(preenchido);
  });

  it('voto que sai da tela sem constar deixa a observação para copiar', async () => {
    await enviarOVoto();

    await mostrarDoVoto(VOTACAO_FECHADA, VOTACAO_FECHADA);

    expect(envio.tela.todos('sel-formulario-do-voto')).toHaveLength(0);
    expect(envio.tela.um('sel-escritos-nao-enviados').textContent).toContain(OBSERVACAO);
  });

  it('voto registrado que sai da tela não é listado como por copiar', async () => {
    await enviarOVoto();
    const minhaParticipacao = { ...COM_O_ENVIADO.minhaParticipacao, podeVotar: false };
    const fechadaComOVoto = { ...VOTACAO_FECHADA, minhaParticipacao };

    await mostrarDoVoto(fechadaComOVoto, fechadaComOVoto);

    expect(envio.tela.todos('sel-formulario-do-voto')).toHaveLength(0);
    expect(envio.tela.um('sel-escritos-nao-enviados').textContent).not.toContain(OBSERVACAO);
  });

  it('parecer que sai da tela sem constar deixa o escrito e o item em digitação', async () => {
    await enviarOParecer();

    await mostrarDoParecer(COM_OUTRO_PARECER, COM_OUTRO_PARECER, SEM_REGISTRAR);

    expect(envio.tela.todos('sel-formulario-do-parecer-final textarea')).toHaveLength(0);
    const paraCopiar = envio.tela.um('sel-escritos-nao-enviados').textContent;
    expect(paraCopiar).toContain(ESCRITA);
    expect(paraCopiar).toContain('7.3');
  });
});
