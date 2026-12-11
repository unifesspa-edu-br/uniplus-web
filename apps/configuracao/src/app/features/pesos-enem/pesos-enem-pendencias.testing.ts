import { TestRequest } from '@angular/common/http/testing';
import { expect } from 'vitest';
import { RES_966, linhas966 } from './pesos-enem-exemplos.testing';
import {
  NAO_PROCESSAVEL,
  PROBLEMA_PESO_EXCEDE_MAXIMO,
  confirmarSemCorpo,
  flushProblema,
  recusa,
  responderCriacoes,
} from './pesos-enem-respostas.testing';
import { PaginaDeTeste, areaDo } from './pesos-enem.testing';

export async function prepararCriacaoPendente(t: PaginaDeTeste): Promise<void> {
  await t.carregarUmaPagina([]);
  await t.abrirCadastroPreenchido();
  const [primeiro, ...demais] = await t.enviarCriacaoPeloModelo();
  primeiro?.flush(...recusa(503, 'uniplus.internal.unexpected'));
  responderCriacoes(demais);
  await t.atualizarAplicacao();
  t.criacao.fechar();
  t.criacao.aoFechar();
}

export function removerResolucaoSemPendencia(t: PaginaDeTeste): void {
  t.remocao.descartar();
  t.remocao.pedir(RES_966);
  t.remocao.confirmar();
  const exclusoes = t.controller.match((r) => r.method === 'DELETE');
  expect(exclusoes).toHaveLength(4);
  exclusoes.forEach(confirmarSemCorpo);
}

export async function prepararEdicaoComGrupoPendente(t: PaginaDeTeste): Promise<TestRequest> {
  await t.carregarUmaPagina([...linhas966]);
  t.edicao.pedirEdicao(RES_966);
  await t.atualizarAplicacao();
  areaDo(t.formularioDaEdicao().controls[0], 'MATEMATICA').controls.peso.setValue(3);
  t.edicao.salvar();
  await t.atualizarAplicacao();
  const [primeiro, segundo, ...demais] = t.controller.match((r) => r.method === 'PUT');
  if (!primeiro || !segundo) throw new Error('grupos de edição ausentes');
  primeiro.flush(...recusa(503, 'uniplus.internal.unexpected'));
  flushProblema(segundo, NAO_PROCESSAVEL, PROBLEMA_PESO_EXCEDE_MAXIMO);
  demais.forEach(confirmarSemCorpo);
  await t.atualizarAplicacao();
  return primeiro;
}

export function conferirAvisoDoGrupoPendente(t: PaginaDeTeste): HTMLElement {
  const aviso = t.elemento('#pe-res-966-2026-g0-a0-peso-aviso');
  expect(aviso.textContent).toContain('Tecnológica');
  expect(aviso.textContent).toContain('envio sem resposta final');
  expect(aviso.textContent).toContain('Matemática e suas Tecnologias: peso 3');
  expect(aviso.textContent).toContain('corte sem corte');
  return aviso;
}

export async function reenviarGrupoPendente(
  t: PaginaDeTeste,
  primeiro: TestRequest,
): Promise<TestRequest> {
  t.edicao.salvar();
  await t.atualizarAplicacao();
  const reenvios = t.controller.match((r) => r.method === 'PUT');
  const reenvio = reenvios.find((r) => r.request.url === primeiro.request.url);
  if (!reenvio) throw new Error('reenvio do grupo pendente ausente');
  expect(reenvio.request.headers.get('Idempotency-Key')).toBe(
    primeiro.request.headers.get('Idempotency-Key'),
  );
  reenvios.filter((r) => r !== reenvio).forEach(confirmarSemCorpo);
  return reenvio;
}

export function conferirNovasChavesPorGrupo(primeiro: TestRequest[], segundo: TestRequest[]): void {
  expect(segundo).toHaveLength(primeiro.length);
  expect(primeiro.length).toBeGreaterThan(0);
  for (const requisicao of segundo) {
    const grupo = (requisicao.request.body as { grupoCurso: string }).grupoCurso;
    const anterior = primeiro.find(
      (r) => (r.request.body as { grupoCurso: string }).grupoCurso === grupo,
    );
    expect(anterior, `grupo ${grupo} ausente no primeiro envio`).toBeDefined();
    expect(requisicao.request.headers.get('Idempotency-Key')).not.toBe(
      anterior?.request.headers.get('Idempotency-Key'),
    );
  }
}
