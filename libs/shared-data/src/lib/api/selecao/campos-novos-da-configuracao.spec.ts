import { expect, it } from 'vitest';
import type { components } from './schema';

type BancaGerada = components['schemas']['DocumentoDaConfiguracaoBancas'];
type RegraGerada = components['schemas']['DocumentoDaConfiguracaoBancasRegraDeDeliberacao'];

type Banca = BancaGerada;
type Regra = RegraGerada;
const ausenciaDeModalidadesDaConvocacaoEmBanca: 'modalidadesDaConvocacao' extends keyof Banca
  ? true
  : false = false;
const ausenciaDeLimiteDeCadastrosPorAvaliadorEmBanca: 'limiteDeCadastrosPorAvaliador' extends keyof Banca
  ? true
  : false = false;
const ausenciaDeFormaDeAtribuicaoAosAvaliadoresEmBanca: 'formaDeAtribuicaoAosAvaliadores' extends keyof Banca
  ? true
  : false = false;
const ausenciaDeFaixaDeIntegrantesEmRegra: 'faixaDeIntegrantes' extends keyof Regra ? true : false =
  false;
const ausenciaDeTemVicePresidenteEmRegra: 'temVicePresidente' extends keyof Regra ? true : false =
  false;
const ausenciaDeMinimoDeIntegrantesExigidoEmRegra: 'minimoDeIntegrantesExigido' extends keyof Regra
  ? true
  : false = false;

it('mantem a extensao enquanto os campos nao estiverem no contrato gerado', () => {
  expect([
    ausenciaDeModalidadesDaConvocacaoEmBanca,
    ausenciaDeLimiteDeCadastrosPorAvaliadorEmBanca,
    ausenciaDeFormaDeAtribuicaoAosAvaliadoresEmBanca,
    ausenciaDeFaixaDeIntegrantesEmRegra,
    ausenciaDeTemVicePresidenteEmRegra,
    ausenciaDeMinimoDeIntegrantesExigidoEmRegra,
  ]).toEqual([false, false, false, false, false, false]);
});
