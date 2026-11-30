import type { CampoApresentado } from './formulario-do-candidato.model';
import type { CampoAvaliado, ValorJson } from './interpretador/regras-do-formulario';
import { opcoesDoCampo, semValoresConhecidos } from './opcoes-do-campo';

export function problemasDasEscolhas(
  campo: CampoApresentado,
  avaliado: CampoAvaliado,
  resposta: ValorJson | undefined,
  exigirMinimo: boolean,
): string[] {
  if (campo.apresentacao.tipoDeCampo.codigo !== 'ESCOLHA_MULTIPLA') return [];
  if (resposta == null || (Array.isArray(resposta) && resposta.length === 0))
    return problemasDaQuantidade(campo, 0, exigirMinimo);
  if (!Array.isArray(resposta) || !resposta.every((valor) => typeof valor === 'string')) {
    return ['Escolha as opções oferecidas.'];
  }
  return conferirEscolhas(campo, avaliado, resposta, exigirMinimo);
}

function conferirEscolhas(
  campo: CampoApresentado,
  avaliado: CampoAvaliado,
  resposta: readonly string[],
  exigirMinimo: boolean,
): string[] {
  const permitidas = semValoresConhecidos(campo, avaliado) ? null : opcoesDoCampo(campo, avaliado);
  return [
    ...problemasDaQuantidade(campo, resposta.length, exigirMinimo),
    ...(new Set(resposta).size < resposta.length ? ['Não repita uma opção.'] : []),
    ...(permitidas && resposta.some((valor) => !permitidas.some((opcao) => opcao.codigo === valor))
      ? ['Escolha apenas as opções oferecidas.']
      : []),
  ];
}

function problemasDaQuantidade(
  campo: CampoApresentado,
  quantidade: number,
  exigirMinimo: boolean,
): string[] {
  const minimo = campo.quantidadeMinimaDeEscolhas;
  const maximo = campo.quantidadeMaximaDeEscolhas;
  return [
    ...(exigirMinimo && minimo != null && quantidade < minimo
      ? ['Escolha a quantidade mínima indicada.']
      : []),
    ...(maximo != null && quantidade > maximo ? ['Escolha no máximo a quantidade indicada.'] : []),
  ];
}
