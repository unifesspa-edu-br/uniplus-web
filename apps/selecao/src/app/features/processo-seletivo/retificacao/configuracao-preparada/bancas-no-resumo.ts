import type {
  DocumentoDaConfiguracao,
  DocumentoDaConfiguracaoBanca,
} from '@uniplus/shared-data/selecao';
import { codigoComNome } from '@uniplus/shared-utils';
import { descricaoDaSessao } from '../../wizard/shared/bancas/descricao-da-sessao';
import {
  CAMPOS_DA_REGRA,
  diferencasDasBancas,
  type DiferencaDasBancas,
} from '../bancas/diferencas-das-bancas';
import { atendimentoPorExtenso } from '../bancas/modalidades-da-banca-no-resumo';
import {
  nomeDoCampoDaBanca,
  valorDoCampo,
  type MapaDeNomes,
} from '../bancas/texto-dos-campos-da-banca';
import { modalidadesDoDocumento } from '../vagas/conjunto-do-documento';
import { CAMPOS_NOVOS_DA_BANCA, type BancaComCamposNovos } from '../campos-novos-do-contrato';
import { linhasDaOrdemDasBancas } from './ordem-das-bancas-no-resumo';
import { MUDANCA_DE_ORDEM } from './ordem-no-resumo';
import {
  comInicialMaiuscula,
  situacao,
  type DetalheNoArquivo,
  type NomesDosCadastros,
  type SituacaoNoArquivo,
} from './situacao-no-arquivo';

type Documento = DocumentoDaConfiguracao;
type Banca = DocumentoDaConfiguracaoBanca;

interface BancaNoResumo {
  readonly nome: string;
  readonly banca: Banca | undefined;
}

type LeituraDoDetalhe = (banca: Banca) => DetalheNoArquivo | undefined;

export function mudancasDasBancas(
  publicado: Documento,
  arquivo: Documento,
  nomes: NomesDosCadastros,
): SituacaoNoArquivo[] {
  const diferencas = diferencasDasBancas(publicado, arquivo);
  const lista = (procurado: 'incluida' | 'retirada') =>
    diferencas.flatMap((item) => (item.estado === procurado ? [bancaNoResumo(item, nomes)] : []));
  return [
    bancasIncluidas(lista('incluida'), arquivo, nomes),
    situacaoDasBancas('Retiradas', lista('retirada')),
    situacao(MUDANCA_DE_ORDEM, linhasDaOrdemDasBancas(publicado, arquivo, nomes)),
  ];
}

function bancasIncluidas(
  bancas: readonly BancaNoResumo[],
  arquivo: Documento,
  { rotulos }: NomesDosCadastros,
): SituacaoNoArquivo {
  const doProcesso = modalidadesDoDocumento(arquivo);
  const leituras = [
    sessao,
    modalidades(rotulos, doProcesso),
    formaDeDecidir(rotulos),
    recurso(rotulos),
  ];
  return { ...situacaoDasBancas('Incluídas', bancas), detalhes: detalhes(bancas, leituras) };
}

function recurso(nomes: MapaDeNomes): LeituraDoDetalhe {
  return (banca: BancaComCamposNovos) => {
    const campos = CAMPOS_NOVOS_DA_BANCA.filter((campo) => banca[campo] != null);
    const texto = campos
      .map((campo) => `${nomeDoCampoDaBanca(campo)}: ${valorDoCampo(campo, banca[campo], nomes)}`)
      .join('; ');
    return texto ? { texto: comInicialMaiuscula(texto) } : undefined;
  };
}

function bancaNoResumo(
  { banca, parte }: DiferencaDasBancas,
  nomes: NomesDosCadastros,
): BancaNoResumo {
  return { nome: `${nomes.banca(banca)}, ${parte.tipo} ${parte.nome}`, banca };
}

/** Várias bancas do mesmo tipo no mesmo lugar têm o mesmo nome: a linha sai uma vez, com o total. */
function situacaoDasBancas(nome: string, bancas: readonly BancaNoResumo[]): SituacaoNoArquivo {
  const itens = porNome(bancas).map(([banca, { length }]) =>
    length === 1 ? banca : `${banca}: ${length} ${nome.toLocaleLowerCase('pt-BR')}`,
  );
  return { nome, itens, total: bancas.length };
}

function porNome(bancas: readonly BancaNoResumo[]): [string, readonly BancaNoResumo[]][] {
  const nomes = [...new Set(bancas.map(({ nome }) => nome))];
  return nomes.map((nome) => [nome, bancas.filter((banca) => banca.nome === nome)]);
}

function detalhes(
  bancas: readonly BancaNoResumo[],
  leituras: readonly LeituraDoDetalhe[],
): DetalheNoArquivo[][] {
  return porNome(bancas).map(([, iguais]) =>
    leituras.flatMap((leitura) => semRepetir(iguais, leitura)),
  );
}

/** O mesmo detalhe sai uma vez; o número de bancas só aparece quando ele não vale para todas. */
function semRepetir(
  bancas: readonly BancaNoResumo[],
  leitura: LeituraDoDetalhe,
): DetalheNoArquivo[] {
  const lidos = bancas.flatMap(({ banca }) => (banca && leitura(banca)) ?? []);
  const porConteudo = new Map(lidos.map((detalhe) => [JSON.stringify(detalhe), detalhe]));
  return [...porConteudo].map(([conteudo, detalhe]) => {
    const quantidade = lidos.filter((outro) => JSON.stringify(outro) === conteudo).length;
    if (quantidade === bancas.length) return detalhe;
    const total = `(${quantidade} ${quantidade === 1 ? 'banca' : 'bancas'})`;
    return { ...detalhe, texto: `${detalhe.texto} ${total}` };
  });
}

function sessao({ formaDaSessao }: Banca): DetalheNoArquivo | undefined {
  const texto = formaDaSessao?.forma ? descricaoDaSessao(formaDaSessao) : undefined;
  return texto === undefined ? undefined : { texto: comInicialMaiuscula(texto) };
}

/** Os nomes das modalidades têm vírgula: duas ou mais saem em lista, e não no meio da frase. */
function modalidades(nomes: MapaDeNomes, doProcesso: readonly string[]): LeituraDoDetalhe {
  return ({ modalidadesDaConvocacao }) => {
    const codigos = [...new Set(modalidadesDaConvocacao ?? [])];
    const atendidas = atendimentoPorExtenso(modalidadesDaConvocacao, nomes, doProcesso);
    const texto = `Modalidades atendidas: ${atendidas}`;
    const faltaAlguma = doProcesso.some((codigo) => !codigos.includes(codigo));
    return codigos.length > 1 && (faltaAlguma || !doProcesso.length)
      ? { texto, itens: codigos.map((codigo) => codigoComNome(codigo, nomes.get(codigo))) }
      : { texto };
  };
}

function formaDeDecidir(nomes: MapaDeNomes): LeituraDoDetalhe {
  return ({ regraDeDeliberacao }) => {
    const campos = CAMPOS_DA_REGRA.filter((campo) => regraDeDeliberacao?.[campo] != null).map(
      (campo) =>
        `${nomeDoCampoDaBanca(campo)}: ${valorDoCampo(campo, regraDeDeliberacao?.[campo], nomes)}`,
    );
    return campos.length ? { texto: comInicialMaiuscula(campos.join('; ')) } : undefined;
  };
}
