import { expect, it } from 'vitest';
import { DocumentoDaConfiguracaoEtapasCarater } from './schema';
import type { components } from './schema';

type Etapa = components['schemas']['DocumentoDaConfiguracaoEtapas'];
type Fase = components['schemas']['DocumentoDaConfiguracaoCronogramaFase'];
type Formulario = components['schemas']['DocumentoDaConfiguracaoFormulario'];
type Banca = components['schemas']['DocumentoDaConfiguracaoBancas'];
const ausenciaDeCONFERENCIAEmDocumentoDaConfiguracaoEtapasCarater: 'CONFERENCIA' extends keyof typeof DocumentoDaConfiguracaoEtapasCarater
  ? true
  : false = false;
const ausenciaDeFaseProdutoraChaveEmEtapa: 'faseProdutoraChave' extends keyof Etapa ? true : false =
  false;
const ausenciaDeEtapaProdutoraChaveEmEtapa: 'etapaProdutoraChave' extends keyof Etapa
  ? true
  : false = false;
const ausenciaDeEtapaDePreAnaliseChaveEmEtapa: 'etapaDePreAnaliseChave' extends keyof Etapa
  ? true
  : false = false;
const ausenciaDeEtapaDePreAnaliseChaveEmFase: 'etapaDePreAnaliseChave' extends keyof Fase
  ? true
  : false = false;
const ausenciaDeEtapaProdutoraChaveEmFormulario: 'etapaProdutoraChave' extends keyof Formulario
  ? true
  : false = false;
const ausenciaDeItensDeConferenciaEmBanca: 'itensDeConferencia' extends keyof Banca ? true : false =
  false;

it('mantem as extensoes ate que o contrato gerado as forneca', () => {
  expect([
    ausenciaDeCONFERENCIAEmDocumentoDaConfiguracaoEtapasCarater,
    ausenciaDeFaseProdutoraChaveEmEtapa,
    ausenciaDeEtapaProdutoraChaveEmEtapa,
    ausenciaDeEtapaDePreAnaliseChaveEmEtapa,
    ausenciaDeEtapaDePreAnaliseChaveEmFase,
    ausenciaDeEtapaProdutoraChaveEmFormulario,
    ausenciaDeItensDeConferenciaEmBanca,
  ]).toEqual([false, false, false, false, false, false, false]);
});
