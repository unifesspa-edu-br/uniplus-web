import type { FaseDoCronograma } from '../../processo-seletivo.models';
import { localDaRecusa, type LocalDaRecusa } from '../../shared/recusas/local-da-recusa';
import { NOME_DO_CONTROLE_DO_RECURSO } from '../../shared/recusas/nome-do-controle-do-recurso';
import type { ControleDoRecurso } from '../../shared/recusas/controle-do-recurso';
import { lugarDaRecusaNaHomologacao } from './homologacao/lugar-da-recusa-na-homologacao';
import { campoDaRecusaDaFase } from './campo-da-fase';
import { NOME_DO_CAMPO_DA_FASE, nomeDaPublicacao } from './nome-do-campo-da-fase';
import { localDaBancaEnviada } from '../../shared/bancas/campo-da-banca';
import { nomeDaBancaNoLugar } from '../../shared/bancas/nome-do-campo-da-banca';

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
 * «{fase} — {campo}», ou só «{fase}» quando o controle não tem nome na tela. `campo` é o `field`
 * recebido: a recusa das condições é da fase inteira.
 */
export function lugarNaFaseComControle(
  titulo: string,
  campo: string,
  controle: string | null,
): string {
  if (/\.condicoes$/i.test(campo) || controle === null) return titulo;
  const nome = nomeDoCampo(controle);
  return nome === undefined ? titulo : `${titulo} — ${nome}`;
}

/**
 * O lugar que o resumo da recusa diz para o `field`, ou `undefined` quando o `field` não aponta uma
 * fase que a gravação enviou. A banca da recusa é nomeada como o cartão dela mostra.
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
  return lugarDaFaseEnviada(nomeDaFase(fase, local.indice), campo, local, fase);
}

/** O lugar na fase enviada: o campo que a tela dá à recusa e o nome da banca que a recusa aponta. */
function lugarDaFaseEnviada(
  titulo: string,
  campo: string,
  local: LocalDaRecusa,
  fase: FaseDoCronograma,
): string {
  const bancas = fase.bancasRequeridas;
  const comBanca = localDaBancaEnviada(local, 'bancasRequeridas', bancas);
  const controle = campoDaRecusaDaFase(comBanca.local);
  const daBanca =
    controle === null ? undefined : nomeDaBancaNoLugar(controle, 'bancasRequeridas', bancas);
  const semBanca = lugarNaFaseComControle(titulo, campo, controle);
  return daBanca === undefined ? semBanca : `${titulo} — ${daBanca}`;
}
