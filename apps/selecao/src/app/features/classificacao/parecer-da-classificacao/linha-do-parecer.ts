import type {
  InscricaoComParecerDto,
  ParecerDaInscricaoAvaliadaDto,
  SentidoDoParecerCodigo,
} from '@uniplus/shared-data/selecao';
import { identificacaoSemNumero } from '../../parecer-da-banca/identificacao-sem-numero';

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
  readonly cursos: readonly string[];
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
    cursos: item.cursos.map(textoDoCurso),
    parecer,
    pendente: parecer === null || parecer.deixouDeValer,
  };
}

function textoDoCurso(curso: InscricaoComParecerDto['cursos'][number]): string {
  const situacao = curso.eliminada ? ' (com eliminação neste curso)' : '';
  return `${curso.opcao}ª opção: ${curso.nome}${situacao}`;
}
