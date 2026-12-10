import { temFormatoDataHoraComFuso } from '@uniplus/shared-utils';
import * as fs from 'node:fs';
import type { EditalAlvo } from '../config/tipos';
import { ErroMensagemSegura } from '../relatorio/erro-mensagem-segura';
import type { ValorJson } from '@uniplus/shared-inscricao/formulario';

export function substituirCodigo(
  valor: string,
  substituicoes: Readonly<Record<string, string>>,
): string {
  return substituicoes[valor] ?? valor;
}

function transformarTexto(
  valor: string,
  deslocamento: number,
  substituicoes: Readonly<Record<string, string>>,
): string {
  const texto = substituirCodigo(valor, substituicoes);
  if (temFormatoDataHoraComFuso(texto)) {
    return new Date(Date.parse(texto) + deslocamento).toISOString();
  }
  return texto;
}

function transformarObjeto(
  valor: Readonly<Record<string, ValorJson>>,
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
    const objeto = valor as Readonly<Record<string, ValorJson>>;
    return transformarObjeto(objeto, deslocamento, substituicoes);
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

export function lerDocumento(edital: EditalAlvo): Parameters<typeof prepararDocumento>[0] {
  const variavel =
    edital === 'PSR_2027' ? 'REGRESSAO_DOCUMENTO_PSR' : 'REGRESSAO_DOCUMENTO_MEDICINA';
  const caminho = process.env[variavel]?.trim();
  if (!caminho) throw new ErroMensagemSegura(`Informe ${variavel}.`);
  return JSON.parse(fs.readFileSync(caminho, 'utf8')) as Parameters<typeof prepararDocumento>[0];
}

export function lerSubstituicoes(): Record<string, string> {
  const caminho = process.env['REGRESSAO_SUBSTITUICOES']?.trim();
  if (!caminho) return {};
  const dados = JSON.parse(fs.readFileSync(caminho, 'utf8')) as Record<string, unknown>;
  if (
    !dados ||
    Array.isArray(dados) ||
    typeof dados !== 'object' ||
    Object.values(dados).some((valor) => typeof valor !== 'string')
  )
    throw new ErroMensagemSegura('As substituições devem ser um objeto de textos.');
  return dados as Record<string, string>;
}
