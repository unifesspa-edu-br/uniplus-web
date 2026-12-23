import { FinalidadeDoDocumentoCodigo } from '@uniplus/shared-data/selecao';

import {
  nomeInicialDoAnexo,
  tipoDeMidiaDoAnexo,
  tipoDeMidiaDoPdf,
} from '../wizard/shared/anexos-do-edital/anexos-do-edital';
import { EnviosDeArquivos, type DependenciasDosEnvios } from './envios-de-arquivos';
import { impedimentosDosArquivos } from './impedimentos-da-publicacao';

/** O que os dois envios do formulário compartilham; o formato aceito é de cada um. */
export type DependenciasDosArquivos = Omit<
  DependenciasDosEnvios,
  'finalidade' | 'tipoDeMidiaDe' | 'recusaDoFormato' | 'nomeInicial'
>;

/**
 * Os arquivos que compõem o ato a publicar: o documento principal e os anexos. Cria as duas listas
 * de envio, por isso precisa ser criado no contexto de injeção de quem o usa.
 */
export class ArquivosDaPublicacao {
  readonly principal: EnviosDeArquivos;
  readonly anexos: EnviosDeArquivos;

  constructor(dependencias: DependenciasDosArquivos) {
    this.principal = envioDeDocumentoDeAto(dependencias, {
      tipoDeMidiaDe: tipoDeMidiaDoPdf,
      recusaDoFormato: 'O documento principal precisa ser um PDF.',
    });
    this.anexos = envioDeDocumentoDeAto(dependencias, {
      tipoDeMidiaDe: tipoDeMidiaDoAnexo,
      recusaDoFormato: 'O formato do arquivo não é aceito para anexo.',
    });
  }

  descartar(): void {
    this.principal.descartar();
    this.anexos.descartar();
  }

  /** O que impede de publicar por causa dos arquivos. */
  impedimentos(semAtoParaCorrigir: boolean): readonly string[] {
    return impedimentosDosArquivos({
      principal: this.principal,
      anexos: this.anexos,
      semAtoParaCorrigir,
    });
  }
}

function envioDeDocumentoDeAto(
  dependencias: DependenciasDosArquivos,
  formato: Pick<DependenciasDosEnvios, 'tipoDeMidiaDe' | 'recusaDoFormato'>,
): EnviosDeArquivos {
  return new EnviosDeArquivos({
    ...dependencias,
    ...formato,
    finalidade: FinalidadeDoDocumentoCodigo.DOCUMENTO_DE_ATO,
    nomeInicial: nomeInicialDoAnexo,
  });
}
