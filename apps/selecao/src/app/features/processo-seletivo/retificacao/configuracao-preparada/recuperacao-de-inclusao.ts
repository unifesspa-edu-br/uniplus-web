import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import type { InclusaoEmConflito } from './conflitos-com-edicao';
import { reaplicarInclusoes } from './reaplicacao-das-inclusoes';
import { nomeDoFormulario } from '../nome-do-formulario';
import { identidadeDaParte } from '../identidade-da-parte';

type Documento = DocumentoDaConfiguracao;

export function recuperarInclusao(
  atual: Documento,
  pendente: Documento,
  inclusao: InclusaoEmConflito,
): Documento | null {
  if (inclusao.parte !== 'etapa' && inclusao.parte !== 'fase') return null;
  const vazio: Documento = { formato: atual.formato, versaoFormato: atual.versaoFormato };
  const selecionado = selecionarParte(pendente, inclusao);
  if (motivoDaInclusao(atual, pendente, inclusao)) return null;
  if (!podeRecuperar(atual, selecionado, inclusao)) return null;
  const resultado = reaplicarInclusoes(vazio, atual, selecionado);
  return resultado.conflitos.length
    ? null
    : recuperarVinculos(resultado.documento, pendente, inclusao);
}

function recuperarVinculos(
  atual: Documento,
  pendente: Documento,
  inclusao: InclusaoEmConflito,
): Documento {
  const formularios = atual.formularios?.map((item) => {
    const anterior = pendente.formularios?.find((formulario) => formulario.codigo === item.codigo);
    return inclusao.parte === 'etapa' &&
      anterior?.etapaProdutoraChave === inclusao.chave &&
      !item.etapaProdutoraChave
      ? { ...item, etapaProdutoraChave: inclusao.chave }
      : item;
  });
  return { ...atual, formularios };
}

function selecionarParte(pendente: Documento, inclusao: InclusaoEmConflito): Documento {
  return {
    ...pendente,
    cronograma: {
      ...pendente.cronograma,
      fases: (pendente.cronograma?.fases ?? []).filter(
        (fase) => inclusao.parte === 'fase' && fase.chave === inclusao.chave,
      ),
    },
    etapas: (pendente.etapas ?? []).filter(
      (etapa) => inclusao.parte === 'etapa' && etapa.chave === inclusao.chave,
    ),
  };
}

function podeRecuperar(
  atual: Documento,
  selecionado: Documento,
  inclusao: InclusaoEmConflito,
): boolean {
  if (inclusao.parte === 'fase') return !!selecionado.cronograma?.fases?.length;
  const etapa = selecionado.etapas?.[0];
  if (!etapa) return false;
  return (
    !etapa.faseChave || !!atual.cronograma?.fases?.some((fase) => fase.chave === etapa.faseChave)
  );
}

export function motivoDaInclusao(
  atual: Documento,
  pendente: Documento,
  inclusao: InclusaoEmConflito,
): string | null {
  const ocupada =
    inclusao.parte === 'fase'
      ? atual.cronograma?.fases?.find((fase) => fase.chave === inclusao.chave)
      : atual.etapas?.find((etapa) => etapa.chave === inclusao.chave);
  if (ocupada)
    return `Já existe uma parte com esse lugar na versão atual: ${identidadeDaParte(inclusao.parte === 'fase' ? 'fase' : 'etapa', ocupada, 'recuperacao').nome}.`;
  return motivoDaFase(atual, pendente, inclusao) || motivoDosVinculos(atual, pendente, inclusao);
}

function motivoDosVinculos(
  atual: Documento,
  pendente: Documento,
  inclusao: InclusaoEmConflito,
): string | null {
  const nomes = nomesDosVinculosPendentes(atual, pendente, inclusao);
  return nomes.length
    ? `Confira os vínculos de ${nomes.join(', ')} antes de incluir novamente.`
    : null;
}

function nomesDosVinculosPendentes(
  atual: Documento,
  pendente: Documento,
  inclusao: InclusaoEmConflito,
): string[] {
  const formularios = (pendente.formularios ?? []).filter(
    (item) => inclusao.parte === 'etapa' && item.etapaProdutoraChave === inclusao.chave,
  );
  const ausentes = formularios.filter(
    (item) => !formularioDisponivel(atual, item.codigo, inclusao.chave),
  );
  const nomes = ausentes.map((item) => nomeDoFormulario(item.titulo));
  return nomes.concat(nomesDasPartesDependentes(pendente, inclusao));
}

function formularioDisponivel(atual: Documento, codigo: string, chave: string): boolean {
  const existente = atual.formularios?.find((formulario) => formulario.codigo === codigo);
  return !!existente && (!existente.etapaProdutoraChave || existente.etapaProdutoraChave === chave);
}

function nomesDasPartesDependentes(pendente: Documento, inclusao: InclusaoEmConflito): string[] {
  const etapas = (pendente.etapas ?? []).filter(
    (item) =>
      item.chave !== inclusao.chave &&
      (inclusao.parte === 'fase'
        ? item.faseProdutoraChave === inclusao.chave
        : item.etapaProdutoraChave === inclusao.chave ||
          item.etapaDePreAnaliseChave === inclusao.chave),
  );
  return [
    ...etapas.map((item) => identidadeDaParte('etapa', item).nome),
    ...nomesDasFasesDependentes(pendente, inclusao),
  ];
}

function nomesDasFasesDependentes(pendente: Documento, inclusao: InclusaoEmConflito): string[] {
  const fases = (pendente.cronograma?.fases ?? []).filter(
    (item) => inclusao.parte === 'etapa' && item.etapaDePreAnaliseChave === inclusao.chave,
  );
  return fases.map((item) => identidadeDaParte('fase', item).nome);
}

function motivoDaFase(
  atual: Documento,
  pendente: Documento,
  inclusao: InclusaoEmConflito,
): string | null {
  const etapa = pendente.etapas?.find((item) => item.chave === inclusao.chave);
  if (inclusao.parte !== 'etapa') return null;
  if (!etapa?.faseChave) return null;
  const anterior = faseDoDocumento(pendente, etapa.faseChave);
  const destino = faseDoDocumento(atual, etapa.faseChave);
  if (!destino) return 'A fase desta etapa não está na versão atual.';
  if (JSON.stringify(anterior) !== JSON.stringify(destino))
    return `A fase de destino mudou: ${identidadeDaParte('fase', destino, 'recuperacao').nome}.`;
  return null;
}

function faseDoDocumento(documento: Documento, chave: string) {
  return documento.cronograma?.fases?.find((fase) => fase.chave === chave);
}
