import { ErroMensagemSegura } from '../relatorio/erro-mensagem-segura';
type ValorJson = null | boolean | number | string | ValorJson[] | { [chave: string]: ValorJson };

function transformarTexto(
  valor: string,
  deslocamento: number,
  substituicoes: Readonly<Record<string, string>>,
): string {
  const texto = substituicoes[valor] ?? valor;
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(texto)) {
    return new Date(Date.parse(texto) + deslocamento).toISOString();
  }
  return texto;
}

function transformarObjeto(
  valor: Record<string, ValorJson>,
  deslocamento: number,
  substituicoes: Readonly<Record<string, string>>,
): ValorJson {
  return Object.fromEntries(
    Object.entries(valor).map(([chave, item]) => [
      chave,
      transformar(item, deslocamento, substituicoes),
    ]),
  );
}

function transformar(
  valor: ValorJson,
  deslocamento: number,
  substituicoes: Readonly<Record<string, string>>,
): ValorJson {
  if (typeof valor === 'string') return transformarTexto(valor, deslocamento, substituicoes);
  if (Array.isArray(valor))
    return valor.map((item) => transformar(item, deslocamento, substituicoes));
  if (valor && typeof valor === 'object') {
    return transformarObjeto(valor, deslocamento, substituicoes);
  }
  return valor;
}

function deslocamentoDoCronograma(documento: Record<string, ValorJson>, agora: Date): number {
  const cronograma = documento['cronograma'] as { fases: { inicio: string }[] };
  const inicio = Date.parse(cronograma?.fases?.[0]?.inicio);
  if (!Number.isFinite(inicio))
    throw new ErroMensagemSegura('A primeira fase do cronograma não tem início válido.');
  return agora.getTime() - 600000 - inicio;
}

export function prepararDocumento(
  documento: Record<string, ValorJson>,
  agora: Date,
  identificador: string,
  substituicoes: Readonly<Record<string, string>> = {},
): Record<string, ValorJson> {
  const deslocamento = deslocamentoDoCronograma(documento, agora);
  const copia = transformar(documento, deslocamento, substituicoes) as Record<string, ValorJson>;
  const identificacao = copia['identificacao'] as Record<string, ValorJson>;
  identificacao['nome'] = `${String(identificacao['nome'])} [regressão ${identificador}]`;
  identificacao['identificadorLegivel'] =
    `${String(identificacao['identificadorLegivel'])}-regressao-${identificador}`;
  return copia;
}
