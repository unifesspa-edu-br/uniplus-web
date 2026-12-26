/**
 * O que a unidade manda para cadastrar uma banca de uma análise e para mudar o cadastro dela. A
 * banca é da operação das bancas e não muda o edital.
 */
import type { components } from './schema';

type Schemas = components['schemas'];

/**
 * Os pedidos gerados admitem nulo porque é a API que recusa. A tela só os monta preenchidos: os
 * nomes dos campos vêm do contrato, e a obrigatoriedade é a que a web garante.
 */
type Preenchido<T, K extends keyof T> = Omit<T, K> & { readonly [P in K]: NonNullable<T[P]> };

type PeriodoDoContrato = Schemas['PeriodoDeTrabalhoRequest'];

/** Uma faixa em que a banca trabalha. O número da chamada só vale na fase organizada em chamadas. */
export type PeriodoDeTrabalho = Preenchido<
  Omit<PeriodoDoContrato, 'numeroDaChamada'>,
  'iniciaEm' | 'terminaEm'
> & { readonly numeroDaChamada?: NonNullable<PeriodoDoContrato['numeroDaChamada']> };

/** O cadastro inteiro: ao alterar, o que não vai é apagado. */
export type DadosDaBancaCadastrada = Preenchido<
  Omit<Schemas['AlterarCadastroDaBancaRequest'], 'periodosDeTrabalho'>,
  'nome'
> & { readonly periodosDeTrabalho: readonly PeriodoDeTrabalho[] };

/** `copiarComposicaoDe`: banca da mesma análise cujas pessoas entram na nova, em montagem. */
export type PedidoDeBancaCadastrada = DadosDaBancaCadastrada & {
  readonly copiarComposicaoDe?: NonNullable<Schemas['CadastrarBancaRequest']['copiarComposicaoDe']>;
};

/** O que vale para as entrevistas de uma análise. O que for nulo é apagado na gravação. */
export type PedidoDosParametrosDaEntrevista = Preenchido<
  Schemas['DefinirParametrosDaEntrevistaRequest'],
  'duracaoEmMinutos'
>;

export type BancaCadastradaCriadaDto = Schemas['BancaCadastradaDto'];

/** A lista de conferência em vigor numa análise. */
export type ListaDeConferenciaDaAnaliseDto = Schemas['ListaDeConferenciaDaAnaliseDto'];
