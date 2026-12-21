import {
  FormaDaSessaoDaBanca,
  FormaDaSessaoCodigo,
  FormaDeAtribuicaoAosAvaliadores,
  FormaDeAtribuicaoAosAvaliadoresCodigo,
  type EtapaProcessoInput,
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
  | 'itensDeConferencia'
>;
type BancaDaEtapaInput = NonNullable<EtapaProcessoInput['bancas']>[number];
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

export function declaracoesDaBancaLidas(dto: BancaDto): DeclaracoesDaBanca {
  return semValoresAusentes({
    modalidadesDaConvocacao: dto.modalidadesDaConvocacao,
    limiteDeCadastrosPorAvaliador: dto.limiteDeCadastrosPorAvaliador,
    impedeQuemAvaliouDeJulgarORecurso: dto.impedeQuemAvaliouDeJulgarORecurso,
    formaDaSessao: sessaoLida(dto.formaDaSessao),
    declaracaoDeParticipacao: declaracaoDeParticipacao(dto.declaracaoDeParticipacao),
    formaDeAtribuicaoAosAvaliadores: atribuicaoLida(dto.formaDeAtribuicaoAosAvaliadores),
    itensDeConferencia: dto.itensDeConferencia,
  });
}

export function declaracoesDaBancaParaComando(banca: BancaDeclarada): Partial<BancaDaEtapaInput> {
  return semValoresAusentes({
    modalidadesDaConvocacao: banca.modalidadesDaConvocacao,
    limiteDeCadastrosPorAvaliador: banca.limiteDeCadastrosPorAvaliador,
    impedeQuemAvaliouDeJulgarORecurso: banca.impedeQuemAvaliouDeJulgarORecurso,
    formaDaSessao: sessaoParaComando(banca.formaDaSessao),
    declaracaoDeParticipacao: declaracaoDeParticipacao(banca.declaracaoDeParticipacao),
    formaDeAtribuicaoAosAvaliadores: atribuicaoParaComando(banca.formaDeAtribuicaoAosAvaliadores),
    itensDeConferencia: itensParaComando(banca.itensDeConferencia),
  });
}
