import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  CONTA_ENCONTRADA,
  assentar,
  clicar,
  escrever,
  recusar as responderComRecusa,
  textoDe,
} from './dialogos.testing';
import {
  CPF_DIGITADO,
  abrirDialogoDeInclusao,
  campoDoCpf as campoDoCpfDe,
  consultarComProblema,
  consultarComRecusa,
  pedirConsulta,
  ROTA_DA_CONSULTA,
  type DialogoAberto,
} from './incluir-integrante-dialog.testing';

const LIMITE = 'uniplus.selecao.banca.limite_de_consultas_excedido';

describe('IncluirIntegranteDialogComponent: recusas da consulta da conta', () => {
  let dialogo: DialogoAberto;

  const recusar = (status: number, codigos: string[], cabecalhos?: Record<string, string>) =>
    consultarComRecusa(dialogo, status, codigos, cabecalhos);
  const campoDoCpf = () => campoDoCpfDe(dialogo.fixture);
  const texto = () => textoDe(dialogo.fixture);

  beforeEach(async () => {
    dialogo = await abrirDialogoDeInclusao();
  });

  afterEach(() => dialogo.http.verify());

  it('põe a recusa de conta inexistente junto do campo e leva o foco ao aviso', async () => {
    await recusar(404, ['uniplus.selecao.banca.conta_nao_encontrada']);

    expect(campoDoCpf().getAttribute('aria-invalid')).toBe('true');
    expect(texto()).toContain('Peça à pessoa que acesse o Uni+');
    expect(document.activeElement?.closest('[data-recusa-geral]')).not.toBeNull();
  });

  it('põe a recusa do CPF da API junto do campo', async () => {
    await recusar(422, ['uniplus.cpf.invalido']);

    expect(campoDoCpf().getAttribute('aria-invalid')).toBe('true');
    expect(texto()).toContain('Mensagem da API');
  });

  it('diz em quantos minutos tentar de novo quando o limite de consultas foi atingido', async () => {
    await recusar(429, [LIMITE], { 'Retry-After': '301' });

    expect(texto()).toContain('limite de consultas de conta por hora');
    expect(texto()).toContain('Tente de novo em cerca de 6 minutos.');
  });

  it('mostra o limite sem tempo quando o prazo não vem ou não é válido', async () => {
    await recusar(429, [LIMITE], { 'Retry-After': 'logo' });

    expect(texto()).toContain('limite de consultas de conta por hora');
    expect(texto()).not.toContain('Tente de novo em cerca de');
  });

  it('mostra no diálogo a recusa de quem está impedido de designar, sem pedir o aceite do termo', async () => {
    await recusar(403, ['uniplus.auth.impedido_por_inscricao_no_processo']);

    expect(texto()).toContain('Não foi possível concluir');
    expect(dialogo.fixture.componentInstance.aberto()).toBe(true);
    expect(dialogo.pedirAceite).not.toHaveBeenCalled();
  });

  it('pede o aceite do termo e mantém a mensagem no diálogo quando o aceite está pendente', async () => {
    await recusar(403, ['uniplus.auth.aceite_do_termo_de_confidencialidade_pendente']);

    expect(dialogo.pedirAceite).toHaveBeenCalledTimes(1);
    expect(texto()).toContain('Não foi possível concluir');
    expect(dialogo.fixture.componentInstance.aberto()).toBe(true);
  });

  it('mostra a indisponibilidade sem dizer que a operação pode ter sido feita', async () => {
    await recusar(503, ['uniplus.selecao.banca.consulta_de_conta_indisponivel']);

    expect(texto()).toContain('A consulta de conta está indisponível no momento.');
    expect(texto()).not.toContain('não sabemos se a operação foi feita');
    expect(dialogo.fixture.nativeElement.querySelector('fieldset').disabled).toBe(false);
  });

  it('mostra a recusa da banca que não consta na configuração publicada, sem marcar o campo do CPF', async () => {
    await consultarComProblema(dialogo, {
      status: 404,
      code: 'uniplus.selecao.banca.nao_encontrada',
      title: 'Banca não encontrada',
      detail: 'A banca informada não existe neste processo.',
    });

    expect(texto()).toContain('A banca não consta na configuração publicada do processo');
    expect(campoDoCpf().getAttribute('aria-invalid')).toBeNull();
  });

  it('põe o erro do CPF vazio da API junto do campo do CPF', async () => {
    await consultarComProblema(dialogo, {
      status: 422,
      code: 'uniplus.cpf.vazio',
      title: 'CPF obrigatório',
      detail: 'O CPF é obrigatório.',
      errors: [{ field: 'cpf', code: 'uniplus.cpf.vazio', message: 'Informe o CPF da pessoa.' }],
    });

    expect(campoDoCpf().getAttribute('aria-invalid')).toBe('true');
    expect(texto()).toContain('Informe o CPF da pessoa.');
  });

  it('mostra a falha ao gravar o registro de acesso como indisponibilidade, sem travar o formulário', async () => {
    await consultarComProblema(dialogo, {
      status: 503,
      code: 'uniplus.autorizacao.registro_de_acesso.falha_ao_gravar',
      title: 'Registro de acesso indisponível',
      detail: 'Não foi possível registrar o acesso. Tente de novo daqui a pouco.',
    });

    expect(texto()).toContain('Não foi possível registrar o acesso.');
    expect(dialogo.fixture.nativeElement.querySelector('fieldset').disabled).toBe(false);
  });

  it('não leva o foco à recusa de outra consulta quando a resposta antiga chega depois', async () => {
    const { fixture, http } = dialogo;
    await pedirConsulta(fixture);
    await escrever(fixture, CPF_DIGITADO, '11144477735');
    await clicar(fixture, 'Consultar conta');
    const [primeira, segunda] = http.match(ROTA_DA_CONSULTA);
    responderComRecusa(segunda, 404, ['uniplus.selecao.banca.conta_nao_encontrada']);
    await assentar(fixture);
    campoDoCpf().focus();

    primeira.flush(CONTA_ENCONTRADA);
    await assentar(fixture);

    expect(document.activeElement).toBe(campoDoCpf());
  });
});
