import type { FaseDoCronograma } from '../../processo-seletivo.models';
import { localDaRecusa } from '../../shared/recusas/local-da-recusa';
import { NOME_DO_CONTROLE_DO_RECURSO } from '../../shared/recusas/nome-do-controle-do-recurso';
import type { ControleDoRecurso } from '../../shared/recusas/controle-do-recurso';
import { lugarDaRecusaNaHomologacao } from './homologacao/lugar-da-recusa-na-homologacao';
import { campoDaRecusaDaFase } from './campo-da-fase';
import { NOME_DO_CAMPO_DA_FASE, nomeDaPublicacao } from './nome-do-campo-da-fase';

function nomeDaLinhaDePublicacao(indice: string, controle: string | undefined): string {
  const publicacao = nomeDaPublicacao(Number(indice));
  return controle === 'papel' ? `${publicacao} — ${NOME_DO_CAMPO_DA_FASE.papel}` : publicacao;
}

function nomeDoCampo(campo: string): string | undefined {
  const [grupo, indice, controle] = campo.split('.');
  if (grupo === 'homologacao') return lugarDaRecusaNaHomologacao(campo);
  if (grupo === 'recurso') return NOME_DO_CONTROLE_DO_RECURSO[indice as ControleDoRecurso];
  if (grupo === 'produtos' && indice !== undefined) {
    return nomeDaLinhaDePublicacao(indice, controle);
  }
  return NOME_DO_CAMPO_DA_FASE[campo as keyof typeof NOME_DO_CAMPO_DA_FASE];
}

/**
 * O lugar que o resumo da recusa diz para o `field`: «{fase} — {campo}», só «{fase}» quando o campo
 * não tem nome na tela, ou `undefined` quando o `field` não aponta uma fase que a gravação enviou.
 */
export function lugarDaRecusaNaFase(
  campo: string,
  enviadas: readonly FaseDoCronograma[],
  nomeDaFase: (fase: FaseDoCronograma, posicao: number) => string,
): string | undefined {
  const local = localDaRecusa(campo);
  if (local === null || local.dono !== 'fase') return undefined;
  const fase = enviadas[local.indice];
  if (fase === undefined) return undefined;
  const titulo = nomeDaFase(fase, local.indice);
  if (/\.condicoes$/i.test(campo)) return titulo;
  const controle = campoDaRecusaDaFase(local);
  const nome = controle === null ? undefined : nomeDoCampo(controle);
  return nome === undefined ? titulo : `${titulo} — ${nome}`;
}
