import { titulosDasOcorrencias } from './interpretador/ocorrencia-do-candidato';
import type {
  OcorrenciaSimulada,
  SimulacaoDoFormulario,
} from './interpretador/regras-do-formulario';
import type { DestinoDaRecusa } from './formulario-do-candidato.model';

type Formulario = {
  readonly codigo: string;
  readonly formulario: {
    readonly coleta: {
      readonly grupos: readonly {
        readonly codigo: string;
        readonly rotulo: string;
        readonly ocorrencias: { readonly incluiCandidato: boolean };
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
  const deAgora = ocorrenciaDeAgora(caminho, grupo.codigo, contexto);
  const dado = caminho.dado === null ? undefined : dadoDaRecusa(grupo, caminho.dado);
  if (!deAgora || (!dado && caminho.dado !== null)) return null;
  return montarLocalizacao(caminho, grupo, formulario, { dado, ...deAgora });
}

interface OcorrenciaDeAgora {
  readonly ocorrencias: readonly OcorrenciaSimulada[];
  readonly posicao: number;
}

/** A ocorrência que o caminho enviado apontava, onde ela está agora; nula quando já não está. */
function ocorrenciaDeAgora(
  caminho: CaminhoDaRecusaDoGrupo,
  grupo: string,
  { simulacao, simulacaoAtual = simulacao }: ContextoDaRecusa,
): OcorrenciaDeAgora | null {
  const enviadas = simulacao.grupos?.[grupo] ?? [];
  const id = enviadas[posicaoDaOcorrencia(caminho, enviadas)]?.id;
  const ocorrencias = simulacaoAtual.grupos?.[grupo] ?? [];
  const posicao = ocorrencias.findIndex((ocorrencia) => ocorrencia.id === id);
  return posicao < 0 ? null : { ocorrencias, posicao };
}

function montarLocalizacao(
  caminho: CaminhoDaRecusaDoGrupo,
  grupo: Grupo,
  formulario: Formulario,
  detalhes: OcorrenciaDeAgora & { dado: ReturnType<typeof dadoDaRecusa> },
): RecusaDaOcorrenciaLocalizada {
  const { dado, posicao, ocorrencias } = detalhes;
  const { id } = ocorrencias[posicao];
  const campo = campoDaRecusa(caminho, `${grupo.codigo}.${id}`, dado?.dadoCodigo);
  const nome = dado?.apresentacao.rotulo ?? grupo.rotulo;
  const rotulo = `${nome} (${tituloDaOcorrencia(grupo, detalhes)})`;
  const destino = destinoDaOcorrencia(caminho, grupo.codigo, id);
  return { campo, formularioCodigo: formulario.codigo, rotulo, destino };
}

/** O campo pelo identificador da ocorrência, com o índice e a parte que o caminho enviado trazia. */
function campoDaRecusa(
  caminho: CaminhoDaRecusaDoGrupo,
  ocorrencia: string,
  dado: string | undefined,
): string {
  if (!dado) return ocorrencia;
  const indice = 'indice' in caminho ? (caminho.indice ?? '') : '';
  const parte = 'parte' in caminho && caminho.parte ? `.${caminho.parte}` : '';
  return `${ocorrencia}.${dado}${indice}${parte}`;
}

function tituloDaOcorrencia(grupo: Grupo, { ocorrencias, posicao }: OcorrenciaDeAgora): string {
  const respostas = ocorrencias.map((ocorrencia) => ocorrencia.respostas);
  return titulosDasOcorrencias(grupo, respostas)[posicao];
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
  /** As respostas como foram enviadas: é nelas que a posição do caminho aponta a ocorrência. */
  readonly simulacao: SimulacaoDoFormulario;
  /** As respostas de agora, que dão o título da ocorrência; sem elas, valem as enviadas. */
  readonly simulacaoAtual?: SimulacaoDoFormulario;
}

/** Retorna undefined quando o caminho não aponta uma ocorrência, e null quando ela não existe. */
export function localizarRecusaDaOcorrencia(
  campo: string,
  formularios: readonly Formulario[],
  contexto: Partial<ContextoDaRecusa>,
): RecusaDaOcorrenciaLocalizada | null | undefined {
  campo = campo.startsWith('grupos.') ? campo.slice('grupos.'.length) : campo;
  if (temSegmentoVazio(campo)) return null;
  const caminho = interpretarCaminho(campo);
  if (!caminho) return /[[\]]/.test(campo) ? null : undefined;
  if (!contexto.simulacao) return undefined;
  const { simulacao, simulacaoAtual } = contexto;
  return localizarEntreFormularios(caminho, formularios, { simulacao, simulacaoAtual });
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
