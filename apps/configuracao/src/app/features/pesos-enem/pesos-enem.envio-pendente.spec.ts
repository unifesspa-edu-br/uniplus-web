import type { TestRequest } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AVISO_DO_ENVIO_PENDENTE } from '../../shared/escrita';
import { RES_805, linhas805 } from './pesos-enem-exemplos.testing';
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
    await t.carregarUmaPagina([...linhas805]);
    t.edicao.pedirEdicao(RES_805);
    await t.atualizarAplicacao();
    areaDo(t.formularioDaEdicao().controls[0], 'MATEMATICA').controls.peso.setValue(3);
    t.edicao.salvar();
    await t.atualizarAplicacao();
    const [primeira, ...demais] = linhas805.map((linha) =>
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
    t.edicao.pedirEdicao(RES_805);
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
    t.edicao.pedirEdicao(RES_805);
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
});
