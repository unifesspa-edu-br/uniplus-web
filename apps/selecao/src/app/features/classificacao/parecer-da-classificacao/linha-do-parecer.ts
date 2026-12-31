import type {
  InscricaoComParecerDto,
  ParecerDaInscricaoAvaliadaDto,
  SentidoDoParecerCodigo,
} from '@uniplus/shared-data/selecao';
import { identificacaoSemNumero } from '../../parecer-da-banca/identificacao-sem-numero';
import { colocacaoDa, desempates, notasDa } from '../pessoas-do-curso/linha-da-pessoa';

type CursoDaInscricao = InscricaoComParecerDto['cursos'][number];

/** Um curso escolhido e o que a banca confere nele. */
export interface CursoNaLinha {
  readonly titulo: string;
  readonly conferencia: readonly string[];
}

export interface ParecerNaLinha {
  /** Por que o parecer não vale mais, no texto da API; nulo quando vale. */
  readonly motivoDeNaoValer: string | null;
  readonly deixouDeValer: boolean;
  readonly motivo: string;
  readonly decididoEm: string;
  readonly itens: string;
  readonly temTexto: boolean;
}

export interface LinhaDoParecer {
  readonly id: string;
  readonly numero: string | null;
  readonly identificacao: string;
  readonly nome: string | null;
  readonly sentido: SentidoDoParecerCodigo;
  readonly rotuloDoSentido: string;
  readonly grupoDeCausas: string | null;
  readonly causas: readonly string[];
  readonly cursos: readonly CursoNaLinha[];
  readonly parecer: ParecerNaLinha | null;
  /** Ainda precisa de parecer: não tem nenhum ou o que tem deixou de valer. */
  readonly pendente: boolean;
}

export function iniciaisEmMaiuscula(texto: string): string {
  return texto.charAt(0).toLocaleUpperCase('pt-BR') + texto.slice(1);
}

function parecerNaLinha(parecer: ParecerDaInscricaoAvaliadaDto): ParecerNaLinha {
  const sentido = iniciaisEmMaiuscula(parecer.motivo.sentido.rotulo);
  return {
    motivoDeNaoValer: parecer.motivoDeNaoValer?.rotulo ?? null,
    deixouDeValer: parecer.situacao.codigo === 'DEIXOU_DE_VALER',
    motivo: `${sentido}: ${parecer.motivo.descricao}`,
    decididoEm: parecer.decididoEm,
    itens: parecer.itensDescumpridos.join(', '),
    temTexto: parecer.temTextoComplementar,
  };
}

function identidadeDaLinha({ inscricaoId: id, numeroInscricao }: InscricaoComParecerDto) {
  const numero = numeroInscricao ?? null;
  const identificacao = numero ?? identificacaoSemNumero(id);
  return { id, numero, identificacao };
}

export function linhaDoParecer(item: InscricaoComParecerDto): LinhaDoParecer {
  const parecer = item.parecer ? parecerNaLinha(item.parecer) : null;
  return {
    ...identidadeDaLinha(item),
    nome: item.nome ?? null,
    sentido: item.sentido.codigo,
    rotuloDoSentido: iniciaisEmMaiuscula(item.sentido.rotulo),
    grupoDeCausas: item.grupoDeCausas ?? null,
    causas: item.causas.map((causa) => causa.descricao),
    cursos: item.cursos.map(cursoNaLinha),
    parecer,
    pendente: parecer === null || parecer.deixouDeValer,
  };
}

function tituloDoCurso(curso: CursoDaInscricao): string {
  const situacao = curso.eliminada ? ' (com eliminação neste curso)' : '';
  return `${curso.opcao}ª opção: ${curso.nome}${situacao}`;
}

/** Sem o valor, o texto já diz que não há posição ou nota, e o rótulo só o repetiria. */
function comRotulo(rotulo: string, valor: number | null, texto: string): string {
  return valor === null ? texto : `${rotulo}: ${texto}`;
}

function posicaoENotas(curso: CursoDaInscricao): readonly string[] {
  const { nota, notaSemAcrescimo } = notasDa(curso);
  return [
    comRotulo('Posição', curso.posicao, colocacaoDa(curso).posicao),
    comRotulo('Nota final', curso.notaFinal, nota),
    ...(notaSemAcrescimo ? [`Nota sem acréscimo: ${notaSemAcrescimo}`] : []),
  ];
}

/** São dois dados: o critério que desempatou e o empate que nenhum critério resolve. */
function desempateEEmpate(curso: CursoDaInscricao): readonly string[] {
  const { empate } = colocacaoDa(curso);
  const criterios = desempates(curso).map((criterio) => `Desempate: ${criterio}`);
  return empate ? [...criterios, empate] : criterios;
}

function cursoNaLinha(curso: CursoDaInscricao): CursoNaLinha {
  return {
    titulo: tituloDoCurso(curso),
    conferencia: [...posicaoENotas(curso), ...desempateEEmpate(curso)],
  };
}
