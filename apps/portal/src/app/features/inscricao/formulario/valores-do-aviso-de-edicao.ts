import { valorExibido } from '@uniplus/shared-inscricao/resposta-da-inscricao';
import type { OfertaDaInscricao } from '../oferta-da-inscricao';
import type { FormularioCarregado } from './formularios-da-inscricao';
import type { AvisoDeEdicao, Item as ItemDoAviso } from './tipos-das-edicoes-nao-salvas';

export function exibirValorDoAviso(item: ItemDoAviso | undefined, valor: unknown) {
  const rotulo = (codigo: unknown) =>
    item?.valoresSelecionaveis?.find((v) => v.codigo === codigo)?.descricao ?? codigo;
  const exibicao = Array.isArray(valor) ? valor.map((v) => ({ rotulo: rotulo(v) })) : rotulo(valor);
  const tipo = Array.isArray(valor) ? 'OPCOES' : (item?.apresentacao.tipoDeCampo.codigo ?? '');
  return valorExibido(tipo, exibicao);
}

export function exibirCamposDoGrupo(
  itens: readonly ItemDoAviso[],
  respostas: Record<string, unknown>,
) {
  return itens.map((item) => ({
    rotulo: item.apresentacao.rotulo,
    exibido: exibirValorDoAviso(item, respostas[item.dadoCodigo]),
  }));
}

export function formularioDoAviso(
  aviso: AvisoDeEdicao,
  formularios: readonly FormularioCarregado[],
) {
  return formularios.find((f) => f.formulario.codigo === aviso.formularioCodigo);
}

export function valoresDoGrupoDoAviso(
  aviso: AvisoDeEdicao,
  formularios: readonly FormularioCarregado[],
) {
  const grupo = formularioDoAviso(aviso, formularios)?.formulario.formulario.coleta.grupos.find(
    (g) => g.codigo === aviso.codigo,
  );
  const ocorrencia = aviso.valorGravado as
    | { respostas?: Record<string, unknown> }
    | null
    | undefined;
  if (!grupo || !ocorrencia?.respostas) return [];
  return exibirCamposDoGrupo(grupo.subitens, ocorrencia.respostas);
}

export function valorGravadoDoAviso(
  aviso: AvisoDeEdicao,
  formularios: readonly FormularioCarregado[],
  ofertas: readonly OfertaDaInscricao[],
) {
  const item = formularioDoAviso(aviso, formularios)?.formulario.formulario.coleta.itens.find(
    (i) => i.dadoCodigo === aviso.codigo,
  );
  const valor =
    aviso.formularioCodigo === null
      ? (ofertas.find((oferta) => oferta.id === aviso.valorGravado)?.nome ?? aviso.valorGravado)
      : aviso.valorGravado;
  return exibirValorDoAviso(campoDoGrupoDoAviso(aviso, formularios) ?? item, valor);
}

function campoDoGrupoDoAviso(aviso: AvisoDeEdicao, formularios: readonly FormularioCarregado[]) {
  return formularioDoAviso(aviso, formularios)
    ?.formulario.formulario.coleta.grupos.find((g) => g.codigo === aviso.codigo)
    ?.subitens.find((item) => item.dadoCodigo === aviso.campoDoGrupo);
}
