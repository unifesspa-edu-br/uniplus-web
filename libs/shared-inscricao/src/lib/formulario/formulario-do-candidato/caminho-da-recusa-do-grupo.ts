import type { SimulacaoDoFormulario } from './interpretador/regras-do-formulario';
import type { DestinoDaRecusa } from './formulario-do-candidato.model';

type Formulario = {
  readonly codigo: string;
  readonly formulario: {
    readonly coleta: {
      readonly grupos: readonly {
        readonly codigo: string;
        readonly rotulo: string;
        readonly subitens: readonly {
          readonly dadoCodigo: string;
          readonly ordem: number;
          readonly apresentacao: { readonly rotulo: string };
        }[];
      }[];
    };
  };
};
type Grupo = Formulario['formulario']['coleta']['grupos'][number];

type CaminhoDaRecusaDoGrupo =
  | { grupo: string; posicao: number; dado: null }
  | { grupo: string; identificador: string; dado: string; indice?: string; parte?: string };

function interpretarCaminho(caminho: string): CaminhoDaRecusaDoGrupo | null {
  const porPosicao = /^([^.[\]]+)\[(0|[1-9]\d*)\](?:\.id)?$/.exec(caminho);
  if (porPosicao) return { grupo: porPosicao[1], posicao: Number(porPosicao[2]), dado: null };
  const porIdentificador =
    /^([^.[\]]+)\.([^.[\]]+)\.([^.[\]]+)(\[(?:0|[1-9]\d*)\])?(?:\.(bairro|logradouro))?$/.exec(
      caminho,
    );
  return porIdentificador ? caminhoPorIdentificador(porIdentificador) : null;
}

function caminhoPorIdentificador(partes: RegExpExecArray): CaminhoDaRecusaDoGrupo {
  return {
    grupo: partes[1],
    identificador: partes[2],
    dado: partes[3],
    indice: partes[4],
    parte: partes[5],
  };
}

export interface RecusaDaOcorrenciaLocalizada {
  readonly campo: string;
  readonly formularioCodigo: string;
  readonly rotulo: string;
  readonly destino: DestinoDaRecusa;
}

function localizarNoGrupo(
  caminho: CaminhoDaRecusaDoGrupo,
  grupo: Grupo,
  formulario: Formulario,
  contexto: ContextoDaRecusa,
): RecusaDaOcorrenciaLocalizada | null {
  const ocorrencias = contexto.simulacao.grupos?.[grupo.codigo] ?? [];
  const posicao = posicaoDaOcorrencia(caminho, ocorrencias);
  if (!ocorrencias[posicao]) return null;
  const dado = caminho.dado === null ? undefined : dadoDaRecusa(grupo, caminho.dado);
  if (!dado && caminho.dado !== null) return null;
  const detalhes = { dado, posicao, id: ocorrencias[posicao].id };
  return montarLocalizacao(caminho, grupo, formulario, detalhes);
}

function montarLocalizacao(
  caminho: CaminhoDaRecusaDoGrupo,
  grupo: Grupo,
  formulario: Formulario,
  detalhes: { dado: ReturnType<typeof dadoDaRecusa>; posicao: number; id: string },
): RecusaDaOcorrenciaLocalizada {
  const { dado, posicao, id } = detalhes;
  const indice = 'indice' in caminho ? (caminho.indice ?? '') : '';
  const parte = 'parte' in caminho && caminho.parte ? `.${caminho.parte}` : '';
  const campo = `${grupo.codigo}.${id}${dado ? `.${dado.dadoCodigo}${indice}${parte}` : ''}`;
  const nome = caminho.dado === null ? grupo.rotulo : dado?.apresentacao.rotulo;
  const rotulo = `${nome}, ${posicao + 1}ª ocorrência`;
  const destino = destinoDaOcorrencia(caminho, grupo.codigo, id);
  return { campo, formularioCodigo: formulario.codigo, rotulo, destino };
}

function destinoDaOcorrencia(
  caminho: CaminhoDaRecusaDoGrupo,
  grupo: string,
  identificador: string,
): DestinoDaRecusa {
  return caminho.dado === null
    ? { tipo: 'ocorrencia', grupo, identificador }
    : { tipo: 'campo-da-ocorrencia', grupo, identificador, dado: caminho.dado };
}

function posicaoDaOcorrencia(
  caminho: CaminhoDaRecusaDoGrupo,
  ocorrencias: readonly { id: string }[],
) {
  return 'posicao' in caminho
    ? caminho.posicao
    : ocorrencias.findIndex((ocorrencia) => ocorrencia.id === caminho.identificador);
}

function dadoDaRecusa(grupo: Grupo, codigo: string | null) {
  return grupo.subitens.find((item) => item.dadoCodigo === codigo);
}

interface ContextoDaRecusa {
  readonly simulacao: SimulacaoDoFormulario;
}

/** Retorna undefined quando o caminho não aponta uma ocorrência, e null quando ela não existe. */
export function localizarRecusaDaOcorrencia(
  campo: string,
  formularios: readonly Formulario[],
  contexto: { readonly simulacao?: SimulacaoDoFormulario },
): RecusaDaOcorrenciaLocalizada | null | undefined {
  campo = campo.startsWith('grupos.') ? campo.slice('grupos.'.length) : campo;
  if (temSegmentoVazio(campo)) return null;
  const caminho = interpretarCaminho(campo);
  if (!caminho) return /[[\]]/.test(campo) ? null : undefined;
  if (!contexto.simulacao) return undefined;
  return localizarEntreFormularios(caminho, formularios, { simulacao: contexto.simulacao });
}

function localizarEntreFormularios(
  caminho: CaminhoDaRecusaDoGrupo,
  formularios: readonly Formulario[],
  contexto: ContextoDaRecusa,
): RecusaDaOcorrenciaLocalizada | null | undefined {
  for (const formulario of formularios) {
    const grupo = formulario.formulario.coleta.grupos.find((item) => item.codigo === caminho.grupo);
    if (grupo) return localizarNoGrupo(caminho, grupo, formulario, contexto);
  }
  return undefined;
}

function temSegmentoVazio(campo: string): boolean {
  return !campo || campo.startsWith('.') || campo.endsWith('.') || campo.includes('..');
}

export function atualizarRecusaDaOcorrencia(
  ocorrencia: RecusaDaOcorrenciaLocalizada,
  simulacao: SimulacaoDoFormulario,
): RecusaDaOcorrenciaLocalizada | null {
  const destino = ocorrencia.destino;
  if (destino.tipo !== 'ocorrencia' && destino.tipo !== 'campo-da-ocorrencia') return null;
  const posicao = (simulacao.grupos?.[destino.grupo] ?? []).findIndex(
    (item) => item.id === destino.identificador,
  );
  if (posicao < 0) return null;
  const rotulo = ocorrencia.rotulo.replace(/, \d+ª ocorrência$/, `, ${posicao + 1}ª ocorrência`);
  return { ...ocorrencia, rotulo };
}

export function classificarRecusaDoGrupo(
  campo: string,
  formularios: readonly Formulario[],
): DestinoDaRecusa | undefined {
  const caminho = /^(?:grupos\.)?([^.[\]]+)(?:\.[^.[\]]+)?$/.exec(campo);
  if (!caminho) return undefined;
  const grupo = formularios
    .flatMap((item) => item.formulario.coleta.grupos)
    .find((item) => item.codigo === caminho[1]);
  return grupo ? { tipo: 'grupo', grupo: grupo.codigo } : undefined;
}

export function codigoPrincipalDoCaminho(caminho: string): string {
  return caminho.split('.')[0];
}
