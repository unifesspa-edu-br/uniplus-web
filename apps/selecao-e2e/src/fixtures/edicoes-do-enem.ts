import type { Request } from '@playwright/test';
import type { Cenario, Registro, RespostaSimulada } from './notas-do-enem';

function dadosDaEdicao(edicao: string) {
  return {
    edicao,
    totalDeInscricoes: 0,
    encerramentoDasInscricoes: null,
    situacao: 'POR_FAZER',
    ultimoEnvio: null,
    partesRecebidas: 0,
    totalDeOcorrencias: 0,
    conflitosPendentes: 0,
  };
}

export function responderConsultaDeEdicoes(
  requisicao: Request,
  escopo: string,
  cenario: Cenario,
  registro: Registro,
): RespostaSimulada | undefined {
  const caminho = escopo.slice(0, escopo.lastIndexOf('/'));
  if (requisicao.method() !== 'GET' || new URL(requisicao.url()).pathname !== caminho) return;
  registro.consultasDeEdicoes.push(requisicao.url());
  return cenario.respostaDasEdicoes ?? respostaDasEdicoes(cenario.edicoes ?? ['2024', '2025']);
}

function respostaDasEdicoes(edicoes: readonly string[]): RespostaSimulada {
  return {
    status: 200,
    contentType: 'application/vnd.uniplus.edicao-do-enem.v1+json',
    body: JSON.stringify(edicoes.map(dadosDaEdicao)),
  };
}
