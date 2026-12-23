import type { AvisoDeEdicao } from './tipos-das-edicoes-nao-salvas';
import type { FormularioCarregado } from './formularios-da-inscricao';

export function codigoDoCampoDoAviso(
  aviso: AvisoDeEdicao,
  formularios: readonly FormularioCarregado[],
): string {
  if (aviso.ocorrenciaId) {
    return [aviso.codigo, aviso.ocorrenciaId, aviso.campoDoGrupo].filter(Boolean).join('.');
  }
  if (aviso.tipo !== 'termo') return aviso.codigo;
  return (
    formularios
      .find((f) => f.formulario.codigo === aviso.formularioCodigo)
      ?.formulario.formulario.termos.find((termo) => termo.codigo === aviso.codigo)
      ?.codigoNasRegras ?? aviso.codigo
  );
}

export function orientacaoDoAviso(aviso: AvisoDeEdicao): string {
  const retirada = aviso.motivo === 'retirada';
  switch (aviso.tipo) {
    case 'curso':
      return orientacaoDoCurso(aviso);
    case 'termo':
      return retirada
        ? 'Este termo foi retirado.'
        : 'O termo mudou. Leia o novo texto e escolha se aceita.';
    case 'grupo':
      return retirada ? 'Este grupo foi retirado.' : 'O grupo mudou. Confira e preencha novamente.';
    default:
      return retirada ? 'Esta pergunta foi retirada.' : 'A pergunta mudou. Responda novamente.';
  }
}

function orientacaoDoCurso(aviso: AvisoDeEdicao): string {
  return aviso.motivo === 'segunda-opcao-indisponivel'
    ? 'Agora é possível escolher só um curso.'
    : 'Esta opção de curso não está mais disponível. Escolha outra opção disponível.';
}
