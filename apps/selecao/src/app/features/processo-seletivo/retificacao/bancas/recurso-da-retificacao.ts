import { numeroDoPrazo } from '../../wizard/shared/configuracao-do-recurso/numero-do-prazo';
import type { DocumentoDaConfiguracaoPropriedadesDoRecurso } from '@uniplus/shared-data/selecao';
import type {
  LeituraDoRecurso,
  ParametrosDoRecurso,
  AlteracaoDosParametros,
} from '../../wizard/shared/configuracao-do-recurso/parametros-do-recurso';
import {
  parametrosAlterados,
  prazoDaSegundaInstanciaRetirado,
} from '../../wizard/shared/configuracao-do-recurso/parametros-do-recurso';
import { comCampo } from '../../wizard/documento/edicoes/secao-do-documento';

type Recurso = DocumentoDaConfiguracaoPropriedadesDoRecurso;

export function parametros(recurso: Recurso): ParametrosDoRecurso {
  return {
    prazoValor: String(recurso.prazoValor ?? ''),
    prazoUnidade: (recurso.prazoUnidade ?? '') as ParametrosDoRecurso['prazoUnidade'],
    admiteInstanciaSuperior: recurso.admiteInstanciaSuperior ?? null,
    efeitoSuspensivo: (recurso.efeitoSuspensivo ?? '') as ParametrosDoRecurso['efeitoSuspensivo'],
    quemPodeRecorrer: (recurso.quemPodeRecorrer ?? '') as ParametrosDoRecurso['quemPodeRecorrer'],
    formularioCodigo: recurso.formularioCodigo ?? '',
    guardaDaVaga: (recurso.guardaDaVaga ?? '') as ParametrosDoRecurso['guardaDaVaga'],
    prazoSegundaInstanciaValor: String(recurso.prazoSegundaInstanciaValor ?? ''),
    prazoSegundaInstanciaUnidade: (recurso.prazoSegundaInstanciaUnidade ??
      '') as ParametrosDoRecurso['prazoSegundaInstanciaUnidade'],
  };
}

export function leitura(recurso: Recurso): LeituraDoRecurso {
  return {
    rotulos: {
      prazoUnidade: recurso.prazoUnidadeRotulo,
      prazoSegundaInstanciaUnidade: recurso.prazoSegundaInstanciaUnidadeRotulo,
      efeitoSuspensivo: recurso.efeitoSuspensivoRotulo,
      quemPodeRecorrer: recurso.quemPodeRecorrerRotulo,
      guardaDaVaga: recurso.guardaDaVagaRotulo,
    },
    prazoDaSegundaInstanciaSemInstanciaSuperior:
      recurso.admiteInstanciaSuperior !== true &&
      (recurso.prazoSegundaInstanciaValor !== undefined ||
        recurso.prazoSegundaInstanciaUnidade !== undefined),
  };
}

export function alterarRecurso(recurso: Recurso, alteracao: AlteracaoDosParametros): Recurso {
  if (entradaNumericaInvalida(alteracao)) return recurso;
  const antes = parametros(recurso);
  const depois = parametrosAlterados(antes, leitura(recurso), alteracao).parametros;
  return aplicarDiferencas(recurso, antes, depois);
}

export function entradaNumericaInvalida(alteracao: AlteracaoDosParametros): boolean {
  return (
    (alteracao.campo === 'prazoValor' || alteracao.campo === 'prazoSegundaInstanciaValor') &&
    numeroDoPrazo(alteracao.valor) === undefined
  );
}

export function retirarPrazo(recurso: Recurso): Recurso {
  const antes = parametros(recurso);
  return aplicarDiferencas(
    recurso,
    antes,
    prazoDaSegundaInstanciaRetirado(antes, leitura(recurso)).parametros,
  );
}

function aplicarDiferencas(
  recurso: Recurso,
  antes: ParametrosDoRecurso,
  depois: ParametrosDoRecurso,
): Recurso {
  let resultado = recurso;
  for (const campo of Object.keys(antes) as (keyof ParametrosDoRecurso)[]) {
    if (antes[campo] === depois[campo]) continue;
    resultado = comCampo(resultado, campo, valorDoCampo(campo, depois[campo]) as never);
    resultado = retirarRotuloAnterior(resultado, campo);
  }
  return resultado;
}

function retirarRotuloAnterior(recurso: Recurso, campo: keyof ParametrosDoRecurso): Recurso {
  const campos = [
    'prazoUnidade',
    'prazoSegundaInstanciaUnidade',
    'efeitoSuspensivo',
    'quemPodeRecorrer',
    'guardaDaVaga',
  ] as const;
  const encontrado = campos.find((item) => item === campo);
  return encontrado ? comCampo(recurso, `${encontrado}Rotulo`, undefined) : recurso;
}

function valorDoCampo(campo: keyof ParametrosDoRecurso, valor: string | boolean | null) {
  const numero = campo === 'prazoValor' || campo === 'prazoSegundaInstanciaValor';
  if (numero && typeof valor === 'string') return numeroDoPrazo(valor);
  return valor === '' || valor === null ? undefined : valor;
}
