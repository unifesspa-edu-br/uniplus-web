// Tipos escritos à mão enquanto a API não publica a rota no contrato OpenAPI. Campo que a API pode
// omitir é opcional e nunca nulo.

import type { CadastroDaBancaDto } from './cadastros-da-banca.contrato';
import type { ItemDeRespostaDto } from './inscricoes.contrato';
import type { components } from './schema';
import type {
  ImpedimentoDto,
  ParecerVigenteDto,
  UltimaDevolucaoDto,
} from './parecer-da-banca.contrato';

// O cadastro aberto traz o parecer vigente: quem usa um usa o outro.
export * from './parecer-da-banca.contrato';

export const SituacaoDaEntregaCodigo = {
  ENTREGUE: 'ENTREGUE',
  NAO_ENTREGUE: 'NAO_ENTREGUE',
  ENTREGUE_SEM_ACESSO: 'ENTREGUE_SEM_ACESSO',
} as const;
export type SituacaoDaEntrega =
  (typeof SituacaoDaEntregaCodigo)[keyof typeof SituacaoDaEntregaCodigo];

export interface ArquivoDoDocumentoDto {
  readonly arquivoId: string;
  readonly rotulo: string;
  readonly formato: { readonly codigo: string; readonly rotulo: string };
  readonly tamanhoBytes: number;
}

export interface ItemDoCadastroDto {
  /** Ausente na exigência facultativa sem arquivo, que não se decide. */
  readonly itemId?: string;
  readonly exigencia: { readonly id: string; readonly nome: string };
  /** Ausente na exigência que não se repete por pessoa da família. */
  readonly pessoa?: { readonly ocorrenciaId: string; readonly rotulo: string };
  readonly obrigatoria: boolean;
  readonly dispensada: boolean;
  /** Ainda não se sabe se a exigência vale para a pessoa. */
  readonly indefinida?: boolean;
  /** Só no documento entregue: o último envio que o trouxe, que pode ser de convocação anterior. */
  readonly envio?: { readonly enviadoEm: string };
  /** Fala da entrega, não do julgamento. */
  readonly situacao: { readonly codigo: SituacaoDaEntrega; readonly rotulo: string };
  /** Ausente não significa nenhum arquivo: quem não tem acesso não recebe a lista. */
  readonly arquivos?: readonly ArquivoDoDocumentoDto[];
}

export interface DadoDeclaradoDto extends Omit<ItemDeRespostaDto, 'podeRevelar' | 'valor'> {
  readonly semAcesso: boolean;
  /** Ausente sem acesso ou sem resposta. */
  readonly valor?: unknown;
}

export interface OcorrenciaDeDadosDto {
  readonly id: string;
  readonly titulo?: string;
  readonly itens: readonly DadoDeclaradoDto[];
}

export interface GrupoDeDadosDto {
  readonly codigo: string;
  readonly rotulo: string;
  readonly ocorrencias: readonly OcorrenciaDeDadosDto[];
}

export interface SecaoDeDadosDeclaradosDto {
  readonly codigo: string;
  readonly titulo?: string;
  readonly itens: readonly DadoDeclaradoDto[];
  readonly grupos: readonly GrupoDeDadosDto[];
}

export const RespostaDaConferenciaCodigo = {
  ATENDIDO: 'ATENDIDO',
  NAO_ATENDIDO: 'NAO_ATENDIDO',
  NAO_SE_APLICA: 'NAO_SE_APLICA',
} as const;
export type RespostaDaConferencia =
  (typeof RespostaDaConferenciaCodigo)[keyof typeof RespostaDaConferenciaCodigo];

export interface MotivoOferecidoABancaDto {
  readonly motivoDeDecisaoId: string;
  readonly tipo: { readonly codigo: string; readonly rotulo: string };
  readonly codigo: string;
  readonly descricao: string;
  readonly sentido: components['schemas']['SentidoDoMotivo'];
}

export interface ItemDeConferenciaDto {
  readonly chave: string;
  readonly texto: string;
  /** A marcação gravada; ausente no item sem resposta. */
  readonly resposta?: RespostaDaConferencia;
  readonly marcadaEm?: string;
  readonly anteriorAoReenvio?: boolean;
}

/** A marcação parcial gravada; a versão vai na gravação seguinte. */
export interface RascunhoDaConferenciaDto {
  readonly versaoDasMarcacoes: string;
  readonly gravadoEm: string;
}

export interface CadastroAbertoDto extends Omit<CadastroDaBancaDto, 'atribuidaA'> {
  /** Só vem para quem conduz a banca. */
  readonly atribuidaA?: NonNullable<CadastroDaBancaDto['atribuidaA']>;
  /** Ausente quando a pessoa convocada não enviou nada. */
  readonly enviadoEm?: string;
  /** Ausente enquanto não há de onde lê-los, o que é diferente de vazio. */
  readonly itens?: readonly ItemDoCadastroDto[];
  readonly dadosDeclarados?: readonly SecaoDeDadosDeclaradosDto[];
  readonly motivosDeDecisao: readonly MotivoOferecidoABancaDto[];
  readonly itensDeConferencia: readonly ItemDeConferenciaDto[];
  /** Só vem para quem está com o cadastro, depois da primeira gravação. */
  readonly rascunhoDaConferencia?: RascunhoDaConferenciaDto;
  readonly parecerVigente?: ParecerVigenteDto | null;
  readonly ultimaDevolucao?: UltimaDevolucaoDto | null;
  readonly podeRegistrarParecer?: boolean;
  readonly impedimentosDoParecer?: readonly ImpedimentoDto[];
  /** Ausente para quem não conduz a banca. */
  readonly podeDevolver?: boolean;
  readonly impedimentosDaDevolucao?: readonly ImpedimentoDto[];
}

/** O que a pessoa quer fazer com o arquivo: vê-lo no navegador ou guardá-lo. */
export type FormaDeEntregaDoArquivo = 'ParaVer' | 'ParaBaixar';

export interface AcessoAoArquivoDoCadastroDto {
  /** Credencial de curta validade: usa-se na hora e não se guarda. */
  readonly url: string;
  readonly expiraEm: string;
}
