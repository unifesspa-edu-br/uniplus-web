import {
  ehDadoCalculado,
  ehDadoDeCampo,
} from '../../editor-de-condicoes/condicoes/citacao-de-dado-calculado';
import type { DadoDoFormulario } from './tipos';

export function dependenciasColetadas(
  dado: DadoDoFormulario,
  catalogo: ReadonlyMap<string, DadoDoFormulario>,
  campos: ReadonlySet<string>,
): boolean {
  return camposDeQueDepende(dado, catalogo)?.every((c) => campos.has(c)) ?? false;
}

export function camposExigidosPelaCitacao(
  codigo: string,
  catalogo: ReadonlyMap<string, DadoDoFormulario>,
): readonly string[] {
  const dado = catalogo.get(codigo);
  return (dado && camposDeQueDepende(dado, catalogo)) || [codigo];
}

export function camposDeQueDepende(
  dado: DadoDoFormulario,
  catalogo: ReadonlyMap<string, DadoDoFormulario>,
  caminho: ReadonlySet<string> = new Set(),
): readonly string[] | null {
  if (caminho.has(dado.codigo)) return null;
  if (ehDadoDeCampo(dado.binding)) return [dado.codigo];
  if (!ehDadoCalculado(dado.binding) || !dado.dependencias?.length) return null;
  return camposCalculados(dado.dependencias, catalogo, new Set([...caminho, dado.codigo]));
}

function camposCalculados(
  dependencias: readonly string[],
  catalogo: ReadonlyMap<string, DadoDoFormulario>,
  caminho: ReadonlySet<string>,
): readonly string[] | null {
  const campos: string[] = [];
  for (const codigo of dependencias) {
    const dependencia = catalogo.get(codigo);
    const encontrados = dependencia && camposDeQueDepende(dependencia, catalogo, caminho);
    if (!encontrados) return null;
    campos.push(...encontrados);
  }
  return campos;
}
