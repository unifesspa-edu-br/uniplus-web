import type {
  EtapaProcessoInput,
  ConsequenciaDoDescumprimentoCodigo,
  DocumentoDaConfiguracaoBanca,
} from '@uniplus/shared-data/selecao';
import type { RegraDeDeliberacaoDaBanca } from './deliberacao.models';

type BancaDaEtapaInput = NonNullable<EtapaProcessoInput['bancas']>[number];

export interface BancaDeclarada
  extends Pick<
    DocumentoDaConfiguracaoBanca,
    | 'modalidadesDaConvocacao'
    | 'limiteDeCadastrosPorAvaliador'
    | 'formaDeAtribuicaoAosAvaliadores'
    | 'formaDaSessao'
    | 'declaracaoDeParticipacao'
  > {
  readonly impedeQuemAvaliouDeJulgarORecurso?: BancaDaEtapaInput['impedeQuemAvaliouDeJulgarORecurso'];
  readonly criterioDeAtribuicaoDoRecurso?: BancaDaEtapaInput['criterioDeAtribuicaoDoRecurso'];
  readonly presidenciaPodeRedesignarAnalise?: BancaDaEtapaInput['presidenciaPodeRedesignarAnalise'];
  readonly presidenciaPodeRedesignarRecurso?: BancaDaEtapaInput['presidenciaPodeRedesignarRecurso'];
  readonly bancaQueJulgaORecurso?: BancaDaEtapaInput['bancaQueJulgaORecurso'];
  readonly itensDeConferencia?: BancaDaEtapaInput['itensDeConferencia'];
  readonly id: string | null;
  readonly identificadorLocal: string;
  readonly tipoBancaId: string;
  readonly consequenciaDaAusencia: {
    readonly codigo: ConsequenciaDoDescumprimentoCodigo;
    readonly rotulo: string;
  } | null;
  readonly regraDeDeliberacao: RegraDeDeliberacaoDaBanca | null;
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
