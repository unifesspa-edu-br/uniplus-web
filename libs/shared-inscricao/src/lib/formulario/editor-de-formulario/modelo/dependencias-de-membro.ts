import {
  ehDadoCalculado,
  ehDadoDeCampo,
} from '../../editor-de-condicoes/condicoes/citacao-de-dado-calculado';
import type { DadoDoFormulario } from './tipos';

export function dependenciasColetadas(
  dado: DadoDoFormulario,
  catalogo: ReadonlyMap<string, DadoDoFormulario>,
  campos: ReadonlySet<string>,
  semDependencias: ReadonlySet<string>,
): boolean {
  return camposDeQueDepende(dado, catalogo, semDependencias)?.every((c) => campos.has(c)) ?? false;
}

export function camposExigidosPelaCitacao(
  codigo: string,
  catalogo: ReadonlyMap<string, DadoDoFormulario>,
  semDependencias: ReadonlySet<string>,
): readonly string[] {
  const dado = catalogo.get(codigo);
  return (dado && camposDeQueDepende(dado, catalogo, semDependencias)) || [codigo];
}

export function camposDeQueDepende(
  dado: DadoDoFormulario,
  catalogo: ReadonlyMap<string, DadoDoFormulario>,
  semDependencias: ReadonlySet<string>,
  caminho: ReadonlySet<string> = new Set(),
): readonly string[] | null {
  if (caminho.has(dado.codigo)) return null;
  if (ehDadoDeCampo(dado.binding)) return [dado.codigo];
  if (!ehDadoCalculado(dado.binding) || !dado.dependencias?.length) return null;
  const novoCaminho = new Set([...caminho, dado.codigo]);
  return camposCalculados(dado.dependencias, catalogo, semDependencias, novoCaminho);
}

function camposCalculados(
  dependencias: readonly string[],
  catalogo: ReadonlyMap<string, DadoDoFormulario>,
  semDependencias: ReadonlySet<string>,
  caminho: ReadonlySet<string>,
): readonly string[] | null {
  const campos: string[] = [];
  for (const codigo of dependencias.filter((codigo) => !semDependencias.has(codigo))) {
    const dado = catalogo.get(codigo);
    const encontrados = dado && camposDeQueDepende(dado, catalogo, semDependencias, caminho);
    if (!encontrados) return null;
    campos.push(...encontrados);
  }
  return campos;
}
