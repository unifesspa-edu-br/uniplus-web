import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { SignedUploadClient } from '@uniplus/shared-core/http';
import { armazenamentoSimulado } from '@uniplus/shared-testing';
import { FileUploadComponent } from '@uniplus/shared-ui/components';

import { FASE_ID, PROCESSO_ID, ROTA_DOS_PROCESSOS, type Tela } from './chamadas.testing';

export const ROTA_DOS_ARQUIVOS = `${ROTA_DOS_PROCESSOS}/${PROCESSO_ID}/fases/${FASE_ID}/documentos-a-publicar`;
export const DOCUMENTO_ID = '01960000-0000-7000-0000-0000000005d1';

export const ATO_DO_PEDIDO = {
  numero: null,
  dataDoAto: '2027-01-29',
  assinante: 'Marina Teste',
  documentoPrincipalId: DOCUMENTO_ID,
};

const ENVIO = {
  documentoAPublicarId: DOCUMENTO_ID,
  urlUpload: 'http://armazenamento.local/edital',
  contentTypeExigido: 'application/pdf',
  expiraEm: '2027-01-29T12:00:00Z',
};

const CONFIRMADO = { id: DOCUMENTO_ID, status: { codigo: 'CONFIRMADO' }, mensagem: null };

/** O armazenamento aceita o arquivo na hora. Chamar antes de montar a tela. */
export function simularOArmazenamento(): void {
  TestBed.configureTestingModule({
    providers: [{ provide: SignedUploadClient, useValue: armazenamentoSimulado() }],
  });
}

async function digitar<T>(tela: Tela<T>, seletor: string, valor: string): Promise<void> {
  const campo = tela.host.querySelector<HTMLInputElement>(seletor);
  if (!campo) throw new Error(`não há o campo ${seletor}`);
  campo.value = valor;
  campo.dispatchEvent(new Event('input'));
  await tela.propagar();
}

/** Escolhe o PDF do ato, como o campo de arquivo o entrega. */
export async function escolherOPdf<T>(tela: Tela<T>): Promise<void> {
  const [principal] = tela.fixture.debugElement.queryAll(By.directive(FileUploadComponent));
  const arquivo = new File(['%PDF'], 'edital.pdf', { type: 'application/pdf' });
  (principal.componentInstance as FileUploadComponent).arquivosEscolhidos.emit([arquivo]);
  await tela.propagar();
}

export async function preencherOAto<T>(tela: Tela<T>): Promise<void> {
  await digitar(tela, '#ing-ato-data', ATO_DO_PEDIDO.dataDoAto);
  await digitar(tela, '#ing-ato-assinante', ATO_DO_PEDIDO.assinante);
  await escolherOPdf(tela);
  await tela.responder(ROTA_DOS_ARQUIVOS, ENVIO, 201);
  await tela.responder(`${ROTA_DOS_ARQUIVOS}/${DOCUMENTO_ID}/confirmacao`, CONFIRMADO);
}
