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
  return descreverInclusoes(anteriores).filter(
    (item) =>
      !mantidas.some((mantida) => mantida.parte === item.parte && mantida.chave === item.chave),
  );
}

function excluirLocaisEmConflito(
  inclusoes: Inclusoes,
  conflitos: ReturnType<typeof conflitosComEdicao>,
): Inclusoes {
  return {
    ...inclusoes,
    fases: inclusoes.fases.filter(
      (item) => !conflitos.some((c) => c.parte === 'fase' && c.chave === item.chave),
    ),
    etapas: inclusoes.etapas.filter(
      (item) => !conflitos.some((c) => c.parte === 'etapa' && c.chave === item.chave),
    ),
  };
}
