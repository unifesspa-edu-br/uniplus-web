import type { BlocoDoTexto } from './blocos-do-texto';
import { criarLeitor } from './leitor-de-markdown';
import { montarBlocos } from './montar-blocos';
import { marcacaoNaoAceita, type AvisoDeMarcacao } from './marcacao-nao-aceita';

function combinarAvisosDaLinha(
  normais: AvisoDeMarcacao[],
  comHtml: AvisoDeMarcacao[],
): AvisoDeMarcacao[] {
  const html = comHtml.filter((aviso) => aviso.mensagem === 'HTML não é aceito.');
  const demais = comHtml.filter((aviso) => aviso.mensagem !== 'HTML não é aceito.');
  const mesmos = JSON.stringify(normais) === JSON.stringify(demais);
  return html.length && mesmos ? comHtml : [...html, ...normais];
}

function combinarAvisos(normais: AvisoDeMarcacao[], comHtml: AvisoDeMarcacao[]): AvisoDeMarcacao[] {
  const linhas = [...new Set([...normais, ...comHtml].map((aviso) => aviso.linha))].sort(
    (a, b) => a - b,
  );
  return linhas.flatMap((linha) =>
    combinarAvisosDaLinha(
      normais.filter((aviso) => aviso.linha === linha),
      comHtml.filter((aviso) => aviso.linha === linha),
    ),
  );
}

export function lerTexto(texto: string): { blocos: BlocoDoTexto[]; avisos: AvisoDeMarcacao[] } {
  const itens = criarLeitor().parse(texto, {});
  const itensComHtml = criarLeitor(true).parse(texto, {});
  return {
    blocos: montarBlocos(itens, 0, texto.split(/\r?\n/)),
    avisos: combinarAvisos(marcacaoNaoAceita(itens), marcacaoNaoAceita(itensComHtml)),
  };
}
