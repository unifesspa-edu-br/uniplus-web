import { nomePosicionalDaFase } from './nome-da-fase';
import { recusasDoProblema, type ProblemValidationError } from '@uniplus/shared-core/http';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import type { FalhaDaPublicacao } from './falha-local-da-retificacao';
import { enderecoNaTela } from '../wizard/documento/ponteiro/endereco-na-tela';

export const CODIGO_FORMULARIO_OBRIGATORIO =
  'uniplus.selecao.formulario_processo.chamadas_sem_formulario_obrigatorio';
const MENSAGEM = 'Grave o formulário obrigatório desta fase nesta retificação.';

export function recusasDeFormularioObrigatorio(
  problema: FalhaDaPublicacao,
  documento: DocumentoDaConfiguracao | null,
) {
  if (!documento) return [];
  const erros = errosDeFormulario(problema);
  return (documento.cronograma?.fases ?? []).flatMap((fase, posicao) => {
    const erro = erros.find((item) => chaveDaFase(item, documento) === fase.chave);
    const recusa = recusasDoProblema(problema).deCampo.find(
      (item) => erro !== undefined && item.ordem === problema.errors?.indexOf(erro),
    );
    return recusa ? [dadosComRecusa(fase, posicao, recusa)] : [];
  });
}

function errosDeFormulario(problema: FalhaDaPublicacao) {
  return (problema.errors ?? []).filter((erro) => erro.code === CODIGO_FORMULARIO_OBRIGATORIO);
}

function dadosComRecusa(
  fase: { chave: string; tipoFaseNome?: string | null },
  posicao: number,
  recusa: import('@uniplus/shared-core/http').RecusaDoProblema,
) {
  return { ...dadosDaFase(fase, posicao), recusa: { ...recusa, mensagem: MENSAGEM } };
}

function dadosDaFase(fase: { chave: string; tipoFaseNome?: string | null }, posicao: number) {
  return {
    chave: fase.chave,
    nome: nomePosicionalDaFase(fase, posicao),
    mensagem: MENSAGEM,
    posicao,
  };
}

function chaveDaFase(
  erro: ProblemValidationError,
  documento: DocumentoDaConfiguracao,
): string | null {
  const identificador = erro.identificadores?.find((item) => item.lista === 'fases');
  if (identificador) return chavePeloTipo(documento, identificador.identificador);
  const partes = /^\/cronograma\/fases\/(\d+)(?:\/|$)/.exec(erro.field ?? '');
  if (!partes) return null;
  const resultado = enderecoNaTela(documento, `/cronograma/fases/${partes[1]}`);
  if (!resultado.resolvido) return null;
  const passo = resultado.endereco.caminho[2];
  return typeof passo === 'object' ? passo.chave : null;
}

function chavePeloTipo(documento: DocumentoDaConfiguracao, codigo: string): string | null {
  return documento.cronograma?.fases?.find((fase) => fase.tipoFaseCodigo === codigo)?.chave ?? null;
}
