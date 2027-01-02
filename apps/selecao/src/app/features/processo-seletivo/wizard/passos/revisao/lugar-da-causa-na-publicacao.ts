import { identificadoresDoErro, type ProblemValidationError } from '@uniplus/shared-core/http';

import type { FaseDoCronograma } from '../../processo-seletivo.models';
import {
  lugarDaRecusaDaPublicacao,
  type CronogramaConferido,
  type LugarDaRecusaDaPublicacao,
} from '../../shared/recusas/lugar-da-recusa-da-publicacao';
import type { LugarDoCampo } from '../../shared/recusas/texto-da-recusa-no-resumo';
import { nomeDaBancaNoLugar } from '../../shared/bancas/nome-do-campo-da-banca';
import { lugarNaEtapaComControle, tituloDaEtapa } from '../cronograma/lugar-da-recusa-na-etapa';
import { lugarNaFaseComControle } from '../fase/lugar-da-recusa-na-fase';
import { nomeDaFase } from '../fase/nome-do-campo-da-fase';
import { eRecusaDaProvaPresencial } from '../prova-presencial/recusas-da-publicacao-na-prova-presencial.service';
import { campoDasVagasNaRecusa } from '../vagas/ida-ao-campo-das-vagas';
import { lugarNoPreenchimento } from '../vagas/lugar-da-recusa-das-vagas';
import { lugarDoCampoDoPedido } from './onde-corrigir-a-recusa';

type NomeDoTipoDeFase = (tipoFaseId: string) => string | undefined;

const BLOCO_DO_PREENCHIMENTO = /^\/?preenchimentoDasVagas[./]?/;

/** O preenchimento das vagas vem como ponteiro (`/a/0`) ou com pontos e colchetes (`a[0]`). */
function lugarNasVagas(campo: string): string | undefined {
  if (campoDasVagasNaRecusa(campo) === null) return undefined;
  const noBloco = campo.replace(BLOCO_DO_PREENCHIMENTO, '');
  return lugarNoPreenchimento(noBloco.replace(/\/(\d+)/g, '[$1]').replaceAll('/', '.'));
}

function lugarNaProvaPresencial(campo: string, codigo: string): string | undefined {
  return eRecusaDaProvaPresencial({ campo, codigo }) ? 'Prova presencial' : undefined;
}

function tituloDaFase(fase: FaseDoCronograma, nomeDoTipo: NomeDoTipoDeFase): string {
  return nomeDaFase(fase.ordem, nomeDoTipo(fase.tipoFaseId));
}

function nomeNaFase(
  lugar: LugarDaRecusaDaPublicacao,
  campo: string,
  cronograma: CronogramaConferido,
  nomeDoTipo: NomeDoTipoDeFase,
): string | undefined {
  if (lugar.tipo !== 'fase') return undefined;
  const fase = cronograma.fases.find((candidata) => candidata.codigo === lugar.codigo);
  if (fase === undefined) return undefined;
  const titulo = tituloDaFase(fase, nomeDoTipo);
  const daBanca = nomeDaBancaNoLugar(lugar.campo, 'bancasRequeridas', fase.bancasRequeridas);
  const semBanca = lugarNaFaseComControle(titulo, campo, lugar.campo);
  return daBanca === undefined ? semBanca : `${titulo} — ${daBanca}`;
}

function nomeNaEtapa(
  lugar: LugarDaRecusaDaPublicacao,
  cronograma: CronogramaConferido,
): string | undefined {
  if (lugar.tipo !== 'etapa') return undefined;
  const posicao = cronograma.etapas.findIndex((etapa) => etapa.id === lugar.etapaId);
  const titulo = tituloDaEtapa(cronograma.etapas[posicao], posicao);
  const daBanca = nomeDaBancaNoLugar(lugar.campo, 'bancas', cronograma.etapas[posicao].bancas);
  const semBanca = lugarNaEtapaComControle(titulo, lugar.campo);
  return daBanca === undefined ? semBanca : `${titulo} — ${daBanca}`;
}

function nomeNoCronograma(
  lugar: LugarDaRecusaDaPublicacao,
  campo: string,
  cronograma: CronogramaConferido,
  nomeDoTipo: NomeDoTipoDeFase,
): string | undefined {
  if (lugar.tipo === 'passo') return undefined;
  if (lugar.tipo === 'fase') return nomeNaFase(lugar, campo, cronograma, nomeDoTipo);
  if (lugar.tipo === 'etapa') return nomeNaEtapa(lugar, cronograma);
  const posicao = cronograma.etapas.findIndex((etapa) => etapa.id === lugar.etapaId);
  return lugarNaEtapaComControle(tituloDaEtapa(cronograma.etapas[posicao], posicao), null);
}

/**
 * O nome na tela do lugar que o `field` de uma causa da publicação aponta: o campo do pedido, o
 * preenchimento das vagas, a prova presencial ou a fase ou etapa que os identificadores da causa
 * apontam. A posição que a API deu nunca escolhe a fase nem a etapa.
 */
export function lugarDaCausaNaPublicacao(
  cronograma: CronogramaConferido,
  nomeDoTipo: NomeDoTipoDeFase,
): LugarDoCampo {
  const doCronograma = (campo: string, causa: ProblemValidationError) => {
    const identificadores = identificadoresDoErro(causa);
    const lugar = lugarDaRecusaDaPublicacao({ campo, identificadores }, cronograma);
    return lugar === null ? undefined : nomeNoCronograma(lugar, campo, cronograma, nomeDoTipo);
  };
  return (campo, codigo, causa) =>
    lugarDoCampoDoPedido(campo) ??
    lugarNasVagas(campo) ??
    lugarNaProvaPresencial(campo, codigo) ??
    doCronograma(campo, causa);
}
