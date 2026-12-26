import type { Route } from '@playwright/test';
import type { DocumentosDaInscricaoDto } from '@uniplus/shared-data/selecao';
import type { RespostaDaApi } from './convocacao-simulada';
import { FormularioDaFamilia, type DocumentoDaFamilia } from './familia-na-convocacao-simulada';

const MARINA = { id: 'marina', nome: 'Marina Exemplo' };
const CAIO = { id: 'caio', nome: 'Caio Exemplo' };
const PESSOAS = [MARINA, CAIO];
const PEDIDOS: DocumentoDaFamilia[] = PESSOAS.flatMap((pessoa) => [
  {
    nome: 'RG',
    pessoa,
    conjunto: 'identidade',
    arquivos: pessoa === MARINA ? 2 : 1,
    verificacaoDemorada: pessoa === CAIO,
  },
  { nome: 'CNH', pessoa, conjunto: 'identidade' },
  { nome: 'Cadastro', pessoa },
]);

type Documento = DocumentosDaInscricaoDto['fases'][number]['documentos'][number];

const apresentacoesDistintas = (arquivos: Documento['arquivos']): Documento['arquivos'] =>
  arquivos.map((a) => ({ ...a, apresentacaoId: `${a.apresentacaoId}-${a.arquivoId}` }));

function rgComDoisArquivos(documento: Documento): Documento {
  const verificados = documento.arquivos.filter((a) => a.situacao.codigo === 'VERIFICADO').length;
  const situacao = verificados >= 2 ? 'SATISFEITA' : 'PENDENTE';
  return {
    ...documento,
    quantidadeMinima: 2,
    arquivos: apresentacoesDistintas(documento.arquivos),
    situacao: {
      codigo: situacao as Documento['situacao']['codigo'],
      rotulo: situacao === 'SATISFEITA' ? 'Atendido' : 'Pendente',
    },
    dispensadoPeloGrupo: false,
  };
}

function cadastroPeloRg(documento: Documento, documentos: readonly Documento[]): Documento {
  const rg = documentos.find((d) => d.nome === 'RG' && d.ocorrenciaId === documento.ocorrenciaId);
  return {
    ...documento,
    exigenciaDeEnvioId: 'exigencia-RG',
    acoes: { podeEnviarArquivo: false },
    situacao: rg?.situacao ?? documento.situacao,
  };
}

function ajustarDocumento(documento: Documento, documentos: readonly Documento[]): Documento {
  if (documento.nome === 'RG') return rgComDoisArquivos(documento);
  if (documento.nome === 'Cadastro') return cadastroPeloRg(documento, documentos);
  return { ...documento, dispensadoPeloGrupo: false };
}

/** A escolha pede dois arquivos por pessoa; o cadastro usa um arquivo do RG de cada uma. */
export class EscolhaDeDocumentosDaFamilia extends FormularioDaFamilia {
  constructor() {
    super(PESSOAS, PEDIDOS);
  }

  override responderAosDocumentos(rota: Route): RespostaDaApi {
    const resposta = super.responderAosDocumentos(rota);
    if (rota.request().url().endsWith('/avaliacoes') || rota.request().method() === 'DELETE')
      return resposta;
    const corpo = resposta.corpo as { arquivoId: string; apresentacaoId: string };
    return {
      ...resposta,
      corpo: { ...corpo, apresentacaoId: `${corpo.apresentacaoId}-${corpo.arquivoId}` },
    };
  }

  protected override documentosPara(): DocumentosDaInscricaoDto {
    const avaliacao = super.documentosPara();
    return {
      fases: avaliacao.fases.map((fase) => ({
        ...fase,
        documentos: fase.documentos.map((d) => ajustarDocumento(d, fase.documentos)),
      })),
    };
  }
}
