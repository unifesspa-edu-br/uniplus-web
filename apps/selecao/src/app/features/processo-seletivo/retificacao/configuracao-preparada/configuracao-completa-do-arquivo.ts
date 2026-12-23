import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { blocosAusentes } from './blocos-da-configuracao';
import { listasComChaves, type ListaComChaves } from './chaves-repetidas';
import { formaLegivel, partesLegiveis } from './forma-legivel';
import { formatoCompativel } from './formato-compativel';
import { naOrdemDaVersaoPublicada } from './na-ordem-da-versao-publicada';

const FORMATO_NAO_ACEITO =
  'O formato do arquivo não é aceito. Escolha um arquivo de configuração de processo seletivo.';
const ARQUIVO_SEM_IDENTIFICADOR =
  'O arquivo não informa o identificador do processo. Sem ele, não pode ser usado.';
const PROCESSO_SEM_IDENTIFICADOR =
  'Este processo não tem identificador publicado. Sem ele, não é possível conferir se o arquivo é deste processo.';

export type ResultadoDaConfiguracaoCompleta =
  | { readonly recusas: readonly string[] }
  | { readonly documento: DocumentoDaConfiguracao };

/**
 * Confere se o arquivo pode ser a nova configuração inteira do processo e reúne todos os motivos de
 * recusa. As referências entre os itens ficam com a API, que confere o documento completo.
 */
export function configuracaoCompletaDoArquivo(
  publicado: DocumentoDaConfiguracao,
  arquivo: unknown,
): ResultadoDaConfiguracaoCompleta {
  if (!ehDocumento(arquivo)) return { recusas: [FORMATO_NAO_ACEITO] };
  const listas = listasComChaves(partesLegiveis(arquivo));
  const recusas = [
    ...(formatoCompativel(arquivo) ? [] : [FORMATO_NAO_ACEITO]),
    ...recusasDoProcesso(publicado, arquivo),
    ...recusasDaEstrutura(arquivo),
    ...listas.flatMap(recusasDeItemSemChave),
    ...listas.flatMap(recusasDeItemRepetido),
  ];
  return recusas.length ? { recusas } : { documento: naOrdemDaVersaoPublicada(publicado, arquivo) };
}

function ehDocumento(valor: unknown): valor is DocumentoDaConfiguracao {
  return valor !== null && typeof valor === 'object' && !Array.isArray(valor);
}

function recusasDoProcesso(
  publicado: DocumentoDaConfiguracao,
  arquivo: DocumentoDaConfiguracao,
): string[] {
  const esperado = publicado.identificacao?.identificadorLegivel;
  const recebido = arquivo.identificacao?.identificadorLegivel;
  if (!recebido) return [ARQUIVO_SEM_IDENTIFICADOR];
  if (!esperado) return [PROCESSO_SEM_IDENTIFICADOR];
  if (recebido === esperado) return [];
  return [
    `O arquivo é de outro processo. Identificador no arquivo: ${recebido}. Identificador deste processo: ${esperado}.`,
  ];
}

function recusasDaEstrutura(arquivo: DocumentoDaConfiguracao): string[] {
  if (formaLegivel(arquivo)) return [];
  const nomes = blocosAusentes(arquivo, partesLegiveis(arquivo));
  return nomes.length
    ? nomes.map((nome) => `Não foi possível ler esta parte do arquivo: ${nome}.`)
    : ['Não foi possível ler todas as informações do arquivo.'];
}

function recusasDeItemSemChave({ chaves, ...lugar }: ListaComChaves): string[] {
  return chaves.flatMap((chave, posicao) =>
    chave
      ? []
      : [`Há um item sem chave no arquivo: ${nomeDoLugar(lugar)}, posição ${posicao + 1}.`],
  );
}

function recusasDeItemRepetido({ chaves, ...lugar }: ListaComChaves): string[] {
  const repetidas = chaves.filter((chave, posicao) => chave && chaves.indexOf(chave) !== posicao);
  return [...new Set(repetidas)].map(
    (chave) => `Há itens repetidos no arquivo: ${nomeDoLugar(lugar)} com a chave “${chave}”.`,
  );
}

function nomeDoLugar(lugar: Omit<ListaComChaves, 'chaves'>): string {
  const { parte, posicaoDaEtapa, chaveDaBanca } = lugar;
  if (chaveDaBanca) return `${parte} da banca “${chaveDaBanca}”`;
  return posicaoDaEtapa === undefined ? parte : `${parte} da etapa ${posicaoDaEtapa + 1}`;
}
