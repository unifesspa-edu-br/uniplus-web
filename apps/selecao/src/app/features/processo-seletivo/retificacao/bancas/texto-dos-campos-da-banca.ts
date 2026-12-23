import { dataLegivelDaRetificacao } from '../data-legivel-da-retificacao';
import { nomeDoCatalogo } from './rotulos-do-catalogo';

export type MapaDeNomes = ReadonlyMap<string, string>;

const NOMES: Readonly<Record<string, string>> = {
  formaDaSessao: 'forma da sessão',
  dataDeLiberacao: 'liberação da declaração',
  tipoBancaCodigo: 'tipo da banca',
  categoriasDocumentoCodigos: 'candidatos atendidos',
  impedeQuemAvaliouDeJulgarORecurso: 'impedimento de quem avaliou julgar o recurso',
  formaDeAberturaDoRecurso: 'abertura do recurso',
  divisao: 'divisão de votos',
  consequenciaDaAusencia: 'consequência da ausência',
  limiteDeCadastrosPorAvaliador: 'limite de cadastros por avaliador',
  formaDeAtribuicaoAosAvaliadores: 'forma de atribuição aos avaliadores',
  modo: 'modo de deliberação',
  integrantes: 'número de titulares',
  faixaDeIntegrantes: 'faixa de integrantes',
  temVicePresidente: 'vice-presidente',
  suplentes: 'suplentes',
  quorum: 'mínimo de votos',
  criterio: 'critério de votação',
  desempate: 'desempate',
  encerramento: 'encerramento da votação',
  semUnanimidade: 'resultado sem unanimidade',
  prazoValor: 'prazo de interposição',
  prazoUnidade: 'unidade do prazo',
  admiteInstanciaSuperior: 'instância superior',
  efeitoSuspensivo: 'efeito suspensivo',
  quemPodeRecorrer: 'quem pode recorrer',
  formularioCodigo: 'formulário',
  guardaDaVaga: 'guarda da vaga',
  prazoSegundaInstanciaValor: 'prazo da segunda instância',
  prazoSegundaInstanciaUnidade: 'unidade do prazo da segunda instância',
};

export function nomeDoCampoDaBanca(campo: string): string {
  return NOMES[campo] ?? 'outros dados';
}

/** A chave do nome da categoria no mapa, à parte dos códigos das outras listas, que podem coincidir. */
export function chaveDaCategoria(codigo: string): string {
  return `categoria:${codigo}`;
}

function candidatosAtendidos(item: unknown, nomes: MapaDeNomes): string {
  const codigos = Array.isArray(item) ? item.map(String) : [];
  return codigos.length ? valor(codigos.map(chaveDaCategoria), nomes) : 'todos';
}

export function valorDoCampo(campo: string, item: unknown, nomes: MapaDeNomes): string {
  if (campo === 'dataDeLiberacao')
    return dataLegivelDaRetificacao(typeof item === 'string' ? item : undefined);
  if (campo === 'categoriasDocumentoCodigos') return candidatosAtendidos(item, nomes);
  if (campo === 'formaDaSessao') return typeof item === 'string' ? item : 'não definida';
  if (
    (campo === 'prazoValor' || campo === 'prazoSegundaInstanciaValor') &&
    typeof item === 'string'
  )
    return item;
  return valor(item, nomes);
}

export function valor(item: unknown, nomes: MapaDeNomes): string {
  if (item == null || item === '') return 'não informado';
  if (typeof item === 'boolean') return item ? 'sim' : 'não';
  if (Array.isArray(item)) return item.map((parte) => valor(parte, nomes)).join(', ');
  if (typeof item === 'object') return faixa(item, nomes);
  if (typeof item === 'number') return String(item);
  return typeof item === 'string' ? nomeDoCatalogo(nomes, item) : nomeDoCatalogo(nomes, '');
}

function faixa(item: object, nomes: MapaDeNomes): string {
  if ('minimo' in item && 'maximo' in item)
    return `${String(item.minimo)} a ${String(item.maximo)}`;
  return nomeDoCatalogo(nomes, '');
}
