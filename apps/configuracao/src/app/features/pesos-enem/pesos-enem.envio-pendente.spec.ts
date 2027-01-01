import type { TestRequest } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AVISO_DO_ENVIO_PENDENTE } from '../../shared/escrita';
import { RES_966, linhas966 } from './pesos-enem-exemplos.testing';
import {
  NAO_PROCESSAVEL,
  PROBLEMA_PESO_EXCEDE_MAXIMO,
  SEM_CORPO,
  confirmarSemCorpo,
  flushProblema,
  recusa,
  responderCriacoes,
} from './pesos-enem-respostas.testing';
import { PaginaDeTeste, areaDo } from './pesos-enem.testing';

const chaveDe = (req: TestRequest): string | null => req.request.headers.get('Idempotency-Key');
const indisponivel = () => recusa(503, 'uniplus.internal.unexpected');

describe('PesosEnemPage — envio sem resposta final', () => {
  let t: PaginaDeTeste;

  beforeEach(() => {
    t = new PaginaDeTeste();
  });
  afterEach(() => t.verificar());

  async function criarSemRespostaNoPrimeiro(): Promise<TestRequest> {
    await t.carregarUmaPagina([]);
    await t.abrirCadastroPreenchido();
    const [primeira, ...demais] = await t.enviarCriacaoPeloModelo();
    primeira?.flush(...indisponivel());
    responderCriacoes(demais);
    await t.atualizarAplicacao();
    return primeira as TestRequest;
  }

  async function salvarSemRespostaNaPrimeira(): Promise<TestRequest> {
    await t.carregarUmaPagina([...linhas966]);
    t.edicao.pedirEdicao(RES_966);
    await t.atualizarAplicacao();
    areaDo(t.formularioDaEdicao().controls[0], 'MATEMATICA').controls.peso.setValue(3);
    t.edicao.salvar();
    await t.atualizarAplicacao();
    const [primeira, ...demais] = linhas966.map((linha) =>
      t.controller.expectOne((r) => r.method === 'PUT' && r.url.endsWith(`/${linha.id}`)),
    );
    primeira?.flush(...indisponivel());
    demais.forEach(confirmarSemCorpo);
    await t.atualizarAplicacao();
    return primeira as TestRequest;
  }

  async function reenviarEdicao(): Promise<TestRequest> {
    t.edicao.salvar();
    await t.atualizarAplicacao();
    return t.controller.expectOne((r) => r.method === 'PUT');
  }

  async function reabrirEdicaoDaResolucao(): Promise<void> {
    t.edicao.cancelar();
    t.edicao.pedirEdicao(RES_966);
    await t.atualizarAplicacao();
  }

  async function reenviarGruposDaEdicao(): Promise<TestRequest[]> {
    t.edicao.salvar();
    await t.atualizarAplicacao();
    return t.controller.match((r) => r.method === 'PUT');
  }

  function conferirRepeticao(reenvio: TestRequest, original: TestRequest): void {
    expect(chaveDe(reenvio)).toBe(chaveDe(original));
    expect(reenvio.request.body).toEqual(original.request.body);
  }

  const tituloDoAviso = (seletor: string): string =>
    t.elemento(`${seletor} .alert__title`).textContent?.trim() ?? '';

  async function recusarReenviosDaCriacao(): Promise<TestRequest[]> {
    await t.carregarUmaPagina([]);
    await t.abrirCadastroPreenchido();
    const envios = await t.enviarCriacaoPeloModelo();
    envios.forEach((envio) => envio.flush(...indisponivel()));
    await t.atualizarAplicacao();
    t.criacao.criar();
    await t.atualizarAplicacao();
    const reenvios = t.controller.match((r) => r.method === 'POST');
    reenvios.forEach((req) => flushProblema(req, NAO_PROCESSAVEL, PROBLEMA_PESO_EXCEDE_MAXIMO));
    await t.atualizarAplicacao();
    return reenvios;
  }

  async function abrirEdicaoComPeso(peso: number): Promise<void> {
    t.edicao.pedirEdicao(RES_966);
    await t.atualizarAplicacao();
    areaDo(t.formularioDaEdicao().controls[0], 'MATEMATICA').controls.peso.setValue(peso);
    t.edicao.salvar();
    await t.atualizarAplicacao();
  }

  async function criarComPendenciaERecusa(): Promise<void> {
    await t.carregarUmaPagina([]);
    await t.abrirCadastroPreenchido();
    const [pendente, recusado, ...demais] = await t.enviarCriacaoPeloModelo();
    pendente?.flush(...indisponivel());
    flushProblema(recusado as TestRequest, NAO_PROCESSAVEL, PROBLEMA_PESO_EXCEDE_MAXIMO);
    responderCriacoes(demais);
    await t.atualizarAplicacao();
  }

  it('na criação, trava o grupo e a resolução e repete chave e dados', async () => {
    const original = await criarSemRespostaNoPrimeiro();

    expect(t.gruposDoCadastroDesabilitados()).toEqual([true, false, false, false]);
    expect(t.criacao.form.controls.resolucao.disabled).toBe(true);
    expect(t.criacao.erro()).toContain(AVISO_DO_ENVIO_PENDENTE);
    t.criacao.form.controls.baseLegalGlobal.setValue('Outra base');
    const reenvio = await t.reenviarCriacaoPeloModelo();
    conferirRepeticao(reenvio, original);
    responderCriacoes([reenvio]);
    await t.recarregarCom([]);
  });

  it('na criação, fechar e reabrir mantém a chave e os dados', async () => {
    const original = await criarSemRespostaNoPrimeiro();
    t.criacao.fechar();
    t.criacao.aoFechar();
    await t.recarregarCom([]);

    t.criacao.abrir();
    await t.atualizarAplicacao();

    expect(tituloDoAviso('cfg-pesos-enem-formulario')).toBe('Envio sem confirmação');
    expect(t.criacao.erro()).toBe(AVISO_DO_ENVIO_PENDENTE);
    expect(t.gruposDoCadastroDesabilitados()).toEqual([true, false, false, false]);
    const reenvio = await t.reenviarCriacaoPeloModelo();
    conferirRepeticao(reenvio, original);
    responderCriacoes([reenvio]);
    await t.recarregarCom([]);
  });

  it('na criação, a recusa definitiva do reenvio libera o grupo e troca a chave', async () => {
    const reenvios = await recusarReenviosDaCriacao();

    expect(t.gruposDoCadastroDesabilitados()).toEqual([false, false, false, false]);
    expect(t.criacao.form.controls.resolucao.disabled).toBe(false);
    const corrigidos = await t.enviarCriacaoPeloModelo();
    expect(corrigidos.map(chaveDe)).not.toContain(chaveDe(reenvios[0] as TestRequest));
    responderCriacoes(corrigidos);
    await t.recarregarCom([]);
  });

  it('na criação, mantém os dados do grupo pendente no aviso após validação inválida', async () => {
    await criarComPendenciaERecusa();
    t.criacao.form.controls.grupos.at(1).controls.baseLegal.setValue('');
    t.criacao.criar();
    await t.atualizarAplicacao();
    const aviso = t.elemento('cfg-pesos-enem-formulario ui-alert').textContent ?? '';
    const grupo = t.criacao.form.controls.grupos.at(0).getRawValue();
    expect(aviso).toContain(grupo.grupoCurso.rotulo);
    expect(aviso).toContain('envio sem resposta final');
    expect(aviso).toContain(`peso ${grupo.areas[0]?.peso}`);
    expect(aviso).toContain('sem corte');
    expect(aviso).toContain(grupo.baseLegal);
  });

  it('na edição, trava a linha e repete chave e dados', async () => {
    const original = await salvarSemRespostaNaPrimeira();

    expect(t.linhasEmEdicaoDesabilitadas()[0]).toBe(true);
    expect(t.edicao.erro()).toContain(AVISO_DO_ENVIO_PENDENTE);
    const reenvio = await reenviarEdicao();
    conferirRepeticao(reenvio, original);
    reenvio.flush(null, SEM_CORPO);
    await t.atualizarAplicacao();
  });

  it('na edição, fechar e reabrir devolve os dados enviados, travados, com a mesma chave', async () => {
    const original = await salvarSemRespostaNaPrimeira();
    await reabrirEdicaoDaResolucao();

    expect(tituloDoAviso('#grid-pe-bar')).toBe('Envio sem confirmação');
    const linha = t.formularioDaEdicao().controls[0];
    expect(linha?.disabled).toBe(true);
    expect(areaDo(linha, 'MATEMATICA').controls.peso.value).toBe(3);
    expect(t.edicao.erro()).toBe(AVISO_DO_ENVIO_PENDENTE);
    const reenvios = await reenviarGruposDaEdicao();
    conferirRepeticao(reenvios[0] as TestRequest, original);
    reenvios.forEach(confirmarSemCorpo);
    await t.atualizarAplicacao();
  });

  it('na edição, depois do sucesso o próximo envio diferente usa chave nova', async () => {
    const original = await salvarSemRespostaNaPrimeira();
    (await reenviarEdicao()).flush(null, SEM_CORPO);
    await t.atualizarAplicacao();

    await abrirEdicaoComPeso(4);
    const envios = t.controller.match((r) => r.method === 'PUT');

    expect(envios.map(chaveDe)).not.toContain(chaveDe(original));
    envios.forEach(confirmarSemCorpo);
    await t.atualizarAplicacao();
  });

  it('na criação, sem resposta em nenhum grupo, não afirma que não foram criados', async () => {
    await t.carregarUmaPagina([]);
    await t.abrirCadastroPreenchido();
    const envios = await t.enviarCriacaoPeloModelo();
    envios.forEach((envio) => envio.error(new ProgressEvent('error')));
    await t.atualizarAplicacao();

    expect(tituloDoAviso('cfg-pesos-enem-formulario')).toBe('Sem resposta do servidor');
    expect(t.criacao.erro()).toContain('4 de 4 grupo(s) ficaram sem resposta.');
    expect(t.criacao.erro()).not.toContain('não foram criados');
  });

  it('na edição, sem resposta em nenhum grupo, não afirma que não foram salvos', async () => {
    await t.carregarUmaPagina([...linhas966]);
    await abrirEdicaoComPeso(3);
    t.controller
      .match((r) => r.method === 'PUT')
      .forEach((envio) => envio.error(new ProgressEvent('error')));
    await t.atualizarAplicacao();

    expect(tituloDoAviso('#grid-pe-bar')).toBe('Sem resposta do servidor');
    expect(t.edicao.erro()).toContain('ficaram sem resposta.');
    expect(t.edicao.erro()).not.toContain('não foram salvos');
  });

  it('com duas respostas de recusa da API, mantém o título e a contagem', async () => {
    await criarComPendenciaERecusa();

    expect(tituloDoAviso('cfg-pesos-enem-formulario')).toBe('Não foi possível salvar');
    expect(t.criacao.erro()).toContain('2 de 4 grupo(s) não foram criados.');
  });

  it('na criação, o grupo sem resposta não é contado entre os não criados', async () => {
    await t.carregarUmaPagina([]);
    await t.abrirCadastroPreenchido();
    const [semResposta, recusado, ...demais] = await t.enviarCriacaoPeloModelo();
    semResposta?.error(new ProgressEvent('error'));
    flushProblema(recusado as TestRequest, NAO_PROCESSAVEL, PROBLEMA_PESO_EXCEDE_MAXIMO);
    responderCriacoes(demais);
    await t.atualizarAplicacao();

    expect(t.criacao.erro()).toContain('1 de 4 grupo(s) não foram criados.');
    expect(t.criacao.erro()).toContain('1 de 4 ficaram sem resposta.');
  });

  it('na edição, o grupo sem resposta não é contado entre os não salvos', async () => {
    await t.carregarUmaPagina([...linhas966]);
    await abrirEdicaoComPeso(3);
    const [semResposta, recusado, ...demais] = t.controller.match((r) => r.method === 'PUT');
    semResposta?.error(new ProgressEvent('error'));
    flushProblema(recusado as TestRequest, NAO_PROCESSAVEL, PROBLEMA_PESO_EXCEDE_MAXIMO);
    demais.forEach(confirmarSemCorpo);
    await t.atualizarAplicacao();

    expect(t.edicao.erro()).toContain('1 de 4 grupo(s) não foram salvos.');
    expect(t.edicao.erro()).toContain('1 de 4 ficaram sem resposta.');
  });
});
