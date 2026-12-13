import type { RecusaDoProblema } from '@uniplus/shared-core/http';
import type {
  DocumentoDaConfiguracao,
  DocumentoDaConfiguracaoFormulario,
} from '@uniplus/shared-data/selecao';

type Formulario = DocumentoDaConfiguracaoFormulario;
type Pergunta = NonNullable<Formulario['itens']>[number];

function nomeDaPergunta(item: Pergunta): string {
  return item.rotulo?.trim() || 'Pergunta sem título';
}

export function perguntasDoFormulario(formulario: Formulario) {
  return [
    ...(formulario.itens ?? []).map((item, indice) => ({
      nome: nomeDaPergunta(item),
      caminho: `itens/${indice}`,
    })),
    ...(formulario.grupos ?? []).flatMap((grupo, indice) =>
      grupo.subitens.map((item, posicao) => ({
        nome: nomeDaPergunta(item),
        caminho: `grupos/${indice}/subitens/${posicao}`,
      })),
    ),
  ];
}

export function retirarPergunta(formulario: Formulario, caminho: string): Formulario {
  const partes = caminho.split('/');
  if (partes[0] === 'itens')
    return {
      ...formulario,
      itens: formulario.itens?.filter((_, indice) => indice !== Number(partes[1])),
    };
  return retirarDoGrupo(formulario, partes);
}

function retirarDoGrupo(formulario: Formulario, partes: string[]): Formulario {
  return {
    ...formulario,
    grupos: formulario.grupos?.map((grupo, indice) =>
      indice === Number(partes[1])
        ? {
            ...grupo,
            subitens: grupo.subitens.filter((_, posicao) => posicao !== Number(partes[3])),
          }
        : grupo,
    ),
  };
}

function perguntaEm(formulario: Formulario, caminho: string): Pergunta | undefined {
  const partes = caminho.split('/');
  return partes[0] === 'itens'
    ? formulario.itens?.[Number(partes[1])]
    : formulario.grupos?.[Number(partes[1])]?.subitens[Number(partes[3])];
}

export function recusasDaPergunta(
  formulario: Formulario,
  caminho: string,
  enviado: DocumentoDaConfiguracao | null,
  recusas: readonly RecusaDoProblema[],
): readonly RecusaDoProblema[] {
  const formularios = enviado?.formularios ?? [formulario];
  const indice = formularios.findIndex((item) => item.codigo === formulario.codigo);
  if (!formularios[indice]) return [];
  const prefixo = caminhoEnviado(formulario, caminho, formularios[indice], indice);
  if (!prefixo) return [];
  return recusas.filter(
    (recusa) => recusa.campo === prefixo || recusa.campo.startsWith(prefixo + '/'),
  );
}

function caminhoEnviado(
  formulario: Formulario,
  caminho: string,
  original: Formulario,
  indice: number,
) {
  const atual = perguntaEm(formulario, caminho);
  if (!atual) return null;
  const pergunta = perguntasDoFormulario(original).find((item) =>
    mesmaPergunta(atual, perguntaEm(original, item.caminho), item.caminho === caminho),
  );
  return pergunta ? `/formularios/${indice}/${pergunta.caminho}` : null;
}

function mesmaPergunta(atual: Pergunta, enviada: Pergunta | undefined, mesmoCaminho: boolean) {
  if (atual.codigoDoDado) return atual.codigoDoDado === enviada?.codigoDoDado;
  return mesmoCaminho && JSON.stringify(atual) === JSON.stringify(enviada);
}
