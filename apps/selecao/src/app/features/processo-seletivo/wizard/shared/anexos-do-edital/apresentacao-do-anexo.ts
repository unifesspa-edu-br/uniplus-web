import type { AnexoDoEdital } from '../../processo-seletivo.models';
import { faseDoItem } from './anexos-do-edital';
import { formatoDoArquivo } from './leitura-dos-anexos-publicados';

export function formatoDoAnexo({ noServidor, nomeArquivo }: AnexoDoEdital): string {
  return noServidor?.formato.rotulo ?? formatoDoArquivo(nomeArquivo);
}

export function formatoESituacao(anexo: AnexoDoEdital): string {
  return [formatoDoAnexo(anexo), anexo.noServidor?.situacao.rotulo].filter(Boolean).join(' · ');
}

export function detalheDoItem(anexo: AnexoDoEdital): string {
  return faseDoItem(anexo) === 'encerrado' ? formatoDoAnexo(anexo) : formatoESituacao(anexo);
}

export function mensagemDoItem(anexo: AnexoDoEdital): string | undefined {
  if (faseDoItem(anexo) !== 'encerrado') return anexo.mensagem;
  const situacao = anexo.noServidor?.situacao.rotulo;
  const mensagem = anexo.mensagem ?? 'Retire este anexo e envie o arquivo de novo.';
  return situacao ? `${situacao}. ${mensagem}` : mensagem;
}
