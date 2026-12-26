import type {
  DocumentoDaConfiguracao,
  DocumentoDaConfiguracaoExigencia,
} from '@uniplus/shared-data/selecao';
import { nomeDoFormulario } from '../nome-do-formulario';
import { mudancasDasBancas } from './bancas-no-resumo';
import { mudancasDasEtapas, mudancasDasFases } from './fases-e-etapas-no-resumo';
import { mesmoConteudo } from './mesmo-conteudo';
import { linhaDaOrdem, MUDANCA_DE_ORDEM } from './ordem-no-resumo';
import { mudancasDosMotivos } from './motivos-no-resumo';
import { mudancasDasOutrasPartes, OUTRAS_PARTES } from './outras-partes-no-resumo';
import { mudancasDasRegrasDeComprovacao } from './regras-de-comprovacao-no-resumo';
import { semCamposSomenteDeLeitura } from './sem-campos-somente-de-leitura';
import {
  novos,
  retirados,
  situacao,
  situacaoComDetalhes,
  type GrupoDeMudancas,
  type ItemComDetalhes,
  type NomesDosCadastros,
  type SituacaoNoArquivo,
} from './situacao-no-arquivo';

type Documento = DocumentoDaConfiguracao;
type Dados = [publicado: Documento, arquivo: Documento, nomes: NomesDosCadastros];
type Formulario = NonNullable<Documento['formularios']>[number];

const REGRAS_DE_COMPROVACAO = 'Regras de comprovação';
const PARA_QUE_SERVEM_AS_REGRAS =
  'Cada regra diz como os documentos exigidos são combinados: todos juntos ou uma quantidade mínima deles.';

/** O que entra, sai e muda quando a configuração do arquivo toma o lugar da publicada. */
export function mudancasDoArquivo(...dados: Dados): GrupoDeMudancas[] {
  return mudancasPorGrupo(...dados)
    .map(([nome, situacoes]) => ({
      nome,
      explicacao: nome === REGRAS_DE_COMPROVACAO ? PARA_QUE_SERVEM_AS_REGRAS : undefined,
      situacoes: situacoes.filter(({ itens }) => itens.length),
    }))
    .filter(({ situacoes }) => situacoes.length);
}

function mudancasPorGrupo(...dados: Dados): (readonly [string, SituacaoNoArquivo[]])[] {
  const [publicado, arquivo] = dados;
  return [
    ['Fases', mudancasDasFases(...dados)],
    ['Etapas', mudancasDasEtapas(...dados)],
    ['Formulários', mudancasDosFormularios(publicado, arquivo)],
    ['Documentos exigidos', mudancasDasExigencias(...dados)],
    [REGRAS_DE_COMPROVACAO, mudancasDasRegrasDeComprovacao(...dados)],
    ['Bancas', mudancasDasBancas(...dados)],
    ['Motivos de decisão', mudancasDosMotivos(publicado, arquivo)],
    [OUTRAS_PARTES, mudancasDasOutrasPartes(publicado, arquivo, dados[2].rotulos)],
  ];
}

function mudancasDosFormularios(publicado: Documento, arquivo: Documento): SituacaoNoArquivo[] {
  return incluidosRetiradosEAlterados<Formulario>(publicado, arquivo, {
    itens: (documento) => documento.formularios ?? [],
    chave: ({ codigo }) => codigo,
    nome: ({ titulo }) => nomeDoFormulario(titulo),
    iguais: (antes, depois) =>
      mesmoConteudo(comPermissaoDeEnvio(antes), comPermissaoDeEnvio(depois), 'formularios'),
    detalhes: ({ permiteEnviarComOCadastroEmAnalise: permite }) =>
      permite === false ? [{ texto: 'Não permite enviar com o cadastro em análise' }] : [],
    comOrdem: 'dos formulários',
  });
}

/** Este é o campo booleano em que a ausência vale «sim»: nos outros, ela vale «não». */
function comPermissaoDeEnvio(formulario: Formulario): Formulario {
  const permite = formulario.permiteEnviarComOCadastroEmAnalise ?? true;
  return { ...formulario, permiteEnviarComOCadastroEmAnalise: permite };
}

function mudancasDasExigencias(
  publicado: Documento,
  arquivo: Documento,
  nomes: NomesDosCadastros,
): SituacaoNoArquivo[] {
  return incluidosRetiradosEAlterados<DocumentoDaConfiguracaoExigencia>(publicado, arquivo, {
    itens: (documento) => documento.documentosExigidos?.exigencias ?? [],
    chave: ({ chave }) => chave,
    nome: nomes.exigencia,
    iguais: mesmaExigencia,
  });
}

/** Sem tamanho no arquivo, vale o do tipo de documento, que a versão publicada já traz preenchido. */
function mesmaExigencia(
  publicada: DocumentoDaConfiguracaoExigencia,
  doArquivo: DocumentoDaConfiguracaoExigencia,
): boolean {
  const { tamanhoMaximoBytes } = doArquivo;
  return mesmoConteudo(
    tamanhoMaximoBytes == null ? { ...publicada, tamanhoMaximoBytes } : publicada,
    doArquivo,
    'documentosExigidos.exigencias',
  );
}

interface Leitura<T> {
  readonly itens: (documento: Documento) => readonly T[];
  readonly chave: (item: T) => string;
  readonly nome: (item: T) => string;
  readonly iguais: (publicado: T, doArquivo: T) => boolean;
  /** O que se diz de cada item incluído. */
  readonly detalhes?: (item: T) => ItemComDetalhes['detalhes'];
  /** Como a linha da ordem chama os itens, quando a posição deles tem efeito. */
  readonly comOrdem?: string;
}

function incluidosRetiradosEAlterados<T>(
  publicado: Documento,
  arquivo: Documento,
  leitura: Leitura<T>,
): SituacaoNoArquivo[] {
  const { itens, chave, nome, detalhes = () => [], comOrdem } = leitura;
  const comparacao = { antes: itens(publicado), depois: itens(arquivo), chave };
  const incluido = (item: T) => ({ nome: nome(item), detalhes: detalhes(item) });
  return [
    situacaoComDetalhes('Incluídos', novos(comparacao).map(incluido)),
    situacao('Retirados', retirados(comparacao).map(nome)),
    situacao('Alterados', alterados(publicado, arquivo, leitura).map(nome)),
    situacao(MUDANCA_DE_ORDEM, comOrdem ? linhaDaOrdem(comOrdem, comparacao, nome) : []),
  ];
}

/** Compara sem o que a API só devolve, e entrega os itens do arquivo com os nomes para mostrar. */
function alterados<T>(
  publicado: Documento,
  arquivo: Documento,
  { itens, chave, iguais }: Leitura<T>,
): T[] {
  const editaveis = itens(semCamposSomenteDeLeitura(arquivo));
  const anteriores = new Map(
    itens(semCamposSomenteDeLeitura(publicado)).map((item) => [chave(item), item]),
  );
  return itens(arquivo).filter((_, posicao) => {
    const anterior = anteriores.get(chave(editaveis[posicao]));
    return anterior !== undefined && !iguais(anterior, editaveis[posicao]);
  });
}
