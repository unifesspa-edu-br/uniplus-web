import type {
  ComprovanteDaConvocacaoDto,
  ExibicaoDoValorDoItemCodigo,
  FormaDoValorDoItemCodigo,
  ItemDoComprovanteDto,
  SecaoDoComprovanteDto,
} from '@uniplus/shared-data/selecao';
import type { RespostaDaApi } from './convocacao-simulada';
import { FormularioQueRecebeEnvios } from './envio-da-convocacao-simulado';

export const PERGUNTA_0 = 'Pergunta 0';
export const GRUPO_DA_FAMILIA = 'Composição familiar';
export const PESSOA_1 = 'Você';
export const PESSOA_2 = 'Integrante 1';
export const PERGUNTA_2 = 'Pergunta 2';

function resposta(rotulo: string, ordem: number): ItemDoComprovanteDto {
  return {
    rotulo,
    descricao: '',
    ordem,
    tipo: { codigo: 'TEXTO' as FormaDoValorDoItemCodigo, rotulo: 'Texto' },
    componente: { codigo: 'PADRAO' as ExibicaoDoValorDoItemCodigo, rotulo: 'Padrão' },
    valor: rotulo,
  };
}

function grupoDaFamilia(): SecaoDoComprovanteDto['grupos'][number] {
  return {
    codigo: 'FAMILIA',
    rotulo: GRUPO_DA_FAMILIA,
    ordem: 1,
    ocorrencias: [
      { id: 'o1', titulo: PESSOA_1, itens: [resposta('Renda', 0)] },
      { id: 'o2', titulo: PESSOA_2, itens: [resposta('Renda', 0)] },
    ],
  };
}

function secaoComOrdem(): SecaoDoComprovanteDto {
  return {
    codigo: 'DADOS',
    titulo: 'Dados do candidato',
    itens: [resposta(PERGUNTA_0, 0), resposta(PERGUNTA_2, 2)],
    grupos: [grupoDaFamilia()],
  };
}

/** A seção do comprovante arruma pergunta 0, grupo 1 com duas pessoas e pergunta 2. */
export class FormularioComOrdemNoComprovante extends FormularioQueRecebeEnvios {
  override comprovante(numero: number): RespostaDaApi {
    const respostaBase = super.comprovante(numero);
    const corpo = respostaBase.corpo as ComprovanteDaConvocacaoDto;
    return {
      ...respostaBase,
      corpo: { ...corpo, formulario: { ...corpo.formulario, secoes: [secaoComOrdem()] } },
    };
  }
}
