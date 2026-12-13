import type {
  DocumentoDaConfiguracao,
  DocumentoDaConfiguracaoMotivo,
} from '@uniplus/shared-data/selecao';
import { ehOMesmoMotivo } from '../../wizard/shared/motivos/motivo-no-documento';
import type { DiferencaDasBancas, Parte } from './diferencas-das-bancas';

type Motivo = DocumentoDaConfiguracaoMotivo;

export function diferencasDosMotivos(
  base: DocumentoDaConfiguracao,
  atual: DocumentoDaConfiguracao,
  partes: Parte[],
): DiferencaDasBancas[] {
  const antes = base.motivosDeDecisao ?? [];
  const depois = atual.motivosDeDecisao ?? [];
  return [
    ...mudancas(antes, depois, partes, 'retirado'),
    ...mudancas(depois, antes, partes, 'incluído'),
  ];
}

function mudancas(
  origem: readonly Motivo[],
  outra: readonly Motivo[],
  partes: Parte[],
  acao: string,
): DiferencaDasBancas[] {
  return origem
    .filter((motivo) => !outra.some((item) => ehOMesmoMotivo(motivo, item)))
    .flatMap((motivo) => diferenca(motivo, partes, acao));
}

function diferenca(motivo: Motivo, partes: Parte[], acao: string): DiferencaDasBancas[] {
  const parte = partes.find((item) =>
    item.tipo === 'fase' ? item.chave === motivo.faseChave : item.chave === motivo.etapaChave,
  );
  if (!parte) return [];
  const nome = motivo.descricao || motivo.codigo;
  const descricao = `Motivo de decisão “${nome}”, ${parte.tipo} ${parte.nome}: ${acao}`;
  return [{ parte, estado: 'motivo', campos: [], descricao }];
}
