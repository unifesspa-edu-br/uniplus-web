/** A regra do arquivo que um documento recebe e outros usam, e o caminho até o cartão dele. */
import { chaveDaExigencia } from './documentos-avaliados';
import { campoDaExigencia } from './envio-de-documentos';
import type { PermissaoDeEdicao } from './permissao-de-edicao';
import {
  type ExigenciaPedida,
  exigenciasPedidas,
  type ItemDeComprovacao,
} from './regras-de-documentos';

export type ExigidasPorChave = ReadonlyMap<string, ExigenciaPedida>;

export function exigidasDe(regras: readonly ItemDeComprovacao[]): ExigidasPorChave {
  return new Map(exigenciasPedidas(regras).map((e) => [e.chave, e]));
}

/** A exigência que recebe o arquivo usado por esta, quando a lista a mostra e ela o recebe. */
export function queRecebeOArquivo(
  exigida: ExigenciaPedida,
  exigidas: ExigidasPorChave,
): ExigenciaPedida | undefined {
  const chave = chaveDaExigencia({
    exigenciaId: exigida.exigenciaDeEnvioId as string,
    ocorrenciaId: exigida.ocorrenciaId,
  });
  const recebe = exigidas.get(chave);
  return recebe?.enviavel ? recebe : undefined;
}

/** O arquivo se troca onde é recebido: o pedido a quem o usa vale para quem o recebe. */
export function comOMesmoArquivo(
  exigida: ExigenciaPedida,
  exigidas: ExigidasPorChave,
): readonly ExigenciaPedida[] {
  const queUsam = [...exigidas.values()].filter(
    (outra) =>
      outra.exigenciaDeEnvioId === exigida.exigenciaId &&
      outra.ocorrenciaId === exigida.ocorrenciaId,
  );
  return [exigida, ...queUsam];
}

/** O arquivo só se lê quando nenhum documento que o usa pode ser mudado. */
export function soParaLeitura(
  exigida: ExigenciaPedida,
  exigidas: ExigidasPorChave,
  permissao: PermissaoDeEdicao | null,
): boolean {
  return comOMesmoArquivo(exigida, exigidas).every(
    (outra) => permissao?.motivoDaLeitura(enderecoDe(outra)) != null,
  );
}

/**
 * O endereço do cartão em que o arquivo do documento pedido se troca: o de quem recebe o arquivo, ou
 * o próprio. Nulo quando o documento não é pedido.
 */
export function cartaoDoDocumento(campo: string, exigidas: ExigidasPorChave): string | null {
  const pedida = [...exigidas.values()].find((exigida) => enderecoDe(exigida) === campo);
  if (!pedida) return null;
  const recebe = pedida.exigenciaDeEnvioId ? queRecebeOArquivo(pedida, exigidas) : undefined;
  return enderecoDe(recebe ?? pedida);
}

function enderecoDe({ exigenciaId, ocorrenciaId }: ExigenciaPedida): string {
  return campoDaExigencia(exigenciaId, ocorrenciaId);
}

export function tituloDoCartao(raiz: HTMLElement, campo: string): HTMLElement | null {
  const trecho = raiz.querySelector(`[data-campo="${campo}"]`);
  return trecho?.closest('li')?.querySelector<HTMLElement>('h4') ?? null;
}

/** O foco não chega ao que está num grupo recolhido: é preciso abri-lo antes. */
export function dentroDeGrupoFechado(elemento: Element | null): boolean {
  return elemento !== null && elemento.closest('[hidden]') !== null;
}

/** O foco vai ao título do cartão: o botão de envio fica desativado com o prazo encerrado. */
export function focarOCartao(raiz: HTMLElement, campo: string): void {
  tituloDoCartao(raiz, campo)?.focus();
}
