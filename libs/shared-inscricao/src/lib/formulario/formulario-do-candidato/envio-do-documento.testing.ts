import { linkedSignal, signal, type WritableSignal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { FileUploadComponent } from '@uniplus/shared-ui/components';
import type {
  AlteracoesDosArquivos,
  AlvoDoEnvio,
  ArquivoEnviado,
  EnvioDeDocumentos,
  OQueSeEnvia,
} from './envio-de-documentos';
import { EnvioDoDocumentoComponent } from './envio-do-documento';

export const ALVO: AlvoDoEnvio = {
  chave: 'exigencia-laudo:',
  exigenciaId: 'exigencia-laudo',
  ocorrenciaId: null,
  nome: 'Laudo médico',
};
export const CONFIRMADO: ArquivoEnviado = {
  acoes: { podeRemover: true },
  arquivoId: 'arquivo-1',
  apresentacaoId: 'apresentacao-1',
  chave: ALVO.chave,
  tipoDeMidia: 'application/pdf',
  tamanhoBytes: 2048,
  situacao: 'VERIFICADO',
  mensagem: null,
  rotulo: 'Arquivo 1',
  // 09:33 no fuso institucional (America/Belem)
  confirmadoEm: '2026-10-22T12:33:00Z',
  retiradoNaCorrecaoPendente: false,
  daCorrecaoPendente: false,
};

export const montarEnvio = (envio: unknown, entradas: Record<string, unknown> = {}) => {
  const fixture = TestBed.createComponent(EnvioDoDocumentoComponent);
  fixture.componentRef.setInput('alvo', ALVO);
  fixture.componentRef.setInput('formatos', { qualquer: false, lista: ['PDF'] });
  fixture.componentRef.setInput('tamanhoMaximoBytes', 10 * 1024 * 1024);
  fixture.componentRef.setInput('envio', envio as unknown as EnvioDeDocumentos);
  for (const [nome, valor] of Object.entries(entradas)) fixture.componentRef.setInput(nome, valor);
  fixture.detectChanges();
  return { fixture, tela: fixture.nativeElement as HTMLElement };
};

export const arquivo = (nome: string, bytes = 2048): File =>
  new File([new ArrayBuffer(bytes)], nome, { type: 'application/pdf' });

function enviarArquivoFalso(
  arquivos: WritableSignal<readonly ArquivoEnviado[]>,
  nomesEscolhidos: WritableSignal<ReadonlyMap<string, string>>,
) {
  return vi.fn<EnvioDeDocumentos['enviar']>().mockImplementation(async (_, escolhido) => {
    nomesEscolhidos.update((nomes) => new Map(nomes).set(CONFIRMADO.arquivoId, escolhido.name));
    arquivos.update((lista) => [...lista, CONFIRMADO]);
    return { ok: true, arquivo: CONFIRMADO };
  });
}

function removerArquivoFalso(
  arquivos: WritableSignal<readonly ArquivoEnviado[]>,
  alteracoes: WritableSignal<AlteracoesDosArquivos>,
) {
  return vi.fn<EnvioDeDocumentos['remover']>().mockImplementation(async (id) => {
    arquivos.update((lista) => lista.filter((a) => a.arquivoId !== id));
    alteracoes.update((atual) => new Map(atual).set(id, 'RETIRADO'));
    return { ok: true };
  });
}

/** Todo arquivo que o teste põe no envio conta como confirmado, até o teste o retirar. */
function alteracoesDe(arquivos: WritableSignal<readonly ArquivoEnviado[]>) {
  return linkedSignal<readonly ArquivoEnviado[], AlteracoesDosArquivos>({
    source: arquivos,
    computation: (lista, anterior) =>
      new Map([
        ...(anterior?.value ?? []),
        ...lista.map((a) => [a.arquivoId, 'CONFIRMADO'] as const),
      ]),
  });
}

/** O que o envio guarda na página, ainda sem arquivo algum. */
function guardadoNoEnvioFalso() {
  const arquivos = signal<readonly ArquivoEnviado[]>([]);
  return {
    arquivos,
    nomesEscolhidos: signal<ReadonlyMap<string, string>>(new Map()),
    alteracoes: alteracoesDe(arquivos),
    mudancas: signal(0),
    ocupado: signal(false),
  };
}

function criarEnvioFalso() {
  const guardado = guardadoNoEnvioFalso();
  return {
    ...guardado,
    oQueSeEnvia: 'a inscrição' as OQueSeEnvia,
    enviar: enviarArquivoFalso(guardado.arquivos, guardado.nomesEscolhidos),
    remover: removerArquivoFalso(guardado.arquivos, guardado.alteracoes),
    baixar: vi.fn<EnvioDeDocumentos['baixar']>().mockResolvedValue({ ok: true }),
  } satisfies EnvioDeDocumentos;
}

async function escolherArquivos(
  fixture: ComponentFixture<EnvioDoDocumentoComponent>,
  ...arquivos: File[]
): Promise<void> {
  fixture.debugElement
    .query((no) => no.componentInstance instanceof FileUploadComponent)
    .componentInstance.onDrop(arquivos);
  await fixture.whenStable();
  fixture.detectChanges();
}

export class CenarioDoEnvio {
  readonly envio = criarEnvioFalso();
  fixture!: ComponentFixture<EnvioDoDocumentoComponent>;

  montar(entradas: Record<string, unknown> = {}): HTMLElement {
    const resultado = montarEnvio(this.envio, entradas);
    this.fixture = resultado.fixture;
    return resultado.tela;
  }

  escolher(...arquivos: File[]): Promise<void> {
    return escolherArquivos(this.fixture, ...arquivos);
  }
}
