import type { ProblemDetails } from '@uniplus/shared-core/http';
import { destinoDaRecusa, type ConteudoDoFormulario } from '@uniplus/shared-inscricao/formulario';
import { resumoDasCausas } from '../../../shared/recusas/texto-da-recusa-no-resumo';
import type { FormularioParaEnviar } from './gravacao-dos-formularios.service';

const ROTULOS_DO_CABECALHO: Readonly<Record<string, string>> = {
  faseId: 'Fase em que o candidato responde',
  formularioCodigo: 'Código do formulário',
  consequenciaDaFaltaDeEnvio: 'Se o candidato não enviar',
};

export function resumoDoFormularioRecusado(
  formulario: FormularioParaEnviar,
  problema: ProblemDetails,
  resolver: (campo: string) => ReturnType<typeof destinoDaRecusa>,
): string[] {
  return resumoDasCausas(
    problema,
    (campo) => lugarDoFormulario(formulario, campo, resolver(campo)),
    'causas recebidas',
  );
}

function lugarDoFormulario(
  formulario: FormularioParaEnviar,
  campo: string,
  destino: ReturnType<typeof destinoDaRecusa>,
): string {
  const rotulo = ROTULOS_DO_CABECALHO[campo];
  const lugar = rotulo ? [rotulo] : nomeDoDestino(formulario.conteudo, destino);
  return [`Formulário ${formulario.nome}`, ...lugar].join(' — ');
}

function nomeDoDestino(
  conteudo: ConteudoDoFormulario,
  destino: ReturnType<typeof destinoDaRecusa>,
): string[] {
  if (destino.tipo === 'termo')
    return destino.titulo ? [`Termo de aceite «${destino.titulo}»`] : [];
  if (destino.tipo === 'campo') return nomeDoCampo(conteudo, destino.campo.dadoCodigo);
  if (destino.tipo === 'pagina') return nomeDaPagina(conteudo, destino.codigo);
  if (destino.tipo === 'grupo') return nomeDoGrupo(conteudo, destino.codigo);
  return [];
}

function nomeDoGrupo(conteudo: ConteudoDoFormulario, codigo: string): string[] {
  const grupo = (conteudo.grupos ?? []).find((g) => g.codigo === codigo);
  return [...nomeDaPagina(conteudo, grupo?.paginaCodigo), ...(grupo?.rotulo ? [grupo.rotulo] : [])];
}

function nomeDoCampo(conteudo: ConteudoDoFormulario, codigo: string): string[] {
  const grupo = (conteudo.grupos ?? []).find((g) =>
    g.subitens.some((i) => i.dadoCodigo === codigo),
  );
  const item = grupo
    ? grupo.subitens.find((i) => i.dadoCodigo === codigo)
    : conteudo.itens?.find((i) => i.dadoCodigo === codigo);
  return [
    ...nomeDaPagina(conteudo, grupo?.paginaCodigo ?? item?.paginaCodigo),
    ...[grupo?.rotulo, item?.apresentacao.rotulo].filter((nome): nome is string => Boolean(nome)),
  ];
}

function nomeDaPagina(conteudo: ConteudoDoFormulario, codigo: string | null | undefined): string[] {
  const titulo = (conteudo.paginas ?? []).find((pagina) => pagina.codigo === codigo)?.apresentacao
    .titulo;
  return titulo ? [titulo] : [];
}
