import { FASE_SEM_NOME, FASE_SEM_NOME_INFORMADO } from './nome-da-fase';
import { ETAPA_SEM_NOME_INFORMADO } from './nome-da-etapa';

type Parte = { chave: string; tipoFaseNome?: string; nome?: string; tipoEtapaNome?: string };
type Contexto = 'padrao' | 'diferencas' | 'recuperacao';

export function identidadeDaParte(
  tipo: 'fase' | 'etapa',
  parte: Parte,
  contexto: Contexto = 'padrao',
) {
  return { chave: parte.chave, nome: nomeDaParte(tipo, parte, contexto) };
}

function nomeDaParte(tipo: 'fase' | 'etapa', parte: Parte, contexto: Contexto): string {
  if (contexto === 'recuperacao') return nomeNaRecuperacao(parte);
  if (contexto === 'diferencas') return nomeNasDiferencas(tipo, parte);
  return tipo === 'fase'
    ? parte.tipoFaseNome?.trim() || FASE_SEM_NOME_INFORMADO
    : parte.nome?.trim() || parte.tipoEtapaNome?.trim() || ETAPA_SEM_NOME_INFORMADO;
}

function nomeNasDiferencas(tipo: 'fase' | 'etapa', parte: Parte): string {
  return tipo === 'fase'
    ? (parte.tipoFaseNome ?? FASE_SEM_NOME)
    : (parte.nome ?? parte.tipoEtapaNome ?? 'Etapa sem nome');
}

function nomeNaRecuperacao(parte: Parte): string {
  return parte.nome || parte.tipoEtapaNome || parte.tipoFaseNome || 'Parte sem nome';
}
