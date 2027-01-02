import { HttpHeaders, HttpResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { SignedUploadClient } from '@uniplus/shared-core/http';
import type {
  AtoDoProcessoDto,
  ConferenciaDoResultadoPreliminar,
} from '@uniplus/shared-data/selecao';
import { of } from 'rxjs';
import { vi } from 'vitest';

import { documentoConfirmado } from '../../processo-seletivo/wizard/shared/anexo-edital/anexo-edital.testing';
import { verificacaoTermina } from '../../processo-seletivo/wizard/shared/verificacao.testing';
import { CONFERENCIA, DO_PROCESSO, type TelaDoResultado } from '../resultado-preliminar.testing';
import { ARQUIVO_DA_LISTA, DOCUMENTO, PRONTA, comLista, lista } from './lista-da-chamada.testing';

export const PUBLICACOES = `${DO_PROCESSO}/produtos-previstos/produto-1/chamadas/chamada-1/publicacoes`;
export const DOCUMENTOS_DA_FASE = `${DO_PROCESSO}/fases/fase-1/documentos-a-publicar`;
export const TEXTO_DO_RESULTADO = '01960000-0000-7000-0000-0000000006a1';

/** A lista fechada com o assinado confirmado, como a API a entrega a quem vai publicar. */
export const listaAssinada = () =>
  lista(PRONTA, {
    arquivos: [
      {
        ...ARQUIVO_DA_LISTA,
        assinado: null,
        assinadoConfirmado: { id: 'envio-1', confirmadoEm: '2027-02-06T12:05:00Z' },
      },
    ],
  });

export function prontaParaPublicar(
  extra: Partial<ConferenciaDoResultadoPreliminar> = {},
): ConferenciaDoResultadoPreliminar {
  return comLista(listaAssinada(), { podePublicar: true, ...extra });
}

export const ATO: AtoDoProcessoDto = {
  id: 'ato-1',
  tipoCodigo: 'RESULTADO',
  tipoNome: 'Resultado preliminar',
  numero: '07/2027',
  dataDoAto: '2027-02-10',
  publicadoEm: '2027-02-10T12:00:00Z',
  assinante: 'Pessoa Fictícia',
  atoCorrigidoId: null,
  motivoDaCorrecao: null,
  politicaDeDivulgacaoConfirmada: true,
  cicloDoItem: 1,
  publicacaoSubstituidaId: null,
  documentoPrincipal: {
    documentoAPublicarId: TEXTO_DO_RESULTADO,
    nomeArquivo: 'resultado.pdf',
    nomeDeExibicao: null,
    tipoDeMidia: 'application/pdf',
    hashSha256: 'a'.repeat(64),
  },
  anexos: [
    {
      documentoAPublicarId: 'anexo-1',
      nomeArquivo: 'lista-da-chamada.pdf',
      nomeDeExibicao: 'Lista da habilitação',
      tipoDeMidia: 'application/pdf',
      hashSha256: 'b'.repeat(64),
    },
  ],
};

const RECURSO_ABERTO = {
  inicioDaAdmissao: '2027-02-10T12:00:00Z',
  inicioDaContagem: '2027-02-11T03:00:00Z',
  encerraEm: '2027-02-16T03:00:00Z',
};

const JA_PUBLICADO = {
  codigo: 'uniplus.selecao.ato_do_processo.produto_ja_publicado',
  mensagem: 'O resultado desta chamada já foi publicado.',
};

/** A conferência da chamada cujo resultado já saiu. */
export function publicado(): ConferenciaDoResultadoPreliminar {
  const impedimentos = [JA_PUBLICADO];
  const extra = { podePublicar: false, ato: ATO, recurso: RECURSO_ABERTO, impedimentos };
  return comLista(listaAssinada(), extra);
}

export const secaoDaPublicacao = (tela: TelaDoResultado) =>
  tela.raiz().querySelector('sel-publicacao-da-conferencia') as HTMLElement;

export const tituloDoResultado = () => document.getElementById('publicacao-resultado-titulo');

export const formulario = (tela: TelaDoResultado) =>
  tela.raiz().querySelector('sel-publicar-documento') as HTMLElement | null;

async function clicarNoFormulario(tela: TelaDoResultado, seletor: string): Promise<void> {
  formulario(tela)?.querySelector<HTMLElement>(seletor)?.click();
  await tela.atualizar();
}

async function escolherOTexto(tela: TelaDoResultado): Promise<void> {
  const etag = new HttpResponse({ headers: new HttpHeaders({ ETag: '"etag"' }) });
  vi.spyOn(TestBed.inject(SignedUploadClient), 'enviar').mockReturnValue(of(etag));
  const entrada = formulario(tela)?.querySelector('input#pub-principal');
  if (!entrada) throw new Error('Sem o campo do texto do resultado.');
  const pdf = new File([new Uint8Array(16)], 'resultado.pdf', { type: 'application/pdf' });
  Object.defineProperty(entrada, 'files', { value: [pdf], configurable: true });
  entrada.dispatchEvent(new Event('change'));
  await tela.atualizar();
}

/** Escolhe o PDF do texto pelo campo e leva o envio até o documento confirmado. */
async function enviarOTexto(tela: TelaDoResultado): Promise<void> {
  await escolherOTexto(tela);
  await tela.responder(DOCUMENTOS_DA_FASE, destino(), { status: 201 });
  await verificacaoTermina(
    tela.api,
    tela.api.expectOne(`${DOCUMENTOS_DA_FASE}/${TEXTO_DO_RESULTADO}/confirmacao`),
    documentoConfirmado(TEXTO_DO_RESULTADO, 'a'.repeat(64), '2027-02-10T12:00:00Z'),
  );
  await tela.atualizar();
}

function destino() {
  return {
    documentoAPublicarId: TEXTO_DO_RESULTADO,
    urlUpload: 'https://arquivos.exemplo/texto',
    contentTypeExigido: 'application/pdf',
    expiraEm: '2099-01-01T00:00:00Z',
  };
}

/** Do botão da conferência até o formulário pronto para enviar. */
export async function preencherAPublicacao(tela: TelaDoResultado): Promise<void> {
  await tela.clicar('Publicar resultado');
  await enviarOTexto(tela);
  await clicarNoFormulario(tela, 'sel-politica-de-divulgacao input[type="checkbox"]');
}

/** Do botão da conferência até o pedido de publicação, ainda sem resposta. */
export async function pedirAPublicacao(tela: TelaDoResultado): Promise<void> {
  await preencherAPublicacao(tela);
  await confirmarAPublicacao(tela);
}

/** Envia o formulário, responde à releitura que a confirmação faz e confirma. */
export async function confirmarAPublicacao(tela: TelaDoResultado): Promise<void> {
  await clicarNoFormulario(tela, 'button[type="submit"]');
  await tela.responder(CONFERENCIA, prontaParaPublicar());
  await clicarNoFormulario(tela, '[data-testid="confirm-dialog-confirm"]');
}

/** A lista fechada é relida quando a conferência muda. */
export async function responderALista(tela: TelaDoResultado): Promise<void> {
  for (const pedido of tela.pedidos(DOCUMENTO)) pedido.flush(listaAssinada());
  await tela.atualizar();
}
