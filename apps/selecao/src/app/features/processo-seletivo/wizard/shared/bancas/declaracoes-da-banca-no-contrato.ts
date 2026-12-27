import {
  FormaDaSessaoDaBanca,
  FormaDaSessaoCodigo,
  FormaDeAtribuicaoAosAvaliadores,
  FormaDeAtribuicaoAosAvaliadoresCodigo,
  type EtapaProcessoInput,
  type FaseCronogramaInput,
  type ProcessoSeletivoDto,
} from '@uniplus/shared-data/selecao';
import { membroDoEnum } from '../../documento/membro-do-enum';
import { semValoresAusentes } from '../sem-valores-ausentes';
import type { BancaDeclarada } from '../../modelos/banca.models';

type DeclaracoesDaBanca = Pick<
  BancaDeclarada,
  | 'modalidadesDaConvocacao'
  | 'limiteDeCadastrosPorAvaliador'
  | 'formaDeAtribuicaoAosAvaliadores'
  | 'formaDaSessao'
  | 'declaracaoDeParticipacao'
  | 'impedeQuemAvaliouDeJulgarORecurso'
  | 'criterioDeAtribuicaoDoRecurso'
  | 'presidenciaPodeRedesignarAnalise'
  | 'presidenciaPodeRedesignarRecurso'
  | 'bancaQueJulgaORecurso'
  | 'itensDeConferencia'
>;
type BancaDaEtapaInput = NonNullable<EtapaProcessoInput['bancas']>[number];
type BancaDaFaseInput = NonNullable<FaseCronogramaInput['bancasRequeridas']>[number];
/**
 * Os campos que a API aceita na banca, fora os que `cronograma-para-comando` monta. A gravação substitui a banca inteira: se o
 * contrato ganhar um campo e a leitura ou o comando não o citar, este arquivo não compila.
 */
type CampoDeclarado = Exclude<
  keyof BancaDaEtapaInput | keyof BancaDaFaseInput,
  'id' | 'tipoBancaId' | 'categoriasDocumentoIds' | 'consequenciaDaAusencia' | 'regraDeDeliberacao'
>;
type TodosOsCampos = Record<CampoDeclarado, unknown>;
type BancaDto = ProcessoSeletivoDto['etapas'][number]['bancas'][number];

function sessaoLida(sessao: BancaDto['formaDaSessao']): DeclaracoesDaBanca['formaDaSessao'] {
  if (!sessao) return undefined;
  const forma = membroDoEnum(FormaDaSessaoDaBanca, sessao.forma.codigo);
  if (!forma) return undefined;
  return {
    forma,
    ...semValoresAusentes({
      local: sessao.local,
      enderecoInstitucional: sessao.enderecoInstitucional,
    }),
  };
}

function declaracaoDeParticipacao(
  declaracao: BancaDto['declaracaoDeParticipacao'] | BancaDeclarada['declaracaoDeParticipacao'],
): DeclaracoesDaBanca['declaracaoDeParticipacao'] {
  if (!declaracao) return undefined;
  return declaracao.liberacao ? { liberacao: { data: declaracao.liberacao.data } } : {};
}

function atribuicaoLida(valor: BancaDto['formaDeAtribuicaoAosAvaliadores']) {
  return valor ? membroDoEnum(FormaDeAtribuicaoAosAvaliadores, valor.codigo) : undefined;
}

function sessaoParaComando(
  sessao: BancaDeclarada['formaDaSessao'],
): BancaDaEtapaInput['formaDaSessao'] {
  if (!sessao) return undefined;
  return semValoresAusentes({
    forma: membroDoEnum(FormaDaSessaoCodigo, sessao.forma),
    local: sessao.local,
    enderecoInstitucional: sessao.enderecoInstitucional,
  });
}

function atribuicaoParaComando(
  forma: BancaDeclarada['formaDeAtribuicaoAosAvaliadores'],
): BancaDaEtapaInput['formaDeAtribuicaoAosAvaliadores'] {
  return forma != null ? membroDoEnum(FormaDeAtribuicaoAosAvaliadoresCodigo, forma) : undefined;
}

function itensParaComando(itens: BancaDeclarada['itensDeConferencia']) {
  return itens?.map(({ chave, texto, condicoes }) => ({
    chave,
    texto,
    ...semValoresAusentes({ condicoes }),
  }));
}

/** O código volta à API como foi lido: descartar o que a web ainda não conhece retiraria a declaração na gravação seguinte. */
function recursoERedesignacaoLidos(dto: BancaDto) {
  return {
    criterioDeAtribuicaoDoRecurso:
      dto.criterioDeAtribuicaoDoRecurso as BancaDeclarada['criterioDeAtribuicaoDoRecurso'],
    presidenciaPodeRedesignarAnalise: dto.presidenciaPodeRedesignarAnalise,
    presidenciaPodeRedesignarRecurso: dto.presidenciaPodeRedesignarRecurso,
    bancaQueJulgaORecurso: dto.bancaQueJulgaORecurso as BancaDeclarada['bancaQueJulgaORecurso'],
  };
}

function recursoERedesignacaoParaComando(banca: BancaDeclarada) {
  return {
    criterioDeAtribuicaoDoRecurso: banca.criterioDeAtribuicaoDoRecurso,
    presidenciaPodeRedesignarAnalise: banca.presidenciaPodeRedesignarAnalise,
    presidenciaPodeRedesignarRecurso: banca.presidenciaPodeRedesignarRecurso,
    bancaQueJulgaORecurso: banca.bancaQueJulgaORecurso,
  };
}

export function declaracoesDaBancaLidas(dto: BancaDto): DeclaracoesDaBanca {
  return semValoresAusentes({
    modalidadesDaConvocacao: dto.modalidadesDaConvocacao,
    limiteDeCadastrosPorAvaliador: dto.limiteDeCadastrosPorAvaliador,
    impedeQuemAvaliouDeJulgarORecurso: dto.impedeQuemAvaliouDeJulgarORecurso,
    ...recursoERedesignacaoLidos(dto),
    formaDaSessao: sessaoLida(dto.formaDaSessao),
    declaracaoDeParticipacao: declaracaoDeParticipacao(dto.declaracaoDeParticipacao),
    formaDeAtribuicaoAosAvaliadores: atribuicaoLida(dto.formaDeAtribuicaoAosAvaliadores),
    itensDeConferencia: dto.itensDeConferencia,
  } satisfies TodosOsCampos);
}

export function declaracoesDaBancaParaComando(banca: BancaDeclarada): Partial<BancaDaEtapaInput> {
  return semValoresAusentes({
    modalidadesDaConvocacao: banca.modalidadesDaConvocacao,
    limiteDeCadastrosPorAvaliador: banca.limiteDeCadastrosPorAvaliador,
    impedeQuemAvaliouDeJulgarORecurso: banca.impedeQuemAvaliouDeJulgarORecurso,
    ...recursoERedesignacaoParaComando(banca),
    formaDaSessao: sessaoParaComando(banca.formaDaSessao),
    declaracaoDeParticipacao: declaracaoDeParticipacao(banca.declaracaoDeParticipacao),
    formaDeAtribuicaoAosAvaliadores: atribuicaoParaComando(banca.formaDeAtribuicaoAosAvaliadores),
    itensDeConferencia: itensParaComando(banca.itensDeConferencia),
  } satisfies TodosOsCampos);
}
