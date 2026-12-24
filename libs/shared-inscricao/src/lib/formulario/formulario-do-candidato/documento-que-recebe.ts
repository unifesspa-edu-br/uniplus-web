/** A regra do arquivo que um documento recebe e outros usam, e o caminho até o cartão dele. */
import { chaveDaExigencia } from './documentos-avaliados';
import { type ExigenciaPedida } from './regras-de-documentos';

export type ExigidasPorChave = ReadonlyMap<string, ExigenciaPedida>;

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

/** O foco vai ao título do cartão: o botão de envio fica desativado com o prazo encerrado. */
export function focarOCartao(raiz: HTMLElement, campo: string): void {
  const trecho = raiz.querySelector(`[data-campo="${campo}"]`);
  trecho?.closest('li')?.querySelector<HTMLElement>('h4')?.focus();
}
