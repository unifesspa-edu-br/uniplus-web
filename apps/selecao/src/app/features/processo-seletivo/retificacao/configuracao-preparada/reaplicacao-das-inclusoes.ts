import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { conflitosComEdicao, descreverInclusoes } from './conflitos-com-edicao';
import { incorporarPartes, montarDocumento, type Inclusoes } from './partes-incorporadas';

type Documento = DocumentoDaConfiguracao;

export function reaplicarInclusoes(base: Documento, novaBase: Documento, editado: Documento) {
  const inclusoes = incorporarPartes(base, editado).inclusoes;
  if (!descreverInclusoes(inclusoes).length) return { documento: novaBase, conflitos: [] };
  const diretos = conflitosComEdicao(base, novaBase, inclusoes);
  const filtradas = excluirLocaisEmConflito(inclusoes, diretos);
  const somenteInclusoes = montarDocumento(
    { formato: base.formato, versaoFormato: base.versaoFormato },
    filtradas,
  );
  const resultado = incorporarPartes(novaBase, somenteInclusoes);
  return {
    documento: resultado.documento,
    conflitos: inclusoesDescartadas(inclusoes, resultado.inclusoes),
  };
}

function inclusoesDescartadas(anteriores: Inclusoes, atuais: Inclusoes) {
  const mantidas = descreverInclusoes(atuais);
  return descreverInclusoes(anteriores)
    .filter(
      (item) =>
        !mantidas.some((mantida) => mantida.parte === item.parte && mantida.chave === item.chave),
    )
    .map((item) => ({ ...item, nome: nomeComBancas(item, anteriores) }));
}

function nomeComBancas(item: ReturnType<typeof descreverInclusoes>[number], inclusoes: Inclusoes) {
  const bancas =
    item.parte === 'fase'
      ? inclusoes.fases.find((fase) => fase.chave === item.chave)?.bancasRequeridas
      : inclusoes.etapas.find((etapa) => item.parte === 'etapa' && etapa.chave === item.chave)
          ?.bancas;
  if (!bancas?.length) return item.nome;
  return `${item.nome} — ${bancas.map((banca) => `banca ${banca.tipoBancaNome || 'sem nome'}`).join(', ')}`;
}

function excluirLocaisEmConflito(
  inclusoes: Inclusoes,
  conflitos: ReturnType<typeof conflitosComEdicao>,
): Inclusoes {
  return {
    ...inclusoes,
    fases: inclusoes.fases.filter(
      (item) =>
        !conflitos.some((conflito) => conflito.parte === 'fase' && conflito.chave === item.chave),
    ),
    etapas: inclusoes.etapas.filter((item) => !etapaEmConflito(item, conflitos)),
  };
}

function etapaEmConflito(
  etapa: Inclusoes['etapas'][number],
  conflitos: ReturnType<typeof conflitosComEdicao>,
): boolean {
  return conflitos.some(
    (conflito) =>
      (conflito.parte === 'etapa' && conflito.chave === etapa.chave) ||
      (conflito.parte === 'fase' && conflito.chave === etapa.faseChave),
  );
}
