import type { ArquivoEmEnvio } from '@uniplus/shared-ui/components';
import { idsDeDescricao } from '@uniplus/shared-utils';

import type { AnexoDoEdital } from '../../processo-seletivo.models';
import { haRecusaAtiva, type RecusaOrdenada } from '../recusas/ordem-das-recusas';

/** Quantos anexos um edital aceita. */
export const LIMITE_DE_ANEXOS = 20;

/** O teto de cada anexo no domínio: 20 MB. */
export const TAMANHO_MAXIMO_DO_ANEXO_MB = 20;

/** O tamanho máximo do nome no download, com a extensão. */
const TAMANHO_MAXIMO_DO_NOME = 120;

/** O que o nome não pode ter, além dos caracteres de controle. */
const CARACTERES_PROIBIDOS_NO_NOME = '/\\<>:"|?*;';

/** O formato de cada extensão aceita e o tipo de mídia que o envio declara para ela. */
const TIPO_DE_MIDIA_POR_EXTENSAO: ReadonlyMap<string, string> = new Map([
  ['pdf', 'application/pdf'],
  ['docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  ['odt', 'application/vnd.oasis.opendocument.text'],
]);

/** As extensões que o campo de arquivo aceita, no formato do atributo `accept`. */
export const EXTENSOES_DO_ANEXO = [...TIPO_DE_MIDIA_POR_EXTENSAO.keys()]
  .map((e) => `.${e}`)
  .join(',');

export function envioEmAndamento({ fase }: AnexoDoEdital): boolean {
  return fase === 'iniciando' || fase === 'enviando' || fase === 'confirmando';
}

/** A fase que a lista de envio mostra: `encerrado` é o anexo que só resta retirar. */
export function faseDoItem(anexo: AnexoDoEdital): ArquivoEmEnvio['fase'] {
  const codigo = anexo.noServidor?.situacao.codigo;
  return codigo === 'RECUSADO' ||
    codigo === 'REENVIO_NECESSARIO' ||
    (codigo === 'PENDENTE' && !anexo.envioEmAberto)
    ? 'encerrado'
    : anexo.fase;
}

/** A extensão do arquivo em minúsculas e sem o ponto; vazia quando não há. */
export function extensaoDoArquivo(nomeArquivo: string): string {
  const ponto = nomeArquivo.lastIndexOf('.');
  return ponto < 0 ? '' : nomeArquivo.slice(ponto + 1).toLowerCase();
}

/** O tipo de mídia que o envio declara; nulo quando a extensão não é de um formato aceito. */
export function tipoDeMidiaDoAnexo(nomeArquivo: string): string | null {
  return TIPO_DE_MIDIA_POR_EXTENSAO.get(extensaoDoArquivo(nomeArquivo)) ?? null;
}

export function tipoDeMidiaDoPdf(nomeArquivo: string): string | null {
  return extensaoDoArquivo(nomeArquivo) === 'pdf' ? 'application/pdf' : null;
}

export function excessoDeAnexos(quantidade: number): string | null {
  return quantidade > LIMITE_DE_ANEXOS
    ? `O edital aceita no máximo ${LIMITE_DE_ANEXOS} anexos.`
    : null;
}

/** O nome com que o anexo começa: o do arquivo, sem a extensão, que o servidor acrescenta. */
export function nomeInicialDoAnexo(nomeArquivo: string): string {
  const ponto = nomeArquivo.lastIndexOf('.');
  return ponto <= 0 ? nomeArquivo : nomeArquivo.slice(0, ponto);
}

/**
 * O nome do anexo como o servidor o normaliza: aparado, em NFC e sem a extensão do arquivo, que
 * ele acrescenta uma só vez. Vazio quando só sobrava a extensão.
 */
function nomeSemExtensao(nome: string, nomeArquivo: string): string {
  const extensao = extensaoDoArquivo(nomeArquivo);
  const sufixo = extensao === '' ? '' : `.${extensao}`;
  const limpo = nome.trim().normalize('NFC');
  return sufixo !== '' && limpo.toLowerCase().endsWith(sufixo)
    ? limpo.slice(0, -sufixo.length).trimEnd()
    : limpo;
}

/** O nome com que o anexo é baixado: o normalizado, com a extensão do arquivo uma só vez. */
export function nomeNoDownload(nome: string, nomeArquivo: string): string {
  const extensao = extensaoDoArquivo(nomeArquivo);
  return `${nomeSemExtensao(nome, nomeArquivo)}${extensao === '' ? '' : `.${extensao}`}`;
}

/**
 * Por que o servidor recusaria o nome, ou `null` quando ele serve. Espelha a regra do download:
 * obrigatório, sem separador de caminho nem caractere de controle, e com no máximo
 * {@link TAMANHO_MAXIMO_DO_NOME} caracteres contando a extensão.
 */
export function recusaDoNomeDoAnexo(nome: string, nomeArquivo: string): string | null {
  const limpo = nomeSemExtensao(nome, nomeArquivo);
  if (limpo === '') return 'Informe o nome do anexo.';
  if ([...limpo].some(proibido)) {
    return `O nome do anexo não pode ter caractere de controle nem nenhum destes: ${[...CARACTERES_PROIBIDOS_NO_NOME].join(' ')}`;
  }
  if (nomeNoDownload(nome, nomeArquivo).length > TAMANHO_MAXIMO_DO_NOME) {
    return `O nome do anexo passa de ${TAMANHO_MAXIMO_DO_NOME} caracteres com a extensão.`;
  }
  return null;
}

function proibido(caractere: string): boolean {
  const codigo = caractere.codePointAt(0) ?? 0;
  const deControle = codigo < 0x20 || (codigo >= 0x7f && codigo <= 0x9f);
  return deControle || CARACTERES_PROIBIDOS_NO_NOME.includes(caractere);
}

/** O anexo que o servidor já selou: só ele pode ser publicado. */
export function anexoConfirmado(anexo: AnexoDoEdital): boolean {
  return anexo.fase === 'confirmado' && anexo.documentoAPublicarId !== undefined;
}

const ANEXO_NAO_ENVIADO_POR_COMPLETO =
  'Há anexo do edital que ainda não foi confirmado. Aguarde o envio e a verificação, ou retire o anexo antes de publicar.';

/**
 * O que impede de publicar por causa dos anexos. Cada recusa é a que o servidor faria, dita antes
 * de o operador confirmar o único clique do wizard que não se desfaz.
 */
export function mensagensDosAnexos(anexos: readonly AnexoDoEdital[]): string[] {
  const excesso = excessoDeAnexos(anexos.length);
  return [
    ...(excesso ? [excesso] : []),
    ...(anexos.some((anexo) => !anexoConfirmado(anexo)) ? [ANEXO_NAO_ENVIADO_POR_COMPLETO] : []),
    ...anexos.filter(anexoConfirmado).flatMap(recusaDoNomeComoMensagem),
  ];
}

function recusaDoNomeComoMensagem(anexo: AnexoDoEdital): string[] {
  const recusa = recusaDoNomeDoAnexo(anexo.nome, anexo.nomeArquivo);
  return recusa === null ? [] : [`Anexo ${anexo.nomeArquivo}: ${recusa}`];
}

/** O que a tela diz do nome de um anexo: as recusas do servidor a ele e a ligação com o campo. */
export interface EstadoDoNomeDoAnexo {
  /** Por que o nome não serviria, dito enquanto se digita, não só ao publicar; `null` quando serve. */
  readonly erro: string | null;
  readonly recusas: readonly RecusaOrdenada[];
  readonly invalido: boolean;
  readonly descritoPor: string | null;
}

export function estadoDoNomeDoAnexo(
  { id, nome, nomeArquivo }: AnexoDoEdital,
  recusas: readonly RecusaOrdenada[],
  motivo: string | null = null,
): EstadoDoNomeDoAnexo {
  const erroLocal = recusaDoNomeDoAnexo(nome, nomeArquivo);
  return {
    erro: erroLocal,
    recusas,
    invalido: erroLocal !== null || haRecusaAtiva(recusas),
    descritoPor: idsDoNome(id, erroLocal !== null, recusas.length > 0, motivo),
  };
}

function idsDoNome(
  id: string,
  comErro: boolean,
  comRecusa: boolean,
  motivo: string | null,
): string | null {
  return idsDeDescricao(
    `anexo-nome-dica-${id}`,
    comErro ? `anexo-nome-erro-${id}` : null,
    comRecusa ? `anexo-nome-recusa-${id}` : null,
    motivo,
  );
}

export function campoDoAnexo(campo: string): { posicao: number; resto: string } | null {
  const partes = /^anexos\[(\d+)\](.*)$/.exec(campo);
  return partes ? { posicao: Number(partes[1]), resto: partes[2] } : null;
}
