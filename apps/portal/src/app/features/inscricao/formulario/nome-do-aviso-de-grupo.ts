import type { AvisoDeEdicao, Grupo, Ocorrencia } from './tipos-das-edicoes-nao-salvas';

export function nomearAvisoDaOcorrencia(
  aviso: AvisoDeEdicao,
  grupo: Grupo | undefined,
  posicoes: { resultado: readonly Ocorrencia[]; anteriores: readonly Ocorrencia[] },
): AvisoDeEdicao {
  const lista = aviso.ocorrenciaRemovida ? posicoes.anteriores : posicoes.resultado;
  const indice = lista.findIndex((ocorrencia) => ocorrencia.id === aviso.ocorrenciaId);
  const campo = grupo?.subitens.find((item) => item.dadoCodigo === aviso.campoDoGrupo);
  const rotulo = [aviso.rotulo, `${indice + 1}º registro`, campo?.apresentacao.rotulo]
    .filter(Boolean)
    .join(' — ');
  return { ...aviso, rotulo };
}
