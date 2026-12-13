import type {
  ConsequenciaDoDescumprimentoCodigo,
  FormaDeAtribuicaoAosAvaliadores,
  DocumentoDaConfiguracaoBanca,
} from '@uniplus/shared-data/selecao';
import type { RegraDeDeliberacaoDaBanca } from './deliberacao.models';

export interface BancaDeclarada {
  readonly id: string | null;
  readonly identificadorLocal: string;
  readonly tipoBancaId: string;
  readonly consequenciaDaAusencia: {
    readonly codigo: ConsequenciaDoDescumprimentoCodigo;
    readonly rotulo: string;
  } | null;
  readonly regraDeDeliberacao: RegraDeDeliberacaoDaBanca | null;
  readonly modalidadesDaConvocacao?: readonly string[];
  readonly limiteDeCadastrosPorAvaliador?: number;
  readonly formaDeAtribuicaoAosAvaliadores?: FormaDeAtribuicaoAosAvaliadores;
  readonly formaDaSessao?: DocumentoDaConfiguracaoBanca['formaDaSessao'];
  readonly declaracaoDeParticipacao?: DocumentoDaConfiguracaoBanca['declaracaoDeParticipacao'];
  readonly posicaoNoTipo?: number;
  readonly copiaDoTipo: {
    readonly rotulo: string;
    readonly papel: { readonly codigo: string; readonly rotulo?: string } | null;
    readonly exigeDuasOuMaisBancas: boolean;
    readonly encerraRecursoNaPrimeiraInstancia: boolean;
  } | null;
}

export type BancaDaEtapa = BancaDeclarada;

export interface BancaRequeridaDaFase extends BancaDeclarada {
  readonly categoriasDocumentoIds: readonly string[];
}
