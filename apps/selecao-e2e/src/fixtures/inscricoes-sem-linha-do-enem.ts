import type { Request } from '@playwright/test';
import { FERNANDA, HELENA } from './arquivo-do-inep-sintetico';
import {
  cpfMascarado,
  json,
  type Cenario,
  type Registro,
  type RespostaSimulada,
} from './notas-do-enem';

export function inscricoesSemLinha(comDadosPessoais = true): Record<string, unknown>[] {
  return [FERNANDA, HELENA].map((pessoa, indice) => ({
    id: `01960000-0000-7000-0000-00000000080${indice}`,
    numeroInscricao: `INS-000${indice + 1}`,
    ...(comDadosPessoais
      ? {
          nome: { valor: pessoa.nome },
          cpf: { valor: cpfMascarado(pessoa.cpf), podeRevelar: false },
        }
      : {}),
  }));
}

export function inscricoesSemLinhaComIdentificacaoVariada(): Record<string, unknown>[] {
  const [fernanda, helena] = inscricoesSemLinha();
  return [
    fernanda,
    { ...helena, nome: null },
    { ...helena, id: 'sem-identificacao', nome: null, cpf: null },
  ];
}

export function responderInscricoesSemLinha(
  requisicao: Request,
  cenario: Cenario,
  registro: Registro,
): RespostaSimulada {
  registro.listas.push(requisicao.url());
  if (cenario.paginarInscricoesSemLinha) return paginaDeInscricoes(requisicao);
  return cenario.inscricoesSemLinha ?? { ...json([]), headers: { 'X-Total-Count': '0' } };
}

function paginaDeInscricoes(requisicao: Request): RespostaSimulada {
  const url = new URL(requisicao.url());
  const segunda = url.searchParams.get('cursor') === 'segunda';
  const destino = segunda ? 'primeira' : 'segunda';
  const relacao = segunda ? 'prev' : 'next';
  const link = `<${url.origin}${url.pathname}?cursor=${destino}>; rel="${relacao}"`;
  return {
    ...json([inscricoesSemLinha()[segunda ? 1 : 0]]),
    headers: {
      Link: link,
      'X-Page-Size': '1',
      'X-Total-Count': '2',
    },
  };
}
