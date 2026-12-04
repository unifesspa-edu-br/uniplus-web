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

function temMaisDeVinteMarcadoresSeguidos(texto: string): boolean {
  let anterior = '';
  let quantidade = 0;
  for (const caractere of texto) {
    quantidade = (caractere === '>' || caractere === '[') && caractere === anterior
      ? quantidade + 1 : 1;
    if ((caractere === '>' || caractere === '[') && quantidade > 20) return true;
    anterior = caractere;
  }
  return false;
}

export function lerTexto(texto: string): { blocos: BlocoDoTexto[]; avisos: AvisoDeMarcacao[] } {
  if (temMaisDeVinteMarcadoresSeguidos(texto)) {
    return {
      blocos: [{ tipo: 'paragrafo', trechos: [{ tipo: 'texto', texto }] }],
      avisos: [{ linha: 1, mensagem: 'Marcações aninhadas demais; simplifique o texto.' }],
    };
  }
  const itens = criarLeitor().parse(texto, {});
  const itensComHtml = criarLeitor(true).parse(texto, {});
  return {
    blocos: montarBlocos(itens, 0, texto.split(/\r?\n/)),
    avisos: combinarAvisos(marcacaoNaoAceita(itens), marcacaoNaoAceita(itensComHtml)),
  };
}
