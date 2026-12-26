import type {
  DocumentoDaConfiguracaoBanca,
  DocumentoDaConfiguracao,
} from '@uniplus/shared-data/selecao';

// Este arquivo sai quando os tipos gerados trouxerem estes campos.
export type BancaComCamposNovos = DocumentoDaConfiguracaoBanca & {
  criterioDeAtribuicaoDoRecurso?:
    | 'QUEM_AVALIOU'
    | 'SOMENTE_OUTRO_AVALIADOR'
    | 'SEM_PREFERENCIA'
    | null;
  presidenciaPodeRedesignarAnalise?: boolean | null;
  presidenciaPodeRedesignarRecurso?: boolean | null;
  bancaQueJulgaORecurso?: 'PROPRIA_BANCA' | 'OUTRA_BANCA_DA_ANALISE' | null;
};

export type IdentificacaoComCamposNovos = NonNullable<DocumentoDaConfiguracao['identificacao']> & {
  tipoDeAtoDeReferenciaDaAnalise?: string | null;
};

export const CAMPOS_NOVOS_DA_BANCA = [
  'criterioDeAtribuicaoDoRecurso',
  'presidenciaPodeRedesignarAnalise',
  'presidenciaPodeRedesignarRecurso',
  'bancaQueJulgaORecurso',
] as const satisfies readonly (keyof BancaComCamposNovos)[];
