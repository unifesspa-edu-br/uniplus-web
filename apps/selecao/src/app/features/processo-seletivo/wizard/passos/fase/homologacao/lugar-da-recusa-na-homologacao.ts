import { lugarNaHomologacao } from './campo-da-homologacao';
import {
  NOME_DO_CONTROLE_DA_HOMOLOGACAO,
  nomeDaAlternativa,
  nomeDaCondicao,
} from './nome-do-controle-da-homologacao';

/** «Alternativa N — Condição M — {controle}» do campo recusado, ou `undefined` se o campo não nomeia uma alternativa. */
export function lugarDaRecusaNaHomologacao(campo: string): string | undefined {
  if (campo === 'homologacao.resultado') return NOME_DO_CONTROLE_DA_HOMOLOGACAO.resultado;
  const { alternativa, condicao, controle } = lugarNaHomologacao(campo);
  if (alternativa === null || !Number.isInteger(alternativa)) return undefined;
  const partes = [nomeDaAlternativa(alternativa)];
  if (condicao !== null && controle !== null) {
    partes.push(nomeDaCondicao(condicao), NOME_DO_CONTROLE_DA_HOMOLOGACAO[controle]);
  }
  return partes.join(' — ');
}
