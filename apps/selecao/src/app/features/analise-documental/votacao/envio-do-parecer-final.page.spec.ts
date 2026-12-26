import type { TestRequest } from '@angular/common/http/testing';
import {
  ResultadoDaAnaliseCodigo,
  SituacaoDaVotacaoCodigo,
  type ParecerVigenteDto,
} from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  PARECER_REGISTRADO,
  PARECER_REGISTRADO_SEM_AS_MUDANCAS,
  PARECER_TALVEZ_REGISTRADO,
  MENSAGENS_DO_PARECER,
} from '../parecer/envio-do-parecer';
import { EnvioDaVotacaoNaTela, chaveDe } from './envio-sem-resposta.testing';
import { APURADA, CADASTRO_EM_VOTACAO, comParticipacao } from './votacao.testing';

const ENVIADO: ParecerVigenteDto = {
  parecerId: 'p2',
  numero: 2,
  resultado: ResultadoDaAnaliseCodigo.INDEFERIDA,
  motivoId: 'ilegivel',
  fundamentacao: 'Documento sem o verso.',
  itensDoEdital: [],
  itens: [],
  marcacoes: [],
  registradoEm: '2027-02-05T15:00:00Z',
};
const COM_O_ENVIADO = { ...CADASTRO_EM_VOTACAO, parecerVigente: ENVIADO };
const DE_OUTRA_PESSOA = {
  ...CADASTRO_EM_VOTACAO,
  parecerVigente: {
    ...ENVIADO,
    parecerId: 'p3',
    fundamentacao: 'Outro texto.',
    registradoPor: { designacaoId: 'd1', nome: 'Pessoa Exemplo' },
  },
};
const AGUARDA = comParticipacao(
  { podeVotar: false, conduz: true, podeRegistrarParecer: true },
  APURADA,
);
const CONCLUIDA = {
  ...AGUARDA,
  situacao: { codigo: SituacaoDaVotacaoCodigo.CONCLUIDA, rotulo: 'Concluída' },
} as const;
const JA_HA_OUTRO =
  /Já há um parecer registrado neste cadastro por Pessoa Exemplo em 05\/02\/2027[^.]*\. Confira abaixo o que vale\./;

