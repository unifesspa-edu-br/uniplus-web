import type { FormularioDaDevolucaoDto } from '@uniplus/shared-data/selecao';

import { momentoEmBelem } from '../cadastro/momento';
import { nomeDoFormulario, prazoDeEnvio } from './formularios-da-devolucao';

export interface AvisoDoNovoEnvio {
  readonly texto: string;
  /** Um por formulário, quando há mais de um. */
  readonly prazos: readonly string[];
}

interface FormularioBloqueado {
  readonly formulario: FormularioDaDevolucaoDto;
  readonly nome: string;
}

/** O que a pessoa candidata deixa de poder enviar com a devolução; nulo quando nada. */
export function avisoDoNovoEnvio(
  formularios: readonly FormularioDaDevolucaoDto[],
): AvisoDoNovoEnvio | null {
  const bloqueados = formularios
    .map((formulario, posicao) => ({ formulario, nome: nomeDoFormulario(formulario, posicao) }))
    .filter(({ formulario }) => formulario.novoEnvioBloqueadoSeDevolvida);
  if (bloqueados.length === 0) return null;
  return bloqueados.length === 1 ? doUnico(bloqueados[0]) : deVarios(bloqueados);
}

function doUnico({ formulario, nome }: FormularioBloqueado): AvisoDoNovoEnvio {
  const alvo = formulario.titulo ? `o formulário ${nome}` : `o ${nome}`;
  const prazo = formulario.fimDoPrazo
    ? `O prazo dela termina em ${momentoEmBelem(formulario.fimDoPrazo)}. Se a nova conclusão vier depois disso, ela não poderá mais enviar.`
    : 'Este formulário não tem data de fim.';
  return {
    texto: `A pessoa candidata não poderá enviar de novo ${alvo} até a pré-análise ser concluída outra vez. ${prazo}`,
    prazos: [],
  };
}

function deVarios(bloqueados: readonly FormularioBloqueado[]): AvisoDoNovoEnvio {
  return {
    texto:
      'A pessoa candidata não poderá enviar de novo estes formulários até a pré-análise ser concluída outra vez. Depois do fim de cada prazo, ela não poderá mais enviar:',
    prazos: bloqueados.map(({ formulario, nome }) => `${nome}: ${prazoDeEnvio(formulario)}`),
  };
}
