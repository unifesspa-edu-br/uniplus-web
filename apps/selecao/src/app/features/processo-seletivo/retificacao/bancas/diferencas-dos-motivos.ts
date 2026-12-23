import type {
  DocumentoDaConfiguracao,
  DocumentoDaConfiguracaoMotivo,
} from '@uniplus/shared-data/selecao';
import { ehOMesmoMotivo } from '../../wizard/shared/motivos/motivo-no-documento';
import type { AcaoDoMotivo, DiferencaDasBancas, Parte } from './diferencas-das-bancas';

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
  acao: AcaoDoMotivo,
): DiferencaDasBancas[] {
  return origem
    .filter((motivo) => !outra.some((item) => ehOMesmoMotivo(motivo, item)))
    .flatMap((motivo) => diferenca(motivo, partes, acao));
}

function diferenca(motivo: Motivo, partes: Parte[], acao: AcaoDoMotivo): DiferencaDasBancas[] {
  const parte = partes.find((item) =>
    item.tipo === 'fase' ? item.chave === motivo.faseChave : item.chave === motivo.etapaChave,
  );
  if (!parte) return [];
  const nome = nomeDoMotivo(motivo, parte);
  const descricao = `Motivo de decisão ${nome}: ${acao}`;
  return [{ parte, estado: 'motivo', campos: [], descricao, motivo: { nome, acao } }];
}

export function nomeDoMotivo(motivo: Motivo, lugar: Pick<Parte, 'tipo' | 'nome'>): string {
  return `“${motivo.descricao || motivo.codigo}”, ${lugar.tipo} ${lugar.nome}`;
}
