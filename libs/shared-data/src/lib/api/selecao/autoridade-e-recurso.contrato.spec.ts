import { expect, it } from 'vitest';
import type { components } from './schema';
import type {
  DocumentoDaConfiguracaoCronogramaFase,
  DocumentoDaConfiguracaoPublicacaoPrevista,
} from './campos-novos-da-configuracao';

type Publicacao = components['schemas']['DocumentoDaConfiguracaoComunsPublicacaoPrevista'];
type Fase = components['schemas']['DocumentoDaConfiguracaoCronogramaRegraRecurso'];
type Recurso = components['schemas']['DocumentoDaConfiguracaoEtapasRecursoDaEtapa'];
type Etapa = components['schemas']['DocumentoDaConfiguracaoEtapas'];
type FaseDoCronograma = components['schemas']['DocumentoDaConfiguracaoCronogramaFase'];
const ausenciaDeBancaResponsavelChaveEmPublicacao: 'bancaResponsavelChave' extends keyof Publicacao
  ? true
  : false = false;
const ausenciaDeBancasQuePublicamChavesEmPublicacao: 'bancasQuePublicamChaves' extends keyof Publicacao
  ? true
  : false = false;
const ausenciaDeFormaDeAberturaDoRecursoEmFase: 'formaDeAberturaDoRecurso' extends keyof Fase
  ? true
  : false = false;
const ausenciaDeFormaDeAberturaDoRecursoEmRecurso: 'formaDeAberturaDoRecurso' extends keyof Recurso
  ? true
  : false = false;
const ausenciaDeRegraDeDivisaoDeVotosEmEtapa: 'regraDeDivisaoDeVotos' extends keyof Etapa
  ? true
  : false = false;
const ausenciaDeRegraDeDivisaoDeVotosEmFaseDoCronograma: 'regraDeDivisaoDeVotos' extends keyof FaseDoCronograma
  ? true
  : false = false;
type FaseLocal = DocumentoDaConfiguracaoCronogramaFase;
const ausenciaDeRegraDeDivisaoDeVotosEmFaseLocal: 'regraDeDivisaoDeVotos' extends keyof FaseLocal
  ? true
  : false = false;
const simultaneas: {
  atoCodigo: string;
  bancaResponsavelChave: string;
  bancasQuePublicamChaves: string[];
} extends DocumentoDaConfiguracaoPublicacaoPrevista
  ? true
  : false = false;

it('mantem a extensao enquanto os campos nao estiverem no contrato gerado', () => {
  expect([
    ausenciaDeBancaResponsavelChaveEmPublicacao,
    ausenciaDeBancasQuePublicamChavesEmPublicacao,
    ausenciaDeFormaDeAberturaDoRecursoEmFase,
    ausenciaDeFormaDeAberturaDoRecursoEmRecurso,
    ausenciaDeRegraDeDivisaoDeVotosEmEtapa,
    ausenciaDeRegraDeDivisaoDeVotosEmFaseDoCronograma,
    ausenciaDeRegraDeDivisaoDeVotosEmFaseLocal,
    simultaneas,
  ]).toEqual([false, false, false, false, false, false, false, false]);
});
