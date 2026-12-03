import type { ComprovanteDaInscricaoDto } from '@uniplus/shared-data/selecao';
import { type ModalidadeRotulada, rotuladasPelaOrdem } from '@uniplus/shared-inscricao/formulario';

/** Uma opção de curso do envio, como o comprovante a mostra. */
export interface OpcaoDeCursoExibida {
  /** "Curso" quando o processo admite uma só opção; senão "1ª opção" ou "2ª opção". */
  readonly rotulo: string;
  /** O nome do curso na versão da inscrição; nulo se a opção não foi declarada ou a versão não a nomeia. */
  readonly curso: string | null;
  /** O que a tela mostra da opção: o curso, ou que ela não foi declarada ou não tem nome. */
  readonly exibicao: string;
  /** Nulo quando a opção não foi declarada ou o processo não define pela inscrição as modalidades. */
  readonly modalidades: readonly ModalidadeRotulada[] | null;
}

type OpcoesDoComprovante = ComprovanteDaInscricaoDto['escolhasDeCurso'];

type OpcaoDeclarada = OpcoesDoComprovante['opcoesDeCurso'][number];

const SEGUNDA_OPCAO = 2;

/**
 * Os cursos do envio na ordem das opções. A API só traz as opções declaradas; com 2 admitidas, a 2ª
 * aparece sempre, e a que o envio não declarou diz isso.
 */
export function opcoesDeCursoExibidas(comprovante: OpcoesDoComprovante): OpcaoDeCursoExibida[] {
  const declaradas = [...comprovante.opcoesDeCurso].sort((a, b) => a.ordem - b.ordem);
  const admitePar = comprovante.numeroDeOpcoesDeCurso >= SEGUNDA_OPCAO;
  const rotuloDa = (ordem: number): string =>
    rotuloDaOpcao(ordem, admitePar || declaradas.length > 1);
  const exibidas = declaradas.map((o) => opcaoDeclarada(o, rotuloDa(o.ordem)));
  const faltaSegunda = admitePar && !declaradas.some((o) => o.ordem === SEGUNDA_OPCAO);
  return faltaSegunda ? [...exibidas, segundaNaoDeclarada(rotuloDa(SEGUNDA_OPCAO))] : exibidas;
}

/** A opção leva o número da ordem quando há mais de uma a distinguir; senão é só "Curso". */
function rotuloDaOpcao(ordem: number, numerada: boolean): string {
  return numerada ? `${ordem}ª opção` : 'Curso';
}

function opcaoDeclarada(opcao: OpcaoDeclarada, rotulo: string): OpcaoDeCursoExibida {
  return {
    rotulo,
    curso: opcao.nome,
    exibicao: opcao.nome ?? 'Curso não identificado',
    modalidades: opcao.modalidades ? rotuladasPelaOrdem(opcao.modalidades) : null,
  };
}

function segundaNaoDeclarada(rotulo: string): OpcaoDeCursoExibida {
  return { rotulo, curso: null, exibicao: 'Não declarada', modalidades: null };
}

export function listaDeEsperaDoComprovante(comprovante: OpcoesDoComprovante): string | null {
  if (!comprovante.indicaCursoDaListaDeEspera) return null;
  if (comprovante.ordemDaOpcaoNaListaDeEspera == null) return 'Não participa';
  return (
    comprovante.opcoesDeCurso.find(
      (opcao) => opcao.ordem === comprovante.ordemDaOpcaoNaListaDeEspera,
    )?.nome ?? 'Curso não identificado'
  );
}
