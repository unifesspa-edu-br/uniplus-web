import type { components } from './schema';

export interface LocalDaPortaria {
  readonly processoId: string;
  readonly portariaId: string;
}

export type AnaliseDaPortariaDto = components['schemas']['AnaliseDaPortariaDto'];
export type PortariaDto = components['schemas']['PortariaNaListaDto'];
export type DetalheDaPortariaDto = components['schemas']['PortariaDto'];
export type PortariaSemContagemDto = Omit<PortariaDto, 'quantidadeDePessoas'>;
export type BancaDaPessoaDto = components['schemas']['BancaDaPessoaDto'];
export type PessoaDaPortariaDto = components['schemas']['PessoaDaPortariaDto'];
export type SituacaoDoTermoCodigo = NonNullable<PessoaDaPortariaDto['situacaoDoTermo']>['codigo'];
export type SituacaoNaBancaCodigo = BancaDaPessoaDto['situacao']['codigo'];
export type PedidoDePortaria = {
  readonly [K in keyof components['schemas']['PortariaRequest']]: NonNullable<
    components['schemas']['PortariaRequest'][K]
  >;
};
export type PortariaCriadaDto = components['schemas']['PortariaCadastradaDto'];
export type ContaParaPortariaDto = components['schemas']['ContaParaPortariaDto'];
export type EnvioDoTermoDto = components['schemas']['EnvioDoTermoDto'];
type InclusaoDaPessoa = components['schemas']['IncluirPessoaNaPortariaRequest'];
export type PedidoDePessoaDaPortaria = {
  readonly [K in 'cpf' | 'telefone' | 'email']: NonNullable<InclusaoDaPessoa[K]>;
} & { readonly termo: TermoEnviadoDaPessoa | null };
export type PessoaIncluidaDto = components['schemas']['PessoaIncluidaDto'];
export type PedidoDeContato = {
  readonly [K in keyof components['schemas']['ContatoDaPessoaRequest']]: NonNullable<
    components['schemas']['ContatoDaPessoaRequest'][K]
  >;
};

export interface LocalDaPessoaDaPortaria extends LocalDaPortaria {
  readonly pessoaId: string;
}

export type AcessoAoTermoDto = components['schemas']['EnderecoDoTermoDto'];
export type TermoEnviadoDaPessoa = {
  readonly [K in keyof components['schemas']['TermoEnviadoRequest']]: NonNullable<
    components['schemas']['TermoEnviadoRequest'][K]
  >;
};
