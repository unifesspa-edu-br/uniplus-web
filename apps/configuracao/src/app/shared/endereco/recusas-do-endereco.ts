import {
  distribuirCausas,
  type CausaDeCampo,
  type ProblemDetails,
  type ProblemValidationError,
} from '@uniplus/shared-core/http';
import { ehErroDeEndereco } from './endereco.model';

/** Uma recusa da API para um campo do pedido. */
interface RecusaDeCampo {
  readonly field: string;
  readonly message: string;
}

/** O nome que a pessoa lê de cada campo do endereço, pelo último trecho do caminho `endereco.<campo>`. */
const NOME_DO_CAMPO_DO_ENDERECO: Readonly<Record<string, string>> = {
  cep: 'CEP',
  logradouro: 'Logradouro',
  numero: 'Número',
  complemento: 'Complemento',
  bairro: 'Bairro',
  distrito: 'Distrito',
  cidade: 'Cidade',
  cidadecodigoibge: 'Cidade',
  cidadenome: 'Cidade',
  cidadeuf: 'Cidade',
  codigoibge: 'Cidade',
  nome: 'Cidade',
  uf: 'Cidade',
  latitude: 'Latitude',
  longitude: 'Longitude',
  nivelresolucao: 'Nível de resolução',
  origem: 'Origem',
};

/** O campo do endereço que a recusa aponta, ou `null` quando o caminho não o nomeia. */
export function nomeDoCampoDoEndereco(field: string): string | null {
  const ultimo =
    field
      .split('.')
      .at(-1)
      ?.replace(/\[\d+\]$/u, '') ?? '';
  return NOME_DO_CAMPO_DO_ENDERECO[ultimo.toLocaleLowerCase('pt-BR')] ?? null;
}

/**
 * Junta todas as recusas do endereço num só texto, na ordem em que chegam, já agrupadas por campo;
 * cada uma leva o nome do campo que aponta, mesmo sendo a única, quando o caminho o nomeia. O
 * componente de endereço mostra um erro só, então nenhuma recusa pode ficar de fora. Sem recusa,
 * devolve `null`.
 */
export function textoDasRecusasDoEndereco(recusas: readonly RecusaDeCampo[]): string | null {
  if (recusas.length === 0) return null;
  return recusas
    .map(({ field, message }) => {
      const campo = nomeDoCampoDoEndereco(field);
      return campo === null ? message : `${campo}: ${message}`;
    })
    .join(' ');
}

/** A causa aponta o endereço pelo campo ou pelo código; a causa sem campo nunca é do endereço. */
function ehRecusaDoEndereco(causa: ProblemValidationError): causa is CausaDeCampo {
  if (!causa.field) return false;
  return ehErroDeEndereco(causa.field) || ehErroDeEndereco(causa.code);
}

/**
 * As causas do problema que apontam o endereço, que o bloco do endereço mostra juntas: agrupadas
 * pelo campo que a pessoa lê, na ordem em que cada campo aparece, sem repetir a mesma causa.
 */
export function recusasDoEndereco(problema: ProblemDetails): CausaDeCampo[] {
  const doEndereco = (problema.errors ?? []).filter(ehRecusaDoEndereco);
  const { porCampo } = distribuirCausas(doEndereco, campoDoBlocoDoEndereco);
  return [...porCampo.values()].flat();
}

/** O campo que a pessoa lê; o caminho que não nomeia campo fica como a API o escreveu. */
function campoDoBlocoDoEndereco(campo: string): string {
  return nomeDoCampoDoEndereco(campo) ?? campo;
}

/** O problema sem as causas do endereço, para os campos e a área geral receberem as demais. */
export function semAsRecusasDoEndereco(problema: ProblemDetails): ProblemDetails {
  const errors = (problema.errors ?? []).filter((causa) => !ehRecusaDoEndereco(causa));
  return { ...problema, errors };
}
