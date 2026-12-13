import { FASE_SEM_NOME_INFORMADO } from './nome-da-fase';
import { ETAPA_SEM_NOME_INFORMADO } from './nome-da-etapa';

type Parte = { chave: string; tipoFaseNome?: string; nome?: string; tipoEtapaNome?: string };

export function identidadeDaParte(tipo: 'fase' | 'etapa', parte: Parte) {
  const nome =
    tipo === 'fase'
      ? parte.tipoFaseNome?.trim() || FASE_SEM_NOME_INFORMADO
      : parte.nome?.trim() || parte.tipoEtapaNome?.trim() || ETAPA_SEM_NOME_INFORMADO;
  return { chave: parte.chave, nome };
}
