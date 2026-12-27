import type {
  ChamadaDaManifestacaoDoCandidatoDto,
  SituacaoDaChamadaDoCandidato,
} from '@uniplus/shared-data/selecao';
import type { UiTagVariant } from '@uniplus/shared-ui/components';

export const MANIFESTAR_NAO_GARANTE_VAGA = 'Manifestar interesse não garante vaga.';
export const QUEM_NAO_MANIFESTA_PERDE =
  'Quem não manifesta no prazo perde o direito de concorrer às vagas remanescentes.';

export const CURSO_NAO_INFORMADO = 'Não informado';

export interface ApresentacaoDaSituacao {
  readonly titulo: string;
  readonly explicacao: string | null;
  readonly variante: UiTagVariant;
}

const SITUACOES: Readonly<Record<SituacaoDaChamadaDoCandidato, ApresentacaoDaSituacao>> = {
  AINDA_NAO_ABERTO: {
    titulo: 'Prazo ainda não abriu',
    explicacao: 'Você poderá manifestar interesse quando o prazo abrir.',
    variante: 'neutral',
  },
  ABERTO: { titulo: 'Prazo aberto', explicacao: null, variante: 'warning' },
  CONFIRMADA: { titulo: 'Manifestação registrada', explicacao: null, variante: 'success' },
  ENCERRADO: {
    titulo: 'Prazo encerrado sem manifestação',
    explicacao:
      'O prazo terminou sem a sua manifestação. Você perdeu o direito de concorrer às vagas remanescentes.',
    variante: 'danger',
  },
  JA_CONVOCADA: {
    titulo: 'Já há convocação para você',
    explicacao: 'Você não precisa manifestar interesse. A convocação está em Minhas inscrições.',
    variante: 'info',
  },
};

/** A situação que a tela ainda não conhece aparece com o nome que a API dá a ela. */
export function apresentacaoDa(
  situacao: ChamadaDaManifestacaoDoCandidatoDto['situacao'],
): ApresentacaoDaSituacao {
  const conhecida: ApresentacaoDaSituacao | undefined = SITUACOES[situacao.codigo];
  return conhecida ?? { titulo: situacao.rotulo, explicacao: null, variante: 'neutral' };
}
