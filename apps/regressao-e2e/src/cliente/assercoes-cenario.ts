import { expect } from '@playwright/test';
import type { CenarioRegressao } from '../config/tipos';
import type { ResultadoCenarioExecutado } from './execucao-cenario';

const PADRAO_SHA256 = /^[a-f0-9]{64}$/i;
const PADRAO_CPF_MASCARADO = /^\*\*\*\.\d{3}\.\d{3}-\*\*$/;

function verificarIntegridadeComprovante(exec: ResultadoCenarioExecutado): void {
  const { comprovante, envio } = exec;
  expect(comprovante).not.toBeNull();
  const inscricao = comprovante?.inscricao;
  const recibo = envio.recibo;
  expect(inscricao?.vale).toBe(true);
  expect(inscricao?.numero).toBe(recibo?.numeroDoComprovante);
  expect(inscricao?.envio.numeroInscricao).toBe(recibo?.numeroInscricao);
  expect(inscricao?.envio.hashIntegridade).toMatch(PADRAO_SHA256);
  expect(comprovante?.candidato?.cpfMascarado).toMatch(PADRAO_CPF_MASCARADO);
}

function verificarModalidades(cenario: CenarioRegressao, exec: ResultadoCenarioExecutado): void {
  const esperadas = cenario.expectativa.modalidadesEsperadas;
  if (!esperadas) {
    return;
  }
  const ordenadas = [...esperadas].sort();
  const daAvaliacao = exec.avaliacao.modalidades?.itens.map((m) => m.codigo) ?? [];
  expect([...daAvaliacao].sort()).toEqual(ordenadas);
  const primeiraOpcao = exec.comprovante?.escolhasDeCurso?.opcoesDeCurso.find((o) => o.ordem === 1);
  const doComprovante = primeiraOpcao?.modalidades?.map((m) => m.codigo) ?? [];
  expect([...doComprovante].sort()).toEqual(ordenadas);
}

function verificarFada(cenario: CenarioRegressao, exec: ResultadoCenarioExecutado): void {
  if (cenario.expectativa.fadaEsperado === undefined) {
    return;
  }
  expect(exec.fadaGravado).toBe(cenario.expectativa.fadaEsperado);
}

function verificarListaDeEspera(cenario: CenarioRegressao, exec: ResultadoCenarioExecutado): void {
  const esperada = cenario.expectativa.listaDeEsperaEsperada;
  if (!esperada) {
    return;
  }
  const ordemGravada = exec.comprovante?.escolhasDeCurso?.ordemDaOpcaoNaListaDeEspera ?? null;
  const mapa = { PRIMEIRA: 1, SEGUNDA: 2, NENHUMA: null } as const;
  expect(ordemGravada).toBe(mapa[esperada]);
}

function verificarTermos(cenario: CenarioRegressao, exec: ResultadoCenarioExecutado): void {
  for (const codigo of cenario.expectativa.termosEsperados ?? []) {
    expect(exec.termosAceitosGravados).toContain(codigo);
  }
  for (const codigo of cenario.expectativa.termosAusentes ?? []) {
    expect(exec.termosAceitosGravados).not.toContain(codigo);
  }
}

function verificarRecusa(cenario: CenarioRegressao, exec: ResultadoCenarioExecutado): void {
  const problema = exec.envio.problema;
  expect(problema).toBeDefined();
  if (cenario.expectativa.codigoErroEsperado) {
    const codigos = [problema?.code, ...(problema?.errors ?? []).map((e) => e.code)].filter(
      Boolean,
    );
    expect(codigos).toContain(cenario.expectativa.codigoErroEsperado);
  }
  if (cenario.expectativa.campoErroEsperado) {
    const campos = (problema?.errors ?? []).map((e) => e.field).filter(Boolean);
    expect(campos).toContain(cenario.expectativa.campoErroEsperado);
  }
}

function verificarAceite(cenario: CenarioRegressao, exec: ResultadoCenarioExecutado): void {
  expect(exec.envio.recibo?.inscricaoId).toBeTruthy();
  verificarIntegridadeComprovante(exec);
  verificarModalidades(cenario, exec);
  verificarFada(cenario, exec);
  verificarListaDeEspera(cenario, exec);
  verificarTermos(cenario, exec);
}

export function verificarResultadoDoCenario(
  cenario: CenarioRegressao,
  exec: ResultadoCenarioExecutado,
): void {
  expect(exec.envio.status).toBe(cenario.expectativa.statusHttp);
  if (cenario.expectativa.aceita) {
    verificarAceite(cenario, exec);
    return;
  }
  verificarRecusa(cenario, exec);
}
