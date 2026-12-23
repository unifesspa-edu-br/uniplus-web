import { expect, type Locator, type Page } from '@playwright/test';
import type { Configuracao } from '../fixtures/retificacao-da-api';

export interface ExigenciaDoArquivo {
  readonly chave: string;
  readonly tipoDocumentoCodigo: string;
  readonly faseChave: string;
  readonly [campo: string]: unknown;
}

const SO_DA_VERSAO = ['versao', 'publicadoEm', 'tiposDeAto'];
const COPIADOS_DO_TIPO = [
  'tipoDocumentoCategoria',
  'classificacaoProtecao',
  'finalidadeTratamento',
  'hipoteseLegal',
];
/** O rótulo do grupo de áreas é o único que a configuração recebe; os outros a API só devolve. */
const ROTULO_EDITAVEL = 'grupoAreaEnemRotulo';

/** O arquivo como a pessoa o prepara: a versão lida, sem o que a API só devolve. */
export function arquivoDaVersao(versao: Configuracao): Configuracao {
  const arquivo = semRotulos(versao);
  for (const campo of SO_DA_VERSAO) delete arquivo[campo];
  return arquivo as Configuracao;
}

function semRotulos(valor: object): Record<string, unknown> {
  const texto = JSON.stringify(valor, (campo, conteudo: unknown) =>
    soDeLeitura(campo) ? undefined : conteudo,
  );
  return JSON.parse(texto) as Record<string, unknown>;
}

/** Tudo o que se declara no documento exigido, sem o que a API copia do tipo de documento. */
export function conteudoDaExigencia(exigencia: ExigenciaDoArquivo): Record<string, unknown> {
  const conteudo = semRotulos(exigencia);
  for (const campo of COPIADOS_DO_TIPO) delete conteudo[campo];
  if (exigencia['formatosHerdados'] === true) delete conteudo['formatosPermitidos'];
  if (exigencia['tamanhoHerdado'] === true) delete conteudo['tamanhoMaximoBytes'];
  return conteudo;
}

function soDeLeitura(campo: string): boolean {
  return campo === 'id' || (campo !== ROTULO_EDITAVEL && /(Rotulos?|Nomes?)$/u.test(campo));
}

export function exigenciasDe(documento: Configuracao): ExigenciaDoArquivo[] {
  const { exigencias } = documento['documentosExigidos'] as { exigencias: ExigenciaDoArquivo[] };
  return exigencias;
}

export function comExigencias(
  documento: Configuracao,
  exigencias: readonly ExigenciaDoArquivo[],
): Configuracao {
  const atuais = documento['documentosExigidos'] as object;
  return { ...documento, documentosExigidos: { ...atuais, exigencias } };
}

interface RegraDoArquivo {
  readonly exigenciaChave?: string;
  readonly itens?: readonly RegraDoArquivo[];
}

/** As regras de comprovação citam o documento exigido pela chave: trocar um pede trocar a citação. */
export function comRegrasSobre(
  documento: Configuracao,
  chaveAtual: string,
  chaveNova: string,
): Configuracao {
  const atuais = documento['documentosExigidos'] as { regrasDeComprovacao: RegraDoArquivo[] };
  const regrasDeComprovacao = atuais.regrasDeComprovacao.map((regra) =>
    comCitacaoTrocada(regra, chaveAtual, chaveNova),
  );
  return { ...documento, documentosExigidos: { ...atuais, regrasDeComprovacao } };
}

function comCitacaoTrocada(regra: RegraDoArquivo, atual: string, nova: string): RegraDoArquivo {
  const { exigenciaChave, itens } = regra;
  return {
    ...regra,
    ...(exigenciaChave === atual && { exigenciaChave: nova }),
    ...(itens && { itens: itens.map((item) => comCitacaoTrocada(item, atual, nova)) }),
  };
}

export function areaDoArquivo(pagina: Page): Locator {
  return pagina.locator('sel-carregar-configuracao-preparada');
}

/** Escolhe o arquivo que toma o lugar de toda a configuração desta tela. */
export async function escolherArquivo(pagina: Page, arquivo: Configuracao): Promise<void> {
  const botao = pagina.getByRole('button', { name: 'Escolher arquivo que substitui tudo' });
  await expect(botao).toBeEnabled();
  await pagina
    .locator('sel-escolha-de-documento')
    .filter({ has: botao })
    .locator('input[type="file"]')
    .setInputFiles({
      name: 'configuracao-ficticia.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(arquivo)),
    });
}

export async function conferirArquivoEmUso(pagina: Page): Promise<void> {
  await expect(
    pagina.getByRole('heading', { name: 'A configuração do arquivo está em uso' }),
  ).toBeFocused();
}

/** O resultado da conferência que começa sozinha depois que o arquivo é carregado. */
export async function esperarConferencia(pagina: Page, resultado: string | RegExp): Promise<void> {
  const conferencia = pagina.locator('sel-conferencia-do-arquivo');
  // A área inteira, para que a falha mostre também o texto das recusas.
  await expect(conferencia).toContainText(resultado, { timeout: 60_000 });
  await expect(conferencia.getByRole('status')).toContainText(resultado);
}

/** As mudanças de um grupo do resumo, como «Documentos exigidos». */
export function grupoDoResumo(resumo: Locator, nome: string): Locator {
  return resumo.locator(`p:has(> strong:text-is("${nome}")) ~ sel-situacoes-do-arquivo`).first();
}

/** Abre os grupos fechados do resumo, para conferir também o que está dentro deles. */
export async function abrirGruposDoResumo(resumo: Locator): Promise<void> {
  const fechados = resumo.locator('details:not([open]) > summary');
  while ((await fechados.count()) > 0) await fechados.first().click();
}
