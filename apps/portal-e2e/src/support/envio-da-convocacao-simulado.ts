import type { Page, Route } from '@playwright/test';
import type {
  ComprovanteDaConvocacaoDto,
  FormularioDaConvocacaoDto,
  RascunhoDaConvocacaoRequest,
  ReciboDaConvocacaoDto,
} from '@uniplus/shared-data/selecao';
import {
  abrirFormularioGuardado,
  COM_PRAZO_ABERTO,
  comEnvio,
  CURSO_DE_NOME_LONGO,
  FormularioGuardado,
  type RespostaDaApi,
  responder,
  VERSAO_ANTIGA,
  VINCULO_NAO_SE_APLICA,
} from './convocacao-simulada';
import { CONVOCACAO_SIMULADA } from './minhas-inscricoes-simuladas';
import { comprovante as comprovanteDaInscricao } from './lista-de-espera-simulada';
import { PERSONA } from './persona-da-inscricao';

export const CAMINHO_DO_ENVIO = /\/inscricao\/convocacoes\/[^/]+\/formularios\/[^/]+\/envio$/;
const CAMINHO_DO_COMPROVANTE =
  /\/api\/selecao\/.*\/convocacoes\/[^/]+\/formularios\/[^/]+\/comprovantes\/\d+$/;

/** Como a API simulada recusa o envio que tem esta resposta na última seção. */
export const RESPOSTA_RECUSADA = 'Resposta que a API recusa';
export const MOTIVO_DA_RECUSA = 'Escreva a resposta com mais detalhes.';

const RECUSA_DO_ENVIO: RespostaDaApi = {
  status: 422,
  contentType: 'application/problem+json',
  corpo: {
    type: 'https://exemplo.unifesspa.edu.br/erros/envio-de-teste',
    title: 'O formulário tem respostas a corrigir',
    status: 422,
    code: 'uniplus.selecao.envio_de_teste',
    traceId: '0',
    errors: [
      {
        field: 'RESPOSTA_FINAL',
        code: 'uniplus.selecao.resposta_de_teste',
        message: MOTIVO_DA_RECUSA,
      },
    ],
  },
};

/** O formulário que a API guarda e recebe: cada envio aceito emite um comprovante numerado. */
export class FormularioQueRecebeEnvios extends FormularioGuardado {
  /** O que cada envio aceito levou, na ordem em que chegaram. */
  readonly enviados: RascunhoDaConvocacaoRequest[] = [];

  protected override conteudo(): FormularioDaConvocacaoDto {
    const conteudo = super.conteudo();
    const total = this.enviados.length;
    if (total === 0) return conteudo;
    return {
      ...conteudo,
      resumo: { ...comEnvio(COM_PRAZO_ABERTO), numeroDoUltimoComprovante: total },
    };
  }

  receberEnvio(rota: Route): RespostaDaApi {
    const pedido = rota.request();
    if (pedido.method() === 'OPTIONS') return { status: 204, contentType: '', corpo: null };
    if (pedido.headers()['if-match'] !== this.eTag) return VERSAO_ANTIGA;
    const corpo = pedido.postDataJSON() as RascunhoDaConvocacaoRequest;
    if (corpo.respostas?.['RESPOSTA_FINAL'] === RESPOSTA_RECUSADA) return RECUSA_DO_ENVIO;
    this.enviados.push(corpo);
    this.gravar(corpo.respostas ?? {});
    return this.recibo();
  }

  comprovante(numero: number): RespostaDaApi {
    const contentType = 'application/vnd.uniplus.comprovante-da-convocacao.v1+json';
    const corpo = { ...COMPROVANTE, inscricao: envioNoComprovante(numero, this.enviados.length) };
    return { status: 200, contentType, corpo };
  }

  private recibo(): RespostaDaApi {
    const corpo: ReciboDaConvocacaoDto = {
      convocacaoId: CONVOCACAO_SIMULADA.id,
      formularioCodigo: 'HABILITACAO',
      numeroInscricao: '2027-000001',
      numeroDoComprovante: this.enviados.length,
      instante: '2027-02-03T13:22:10Z',
    };
    const contentType = 'application/vnd.uniplus.recibo-da-convocacao.v1+json';
    return { status: 200, contentType, corpo, eTag: this.eTag };
  }
}

type InscricaoNoComprovante = ComprovanteDaConvocacaoDto['inscricao'];

/** O código de verificação tem 64 caracteres sem espaço: é o que mais força a largura da tela. */
const DOCUMENTO_COM_ARQUIVO: ComprovanteDaConvocacaoDto['formulario']['documentos'][number] = {
  nome: 'Histórico escolar',
  integrante: null,
  obrigatorio: true,
  situacao: 'Atendido',
  consequenciaDoDescumprimento: null,
  arquivos: [{ formato: 'PDF', tamanhoBytes: 193, hashSha256: '0123456789abcdef'.repeat(4) }],
};

const { candidato, inscricao, processo, formulario } = comprovanteDaInscricao(false, null);
const COMPROVANTE: Omit<ComprovanteDaConvocacaoDto, 'inscricao'> = {
  candidato: { ...candidato, cpfMascarado: PERSONA.cpfMascarado, cpfCompleto: PERSONA.cpf },
  processo,
  formulario: { ...formulario, documentos: [DOCUMENTO_COM_ARQUIVO] },
  convocacao: {
    convocacaoId: CONVOCACAO_SIMULADA.id,
    faseChave: CONVOCACAO_SIMULADA.faseChave,
    ofertaCursoId: CONVOCACAO_SIMULADA.ofertaCursoId,
    nomeDoCurso: CURSO_DE_NOME_LONGO,
    modalidadeCodigo: CONVOCACAO_SIMULADA.modalidadeCodigo,
    modalidadeNome: CONVOCACAO_SIMULADA.modalidadeNome,
  },
  consultaDeVinculo: VINCULO_NAO_SE_APLICA,
};

function envioNoComprovante(numero: number, total: number): InscricaoNoComprovante {
  return {
    inscricaoId: inscricao.inscricaoId,
    envio: inscricao.envio,
    numero,
    total,
    vale: numero === total,
    numeroAnterior: numero > 1 ? numero - 1 : null,
    numeroSeguinte: numero < total ? numero + 1 : null,
  };
}

/** Abre a página com o prazo aberto e uma API simulada que recebe o envio e emite o comprovante. */
export async function abrirFormularioQueEnvia(
  page: Page,
  guardado = new FormularioQueRecebeEnvios(),
): Promise<FormularioQueRecebeEnvios> {
  await page.route(CAMINHO_DO_ENVIO, (rota) => responder(rota, guardado.receberEnvio(rota)));
  await page.route(CAMINHO_DO_COMPROVANTE, (rota) => {
    const numero = Number(rota.request().url().split('/').at(-1));
    return responder(rota, guardado.comprovante(numero));
  });
  await abrirFormularioGuardado(page, guardado);
  return guardado;
}
