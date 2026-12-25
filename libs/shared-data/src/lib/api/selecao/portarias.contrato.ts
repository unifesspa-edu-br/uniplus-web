import type { PeriodoDeTrabalhoDto } from './modo-de-distribuicao.contrato';
import type { FuncaoNaBancaCodigo, TitularidadeNaBancaCodigo } from './schema';

/** O processo de quem a portaria é; nas rotas de uma portaria, também qual delas. */
export interface LocalDaPortaria {
  readonly processoId: string;
  readonly portariaId: string;
}

export interface AnaliseDaPortariaDto {
  /** O mesmo identificador da banca que o edital declara para a análise. */
  readonly analiseId: string;
  readonly faseId: string;
  readonly etapaId: string | null;
  readonly nome: string;
}

export interface PortariaDto {
  readonly id: string;
  readonly numero: string;
  /** `AAAA-MM-DD`; nula nas portarias anteriores ao cadastro. */
  readonly data: string | null;
  readonly analises: readonly AnaliseDaPortariaDto[];
  readonly quantidadeDePessoas: number;
  readonly numeroEDataPodemMudar: boolean;
}

export type SituacaoDoTermoCodigo = 'EM_VERIFICACAO' | 'VERIFICADO' | 'RECUSADO';

/** `EM_MONTAGEM` ainda pode ser desfeita. */
export type SituacaoNaBancaCodigo = 'EM_MONTAGEM' | 'DESIGNADA';

/**
 * Uma banca vigente em que a pessoa está no processo, de qualquer portaria, com o que ela é nela e
 * os horários da banca. `portariaId` é nulo só em linha em montagem anterior à portaria.
 */
export interface BancaDaPessoaDto {
  readonly bancaId: string;
  readonly nome: string;
  readonly portariaId: string | null;
  readonly analiseId: string;
  readonly faseId: string;
  readonly etapaId: string | null;
  readonly situacao: { readonly codigo: SituacaoNaBancaCodigo; readonly rotulo: string };
  readonly titularidade: { readonly codigo: TitularidadeNaBancaCodigo; readonly rotulo: string };
  readonly funcao: { readonly codigo: FuncaoNaBancaCodigo; readonly rotulo: string };
  readonly periodosDeTrabalho: readonly PeriodoDeTrabalhoDto[];
}

export interface PessoaDaPortariaDto {
  readonly id: string;
  readonly nome: string;
  readonly telefone: string | null;
  readonly email: string | null;
  /** Nula em quem veio de portaria anterior ao cadastro, sem termo. */
  readonly situacaoDoTermo: {
    readonly codigo: SituacaoDoTermoCodigo;
    readonly rotulo: string;
  } | null;
  readonly motivoDaRecusaDoTermo: { readonly codigo: string; readonly rotulo: string } | null;
  readonly podeSerEscolhida: boolean;
  readonly retiradaEm: string | null;
  readonly bancas: readonly BancaDaPessoaDto[];
}

/** A portaria sem o que só a lista traz: o detalhe não repete a quantidade de pessoas. */
export type PortariaSemContagemDto = Omit<PortariaDto, 'quantidadeDePessoas'>;

export interface DetalheDaPortariaDto extends PortariaSemContagemDto {
  readonly pessoas: readonly PessoaDaPortariaDto[];
}

export interface PedidoDePortaria {
  readonly numero: string;
  /** `AAAA-MM-DD`, não futura. */
  readonly data: string;
  /** Os identificadores das análises. */
  readonly analises: readonly string[];
}

export interface PortariaCriadaDto {
  readonly id: string;
}

export interface ContaParaPortariaDto {
  readonly nome: string;
  readonly cpf: string;
  readonly jaConstaNaPortaria: boolean;
  /** A pessoa já tem termo que vale para esta portaria: a inclusão vai sem arquivo. */
  readonly termoAproveitado: boolean;
}

/** O endereço que recebe o PDF, sempre como `application/pdf`. */
export interface EnvioDoTermoDto {
  readonly termoId: string;
  readonly url: string;
  readonly expiraEm: string;
}

export interface PedidoDePessoaDaPortaria {
  readonly cpf: string;
  readonly telefone: string;
  readonly email: string;
  /** Ausente quando o termo é aproveitado. */
  readonly termo?: { readonly id: string; readonly eTag: string };
}

export interface PessoaIncluidaDto {
  readonly id: string;
  readonly nome: string;
}

export interface PedidoDeContato {
  readonly telefone: string;
  readonly email: string;
}

export interface LocalDaPessoaDaPortaria extends LocalDaPortaria {
  readonly pessoaId: string;
}

/** Endereço de leitura do PDF do termo, com prazo curto: é credencial e não se guarda. */
export interface AcessoAoTermoDto {
  readonly url: string;
  readonly expiraEm: string;
}

/** O arquivo já enviado ao armazenamento, que se liga a uma pessoa. */
export interface TermoEnviadoDaPessoa {
  readonly id: string;
  readonly eTag: string;
}