describe('envio do parecer final sem resposta', () => {
  let envio: EnvioDaVotacaoNaTela;

  beforeEach(() => {
    envio = new EnvioDaVotacaoNaTela();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    envio.tela.desmontar();
  });

  const doFormulario = <E extends Element>(seletor: string) =>
    envio.tela.um<E>(`sel-formulario-do-parecer-final ${seletor}`);
  const justificativa = () => doFormulario<HTMLTextAreaElement>('textarea');

  async function enviar(): Promise<TestRequest> {
    await envio.tela.abrirCom(AGUARDA);
    await envio.tela.escolher(doFormulario<HTMLSelectElement>('select'), 'ilegivel');
    await envio.tela.escrever(justificativa(), 'Documento sem o verso.');
    await envio.tela.clicar('Registrar parecer');
    return envio.pedidoDe('/pareceres-da-votacao');
  }

  it('consulta o cadastro e, com o parecer registrado, informa', async () => {
    await envio.perder(await enviar());

    expect(envio.tela.texto()).toContain(MENSAGENS_DO_PARECER.consultando);
    expect(justificativa().disabled).toBe(true);
    await envio.consultaDoCadastroMostra(COM_O_ENVIADO, CONCLUIDA, '"2"');

    expect(envio.tela.texto()).toContain(PARECER_REGISTRADO);
    expect(envio.tela.botao('Corrigir parecer')).toBeDefined();
    expect(envio.sair()).toBe(true);
    envio.tela.http.expectNone(() => true);
  });

  it('com o parecer não registrado, mantém o texto e repete com a mesma chave', async () => {
    const primeiro = await enviar();
    await envio.perder(primeiro);

    await envio.consultaDoCadastroMostra(CADASTRO_EM_VOTACAO, AGUARDA);

    expect(envio.tela.texto()).toContain(MENSAGENS_DO_PARECER['nao-registrado']);
    expect(justificativa().value).toBe('Documento sem o verso.');
    await envio.tela.clicar('Registrar parecer');
    const segundo = envio.pedidoDe('/pareceres-da-votacao');
    expect(chaveDe(segundo)).toBe(chaveDe(primeiro));
    expect(segundo.request.body).toEqual(primeiro.request.body);
    segundo.flush({ parecerId: 'p2' }, { status: 201, statusText: 'Created' });
    await envio.tela.assentar();
    await envio.reler(CONCLUIDA, COM_O_ENVIADO);
  });

  it('com o parecer de outra pessoa, diz quem registrou e quando', async () => {
    await envio.perder(await enviar());

    await envio.consultaDoCadastroMostra(DE_OUTRA_PESSOA, CONCLUIDA, '"2"');

    expect(envio.tela.texto()).toMatch(JA_HA_OUTRO);
    expect(justificativa().value).toBe('Documento sem o verso.');
    envio.tela.http.expectNone(() => true);
  });

  it('antes da releitura, não atribui o parecer diferente a quem registrou o anterior', async () => {
    const anterior = { ...ENVIADO, registradoPor: { designacaoId: 'd2', nome: 'Pessoa Anterior' } };
    await envio.tela.abrirCom(AGUARDA, { ...CADASTRO_EM_VOTACAO, parecerVigente: anterior });
    await envio.tela.escrever(justificativa(), 'Documento sem o verso e sem data.');
    await envio.tela.clicar('Corrigir parecer');
    await envio.perder(envio.pedidoDe('/pareceres-da-votacao'));

    await envio.tela.responder(DE_OUTRA_PESSOA, '"2"');

    const aviso = envio.tela.um('sel-envios-da-votacao').textContent;
    expect(aviso).toContain(MENSAGENS_DO_PARECER.diferente);
    expect(aviso).not.toContain('Pessoa Anterior');
    await envio.tela.responder(DE_OUTRA_PESSOA, '"2"');
    await envio.tela.responderVotacao(CONCLUIDA);
  });

  it('com a consulta sem resposta, só consulta de novo', async () => {
    await envio.perder(await enviar());
    await envio.tela.recusar(envio.tela.pedidoDoCadastro(), 500, {});

    expect(envio.tela.texto()).toContain(MENSAGENS_DO_PARECER['sem-consulta']);
    expect(envio.tela.botao('Registrar parecer').getAttribute('aria-disabled')).toBe('true');
    await envio.tela.clicar('Consultar de novo');
    await envio.consultaDoCadastroMostra(COM_O_ENVIADO, CONCLUIDA, '"2"');
  });

  it('o que muda depois do envio não é dado como registrado nem sai da tela', async () => {
    await envio.perder(await enviar());
    await envio.consultaDoCadastroMostra(CADASTRO_EM_VOTACAO, AGUARDA);
    await envio.tela.escrever(justificativa(), 'Documento sem o verso e sem data.');

    await envio.tela.clicar('Consultar de novo');
    await envio.consultaDoCadastroMostra(COM_O_ENVIADO, CONCLUIDA, '"2"');

    expect(envio.tela.texto()).toContain(PARECER_REGISTRADO_SEM_AS_MUDANCAS);
    expect(envio.tela.texto()).not.toContain('O parecer registrado mudou');
    expect(justificativa().value).toBe('Documento sem o verso e sem data.');
    expect(envio.sair()).toBe(false);
  });

  it('com o envio em andamento, sair avisa que o parecer pode ter sido registrado', async () => {
    const pedido = await enviar();

    expect(envio.sair()).toBe(false);
    expect(envio.confirmar).toHaveBeenCalledExactlyOnceWith(
      `${PARECER_TALVEZ_REGISTRADO} Sair mesmo assim?`,
    );

    await envio.perder(pedido);
    await envio.consultaDoCadastroMostra(COM_O_ENVIADO, CONCLUIDA, '"2"');
  });
});
