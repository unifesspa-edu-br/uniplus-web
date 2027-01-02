import type { EtapaPontuada } from '../../processo-seletivo.models';
import { localDaRecusa, type LocalDaRecusa } from '../../shared/recusas/local-da-recusa';
import { localDaBancaEnviada } from '../../shared/bancas/campo-da-banca';
import { nomeDaBancaNoLugar } from '../../shared/bancas/nome-do-campo-da-banca';
import {
  NOME_DO_CONTROLE_DO_RECURSO,
  PUBLICACAO_DO_RECURSO_DA_ETAPA,
} from '../../shared/recusas/nome-do-controle-do-recurso';
import type { ControleDoRecurso } from '../../shared/recusas/controle-do-recurso';
import { campoDaRecusaDaEtapa } from './campo-da-etapa';
import { NOME_DO_CAMPO_DA_ETAPA, nomeDaEtapa, nomeDaPosicao } from './nome-do-campo-da-etapa';

const NOME_DO_CONTROLE_DO_RECURSO_DA_ETAPA = {
  ...NOME_DO_CONTROLE_DO_RECURSO,
  ancora: PUBLICACAO_DO_RECURSO_DA_ETAPA,
};

function nomeDoItem(grupo: string, indice: string, controle: string): string {
  const item = grupo === 'itensDeAvaliacao';
  const nome = item
    ? NOME_DO_CAMPO_DA_ETAPA[controle === 'rotulo' ? 'rotuloDoItem' : 'pontuacaoMaximaDoItem']
    : NOME_DO_CAMPO_DA_ETAPA[controle === 'rotulo' ? 'rotuloDoNivel' : 'fracaoDoNivel'];
  return `${nomeDaPosicao(item ? 'Item' : 'Nível', Number(indice))} — ${nome}`;
}

function nomeDoCampo(campo: string): string | undefined {
  const [grupo, indice, controle] = campo.split('.');
  if (grupo === 'recursos' && indice !== undefined) {
    const nome = NOME_DO_CONTROLE_DO_RECURSO_DA_ETAPA[controle as ControleDoRecurso];
    return nome === undefined
      ? `Recurso ${Number(indice) + 1}`
      : `Recurso ${Number(indice) + 1} — ${nome}`;
  }
  if ((grupo === 'itensDeAvaliacao' || grupo === 'escalaDeAtendimento') && indice !== undefined) {
    return nomeDoItem(grupo, indice, controle);
  }
  return NOME_DO_CAMPO_DA_ETAPA[campo as keyof typeof NOME_DO_CAMPO_DA_ETAPA];
}

/** O nome da etapa que abre a linha do resumo, com a posição contada de 0. */
export function tituloDaEtapa(etapa: EtapaPontuada, posicao: number): string {
  const nome = nomeDaEtapa(etapa.nome, posicao);
  return etapa.nome === '' ? nome.charAt(0).toUpperCase() + nome.slice(1) : nome;
}

/** «{etapa} — {campo}», ou só «{etapa}» quando o controle não tem nome na tela. */
export function lugarNaEtapaComControle(titulo: string, controle: string | null): string {
  const lugar = controle === null ? undefined : nomeDoCampo(controle);
  return lugar === undefined ? titulo : `${titulo} — ${lugar}`;
}

/**
 * O lugar que o resumo da recusa diz para o `field`, ou `undefined` quando o `field` não aponta uma
 * etapa que a gravação enviou. A banca da recusa é nomeada como o cartão dela mostra.
 */
export function lugarDaRecusaNaEtapa(
  campo: string,
  enviadas: readonly EtapaPontuada[],
): string | undefined {
  const local = localDaRecusa(campo);
  if (local === null || local.dono !== 'etapa') return undefined;
  const etapa = enviadas[local.indice];
  if (etapa === undefined) return undefined;
  return lugarDaEtapaEnviada(tituloDaEtapa(etapa, local.indice), local, etapa);
}

/** O lugar na etapa enviada: o campo que a tela dá à recusa e o nome da banca que a recusa aponta. */
function lugarDaEtapaEnviada(titulo: string, local: LocalDaRecusa, etapa: EtapaPontuada): string {
  const bancas = etapa.bancas;
  const comBanca = localDaBancaEnviada(local, 'bancas', bancas);
  const controle = campoDaRecusaDaEtapa(comBanca.local);
  const daBanca = controle === null ? undefined : nomeDaBancaNoLugar(controle, 'bancas', bancas);
  const semBanca = lugarNaEtapaComControle(titulo, controle);
  return daBanca === undefined ? semBanca : `${titulo} — ${daBanca}`;
}
