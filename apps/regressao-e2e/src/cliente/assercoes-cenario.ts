import { conferirCodigosDosTermos } from './termos-da-tela';
import { ORDEM_LISTA_DE_ESPERA } from '../config/tipos';
import { ErroMensagemSegura } from '../relatorio/erro-mensagem-segura';
import { expect, type APIRequestContext, type TestInfo } from '@playwright/test';
import { carregarConfiguracaoAmbiente } from '../config/ambiente';
import { executarComMotivoSeguro } from '../relatorio/erro-mensagem-segura';
import { codigosDasModalidades, executarCenarioViaApi } from './execucao-cenario';
import type { CenarioRegressao, ConfiguracaoAmbienteRegressao } from '../config/tipos';
import type { ResultadoCenarioExecutado } from './execucao-cenario';
import { descreverEnvio, recusaEsperada } from './conferencia-de-recusa';

const PADRAO_SHA256 = /^[a-f0-9]{64}$/i;
const PADRAO_CPF_MASCARADO = /^\*\*\*\.\d{3}\.\d{3}-\*\*$/;

function verificarFormatoComprovante(exec: ResultadoCenarioExecutado): void {
  expect(PADRAO_SHA256.test(exec.comprovante?.inscricao?.envio.hashIntegridade ?? '')).toBe(true);
  expect(PADRAO_CPF_MASCARADO.test(exec.comprovante?.candidato?.cpfMascarado ?? '')).toBe(true);
}

function verificarIntegridadeComprovante(exec: ResultadoCenarioExecutado): void {
  const { comprovante, envio } = exec;
  expect(comprovante).not.toBeNull();
  const inscricao = comprovante?.inscricao;
  const recibo = envio.recibo;
  expect(inscricao?.vale).toBe(true);
  expect(inscricao?.numero === recibo?.numeroDoComprovante).toBe(true);
  expect(inscricao?.envio.numeroInscricao === recibo?.numeroInscricao).toBe(true);
  verificarFormatoComprovante(exec);
}

function listasIguais(acontecidas: readonly string[], esperadas: readonly string[]): boolean {
  const ordenadas = [...acontecidas].sort();
  return (
    ordenadas.length === esperadas.length && ordenadas.every((item, i) => item === esperadas[i])
  );
}

function verificarModalidades(cenario: CenarioRegressao, exec: ResultadoCenarioExecutado): void {
  const esperadas = cenario.expectativa.modalidadesEsperadas;
  if (!esperadas) {
    return;
  }
  const ordenadas = [...esperadas].sort();
  const daAvaliacao = codigosDasModalidades(exec.avaliacao);
  expect(listasIguais(daAvaliacao, ordenadas), 'Modalidades da avaliação divergentes.').toBe(true);
  const primeiraOpcao = exec.comprovante?.escolhasDeCurso?.opcoesDeCurso.find((o) => o.ordem === 1);
  const doComprovante = primeiraOpcao?.modalidades?.map((m) => m.codigo) ?? [];
  expect(listasIguais(doComprovante, ordenadas), 'Modalidades do comprovante divergentes.').toBe(
    true,
  );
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
  expect(ordemGravada).toBe(ORDEM_LISTA_DE_ESPERA[esperada]);
}

function verificarTermos(cenario: CenarioRegressao, exec: ResultadoCenarioExecutado): void {
  conferirCodigosDosTermos(
    exec.termosAceitosGravados,
    cenario.expectativa.termosEsperados ?? [],
    cenario.expectativa.termosAusentes ?? [],
  );
}

function verificarRecusa(cenario: CenarioRegressao, exec: ResultadoCenarioExecutado): void {
  expect(recusaEsperada(exec.envio, cenario.expectativa), descreverEnvio(exec.envio)).toBe(true);
}

function conferir(nome: string, acao: () => void): void {
  try {
    acao();
  } catch {
    throw new ErroMensagemSegura(`Conferência falhou: ${nome}.`);
  }
}

function verificarAceite(cenario: CenarioRegressao, exec: ResultadoCenarioExecutado): void {
  conferir('recibo', () => expect(exec.envio.recibo?.inscricaoId).toBeTruthy());
  conferir('comprovante', () => verificarIntegridadeComprovante(exec));
  conferir('modalidades', () => verificarModalidades(cenario, exec));
  conferir('FADA', () => verificarFada(cenario, exec));
  conferir('lista de espera', () => verificarListaDeEspera(cenario, exec));
  conferir('termos', () => verificarTermos(cenario, exec));
}

export function verificarResultadoDoCenario(
  cenario: CenarioRegressao,
  exec: ResultadoCenarioExecutado,
): void {
  if (exec.envio.status !== cenario.expectativa.statusHttp)
    throw new Error(`Conferência falhou: status HTTP. ${descreverEnvio(exec.envio)}`);
  if (cenario.expectativa.aceita) {
    verificarAceite(cenario, exec);
    return;
  }
  conferirRecusa(cenario, exec);
}

function conferirRecusa(cenario: CenarioRegressao, exec: ResultadoCenarioExecutado): void {
  try {
    verificarRecusa(cenario, exec);
  } catch {
    throw new Error(`Conferência falhou: recusa. ${descreverEnvio(exec.envio)}`);
  }
}

export async function executarEVerificarCenario(
  request: APIRequestContext,
  config: ConfiguracaoAmbienteRegressao,
  cenario: CenarioRegressao,
  testInfo: TestInfo,
): Promise<ResultadoCenarioExecutado> {
  const executado = await executarCenarioViaApi(request, config, cenario, testInfo);
  verificarResultadoDoCenario(cenario, executado);
  return executado;
}

export async function executarEConferirCenario(
  request: APIRequestContext,
  cenario: CenarioRegressao,
  testInfo: TestInfo,
): Promise<void> {
  await executarComMotivoSeguro(testInfo, async () => {
    const config = carregarConfiguracaoAmbiente();
    await executarEVerificarCenario(request, config, cenario, testInfo);
  });
}
