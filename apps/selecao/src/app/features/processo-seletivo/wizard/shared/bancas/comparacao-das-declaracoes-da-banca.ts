import type { EtapaProcessoInput, FaseCronogramaInput } from '@uniplus/shared-data/selecao';

import type { BancaDeclarada } from '../../modelos/banca.models';
import { comoComandoDeBancaDaEtapa } from '../../passos/cronograma/cronograma-para-comando';
import { versoesDiferentes } from '../comparacao-de-versoes-do-processo';

type BancaDaEtapaInput = NonNullable<EtapaProcessoInput['bancas']>[number];
type BancaDaFaseInput = NonNullable<FaseCronogramaInput['bancasRequeridas']>[number];
export type CampoDaBanca = Exclude<keyof BancaDaEtapaInput | keyof BancaDaFaseInput, 'id'>;
type ValorComparavel = (valor: unknown) => unknown;
type BancaComoComando = Partial<Record<CampoDaBanca, unknown>>;

const comoGravado: ValorComparavel = (valor) => valor ?? null;
const semOrdem: ValorComparavel = (valor) => (Array.isArray(valor) ? [...valor].sort() : null);
const vazioComoAusente: ValorComparavel = (valor) =>
  valor == null || Object.keys(valor as object).length === 0 ? null : valor;

const VALOR_COMPARAVEL = {
  tipoBancaId: comoGravado,
  categoriasDocumentoIds: semOrdem,
  consequenciaDaAusencia: comoGravado,
  regraDeDeliberacao: comoGravado,
  modalidadesDaConvocacao: semOrdem,
  limiteDeCadastrosPorAvaliador: comoGravado,
  formaDeAtribuicaoAosAvaliadores: comoGravado,
  formaDaSessao: comoGravado,
  declaracaoDeParticipacao: vazioComoAusente,
  impedeQuemAvaliouDeJulgarORecurso: comoGravado,
  criterioDeAtribuicaoDoRecurso: comoGravado,
  presidenciaPodeRedesignarAnalise: comoGravado,
  presidenciaPodeRedesignarRecurso: comoGravado,
  bancaQueJulgaORecurso: comoGravado,
  itensDeConferencia: vazioComoAusente,
} satisfies Record<CampoDaBanca, ValorComparavel>;

const CAMPOS_DA_BANCA = Object.keys(VALOR_COMPARAVEL) as CampoDaBanca[];

/**
 * Indica se a banca lida depois da gravação traz as mesmas declarações que a enviada.
 *
 * Compara o que cada lado enviaria à API, sem ordem onde ela não importa e sem os dados que só
 * identificam a banca na tela. Campo novo do contrato na banca faz o registro acima não compilar.
 */
export function mesmasDeclaracoes(declarada: BancaDeclarada, lida: BancaDeclarada): boolean {
  const umLado = comoComparavel(declarada);
  const outroLado = comoComparavel(lida);
  return CAMPOS_DA_BANCA.every(
    (campo) =>
      !versoesDiferentes(
        VALOR_COMPARAVEL[campo](umLado[campo]),
        VALOR_COMPARAVEL[campo](outroLado[campo]),
      ),
  );
}

function comoComparavel(banca: BancaDeclarada): BancaComoComando {
  return { ...comoComandoDeBancaDaEtapa(banca), categoriasDocumentoIds: categorias(banca) };
}

function categorias(banca: BancaDeclarada): readonly string[] {
  return 'categoriasDocumentoIds' in banca && Array.isArray(banca.categoriasDocumentoIds)
    ? banca.categoriasDocumentoIds
    : [];
}
