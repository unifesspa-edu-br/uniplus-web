import type {
  DocumentoDaConfiguracao,
  DocumentoDaConfiguracaoMotivo,
} from '@uniplus/shared-data/selecao';
import { ehOMesmoMotivo } from '../../wizard/shared/motivos/motivo-no-documento';
import {
  diferencasDasBancas,
  type AcaoDoMotivo,
  type Parte,
} from '../bancas/diferencas-das-bancas';
import { nomeDoMotivo } from '../bancas/diferencas-dos-motivos';
import { identidadeDaParte } from '../identidade-da-parte';
import {
  situacao,
  situacaoComDetalhes,
  type DetalheNoArquivo,
  type ItemComDetalhes,
  type SituacaoNoArquivo,
} from './situacao-no-arquivo';

type Documento = DocumentoDaConfiguracao;
type Motivo = DocumentoDaConfiguracaoMotivo;

export function mudancasDosMotivos(publicado: Documento, arquivo: Documento): SituacaoNoArquivo[] {
  const motivos = diferencasDasBancas(publicado, arquivo).flatMap(({ motivo }) => motivo ?? []);
  const com = (procurada: AcaoDoMotivo) =>
    motivos.flatMap(({ nome, acao }) => (acao === procurada ? [nome] : []));
  return [
    situacao('Motivos de decisão incluídos', com('incluído')),
    situacao('Motivos de decisão retirados', com('retirado')),
    situacaoComDetalhes('Motivos de decisão alterados', alterados(publicado, arquivo)),
  ];
}

function alterados(publicado: Documento, arquivo: Documento): ItemComDetalhes[] {
  return (arquivo.motivosDeDecisao ?? []).flatMap((motivo) => {
    const anterior = publicado.motivosDeDecisao?.find((outro) => ehOMesmoMotivo(outro, motivo));
    const detalhes = anterior ? oQueMuda(anterior, motivo) : [];
    const nome = nomeDoMotivo(motivo, lugarDoMotivo(arquivo, motivo));
    return detalhes.length ? [{ nome, detalhes }] : [];
  });
}

/** O motivo é reconhecido pelo tipo, pelo código e pela fase ou, sem ela, pela etapa. */
function oQueMuda(anterior: Motivo, motivo: Motivo): DetalheNoArquivo[] {
  const [antes, agora] = [anterior, motivo].map(justificativa);
  const texto = `Justificativa da inclusão: antes, ${antes}; agora, ${agora}`;
  return [
    ...(antes === agora ? [] : [{ texto }]),
    ...(anterior.etapaChave === motivo.etapaChave ? [] : [{ texto: 'A etapa da decisão muda' }]),
  ];
}

function justificativa({ justificativaDaInclusao }: Motivo): string {
  return justificativaDaInclusao ? `“${justificativaDaInclusao}”` : 'sem justificativa';
}

function lugarDoMotivo(documento: Documento, motivo: Motivo): Pick<Parte, 'tipo' | 'nome'> {
  const etapa = documento.etapas?.find(({ chave }) => chave === motivo.etapaChave);
  if (etapa) return { tipo: 'etapa', nome: identidadeDaParte('etapa', etapa, 'diferencas').nome };
  const fase = documento.cronograma?.fases?.find(({ chave }) => chave === motivo.faseChave);
  return { tipo: 'fase', nome: fase ? identidadeDaParte('fase', fase).nome : 'não informada' };
}
