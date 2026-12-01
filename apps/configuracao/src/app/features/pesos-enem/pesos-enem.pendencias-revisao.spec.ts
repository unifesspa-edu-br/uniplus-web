import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { RES_805, linhas805 } from './pesos-enem-exemplos.testing';
import {
  NAO_PROCESSAVEL,
  PROBLEMA_PESO_EXCEDE_MAXIMO,
  SEM_CORPO,
  flushProblema,
  responderCriacoes,
} from './pesos-enem-respostas.testing';
import { PaginaDeTeste, areaDo } from './pesos-enem.testing';
import {
  conferirAvisoDoGrupoPendente,
  conferirNovasChavesPorGrupo,
  prepararCriacaoPendente,
  prepararEdicaoComGrupoPendente,
  reenviarGrupoPendente,
  removerResolucaoSemPendencia,
} from './pesos-enem-pendencias.testing';

describe('Pendências dos pesos do ENEM', () => {
  let t: PaginaDeTeste;
  beforeEach(() => {
    t = new PaginaDeTeste();
  });
  afterEach(() => t.verificar());

  it('impede remover resolução com criação pendente e permite outra resolução', async () => {
    await prepararCriacaoPendente(t);
    const criadas = linhas805.map((linha) => ({ ...linha, resolucao: 'Res. 900/2026' }));
    await t.recarregarCom([...criadas, ...linhas805]);
    t.remocao.pedir('Res. 900/2026');
    t.remocao.confirmar();
    await t.atualizarAplicacao();
    expect(t.remocao.erro()).toContain('Reenvie os dados ou aguarde');
    expect(t.elementoDaPagina.textContent).toContain('Há um envio sem resposta final');
    t.controller.expectNone((r) => r.method === 'DELETE');
    removerResolucaoSemPendencia(t);
    await t.recarregarCom(criadas);
  });

  it('reabre a edição com foco no aviso e apresenta grupo e valores travados', async () => {
    await prepararEdicaoComGrupoPendente(t);
    t.edicao.cancelar();
    t.edicao.pedirEdicao(RES_805);
    await t.atualizarAplicacao();
    expect(document.activeElement).toBe(conferirAvisoDoGrupoPendente(t));
    t.remocao.pedir(RES_805);
    t.remocao.confirmar();
    expect(t.remocao.erro()).toContain('Reenvie os dados ou aguarde');
    t.controller.expectNone((r) => r.method === 'DELETE');
  });

  it('mantém o aviso e os valores travados ao salvar com outro grupo inválido', async () => {
    await prepararEdicaoComGrupoPendente(t);
    areaDo(t.formularioDaEdicao().controls[1], 'MATEMATICA').controls.peso.setValue(-1);
    await t.acionar(t.botao('Salvar'));
    conferirAvisoDoGrupoPendente(t);
    t.controller.expectNone((r) => r.method === 'PUT');
  });

  it('após recusa definitiva na edição, envia com nova chave', async () => {
    const primeiro = await prepararEdicaoComGrupoPendente(t);
    const reenvio = await reenviarGrupoPendente(t, primeiro);
    flushProblema(reenvio, NAO_PROCESSAVEL, PROBLEMA_PESO_EXCEDE_MAXIMO);
    await t.atualizarAplicacao();
    areaDo(t.formularioDaEdicao().controls[0], 'MATEMATICA').controls.peso.setValue(4);
    t.edicao.salvar();
    await t.atualizarAplicacao();
    const novo = t.controller.expectOne((r) => r.method === 'PUT');
    expect(novo.request.headers.get('Idempotency-Key')).not.toBe(
      reenvio.request.headers.get('Idempotency-Key'),
    );
    novo.flush(null, SEM_CORPO);
    await t.atualizarAplicacao();
  });

  it('após sucesso na criação, novo envio diferente usa nova chave', async () => {
    await t.carregarUmaPagina([]);
    await t.abrirCadastroPreenchido();
    const primeiro = await t.enviarCriacaoPeloModelo();
    responderCriacoes(primeiro);
    await t.recarregarCom([]);
    await t.abrirCadastroPreenchido();
    t.criacao.form.controls.resolucao.setValue('Res. 901/2026');
    const segundo = await t.enviarCriacaoPeloModelo();
    conferirNovasChavesPorGrupo(primeiro, segundo);
    responderCriacoes(segundo);
    await t.recarregarCom([]);
  });
});
