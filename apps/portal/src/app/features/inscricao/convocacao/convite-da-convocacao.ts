import {
  type ConvocacaoDaInscricaoDto,
  type FormularioDaConvocacaoResumoDto,
  type IdentificacaoDoFormularioDaConvocacao,
  SituacaoDoPreenchimentoCodigo,
} from '@uniplus/shared-data/selecao';
import { codigoComNome } from '@uniplus/shared-utils';

import { rotaDoComprovante } from './rota-do-comprovante';
import { foiEnviado, periodoDoEnvio, situacaoDoEnvio } from './situacao-do-envio';
import { tituloDoFormulario } from './titulo-do-formulario';

/** Uma convocação como a pessoa a vê dentro da inscrição dela. */
export interface ConviteDaConvocacao {
  readonly id: string;
  readonly chamada: string;
  readonly curso: string;
  readonly modalidade: string;
  readonly formularios: readonly FormularioDoConvite[];
}

/** Um formulário que a convocação pede, com o prazo e a situação do envio. */
export interface FormularioDoConvite {
  readonly codigo: string;
  readonly titulo: string;
  /** Nulo enquanto o prazo de envio não foi definido. */
  readonly periodo: string | null;
  readonly situacao: string;
  /** Só com o prazo aberto o formulário pode ser aberto. */
  readonly link: LinkDoFormulario | null;
  /** O comprovante do último envio, que continua disponível depois do prazo. */
  readonly comprovante: LinkDoFormulario | null;
}

export interface LinkDoFormulario {
  readonly nome: string;
  readonly rota: readonly string[];
}

/** O que os links dos formulários de uma mesma convocação têm em comum. */
interface DestinoDaConvocacao {
  readonly nome: string;
  readonly rota: readonly string[];
  readonly convocacao: Omit<IdentificacaoDoFormularioDaConvocacao, 'formularioCodigo'>;
  readonly temVariosFormularios: boolean;
}

export function convitesDaInscricao(
  processoId: string,
  convocacoes: readonly ConvocacaoDaInscricaoDto[],
): readonly ConviteDaConvocacao[] {
  return convocacoes.map((convocacao) => {
    const destino: DestinoDaConvocacao = {
      nome: nomeQueDistingue(convocacao, convocacoes),
      rota: ['/inscricao', processoId, 'convocacoes', convocacao.id, 'formularios'],
      convocacao: { processoSeletivoId: processoId, convocacaoId: convocacao.id },
      temVariosFormularios: convocacao.formularios.length > 1,
    };
    return conviteDaConvocacao(convocacao, destino);
  });
}

function conviteDaConvocacao(
  convocacao: ConvocacaoDaInscricaoDto,
  destino: DestinoDaConvocacao,
): ConviteDaConvocacao {
  return {
    id: convocacao.id,
    chamada: chamadaDa(convocacao),
    curso: convocacao.nomeDoCurso,
    modalidade: modalidadeDa(convocacao),
    formularios: formulariosDoConvite(convocacao.formularios, destino),
  };
}

/** Formulários de mesmo título, ou sem título, levam o número de ordem para não se confundirem. */
function formulariosDoConvite(
  resumos: readonly FormularioDaConvocacaoResumoDto[],
  destino: DestinoDaConvocacao,
): readonly FormularioDoConvite[] {
  const titulos = resumos.map(tituloDoFormulario);
  return resumos.map((resumo, ordem) => {
    const titulo = titulos[ordem];
    const repetido = titulos.indexOf(titulo) !== titulos.lastIndexOf(titulo);
    return formularioDoConvite(resumo, repetido ? `${titulo} ${ordem + 1}` : titulo, destino);
  });
}

/** A chamada e o curso, com a modalidade só quando outra convocação da inscrição repete os dois. */
function nomeQueDistingue(
  convocacao: ConvocacaoDaInscricaoDto,
  todas: readonly ConvocacaoDaInscricaoDto[],
): string {
  const chamadaECurso = `${chamadaDa(convocacao)}, ${convocacao.nomeDoCurso}`;
  const repete = todas.some(
    (outra) =>
      outra.id !== convocacao.id &&
      outra.numeroDaChamada === convocacao.numeroDaChamada &&
      outra.nomeDoCurso === convocacao.nomeDoCurso,
  );
  return repete ? `${chamadaECurso}, ${modalidadeDa(convocacao)}` : chamadaECurso;
}

function chamadaDa({ numeroDaChamada }: ConvocacaoDaInscricaoDto): string {
  return `${numeroDaChamada}ª chamada`;
}

function modalidadeDa({ modalidadeCodigo, modalidadeNome }: ConvocacaoDaInscricaoDto): string {
  return codigoComNome(modalidadeCodigo, modalidadeNome);
}

function formularioDoConvite(
  resumo: FormularioDaConvocacaoResumoDto,
  titulo: string,
  destino: DestinoDaConvocacao,
): FormularioDoConvite {
  const { titulo: situacao, mostraFormulario } = situacaoDoEnvio(resumo);
  return {
    codigo: resumo.codigo,
    titulo,
    periodo: periodoDoEnvio(resumo),
    situacao,
    link: mostraFormulario ? linkDoFormulario(resumo, titulo, destino) : null,
    comprovante: linkDoComprovante(resumo, titulo, destino),
  };
}

function linkDoFormulario(
  resumo: FormularioDaConvocacaoResumoDto,
  titulo: string,
  destino: DestinoDaConvocacao,
): LinkDoFormulario {
  return {
    nome: nomeDoLink(`${verboDoLink(resumo)} formulário`, titulo, destino),
    rota: [...destino.rota, resumo.codigo],
  };
}

function linkDoComprovante(
  { codigo, numeroDoUltimoComprovante: numero }: FormularioDaConvocacaoResumoDto,
  titulo: string,
  destino: DestinoDaConvocacao,
): LinkDoFormulario | null {
  if (!numero) return null;
  return {
    nome: nomeDoLink('Ver comprovante', titulo, destino),
    rota: rotaDoComprovante({ ...destino.convocacao, formularioCodigo: codigo }, numero),
  };
}

function nomeDoLink(acao: string, titulo: string, destino: DestinoDaConvocacao): string {
  const nome = `${acao} da ${destino.nome}`;
  return destino.temVariosFormularios ? `${nome}, ${titulo}` : nome;
}

function verboDoLink(resumo: FormularioDaConvocacaoResumoDto): string {
  if (foiEnviado(resumo)) return 'Ver';
  const temRascunho = resumo.situacao?.codigo === SituacaoDoPreenchimentoCodigo.RASCUNHO;
  return temRascunho ? 'Continuar' : 'Preencher';
}
