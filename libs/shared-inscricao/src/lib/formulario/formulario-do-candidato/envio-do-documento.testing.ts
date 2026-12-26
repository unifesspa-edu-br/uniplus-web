import { effect, linkedSignal, type Signal, signal, type WritableSignal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { FileUploadComponent } from '@uniplus/shared-ui/components';
import { alteracoesPorConsiderar, arquivosEmDia } from './documentos-em-dia';
import type {
  AlteracaoDoArquivo,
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

/** A avaliação dada pelo teste e as alterações que ela considera. */
interface AvaliacaoDosArquivos {
  readonly arquivos: readonly ArquivoEnviado[];
  readonly consideradas?: AlteracoesDosArquivos;
}

/** Entrega ao cartão os arquivos como quem o hospeda entrega: os da avaliação com o que o envio confirmou. */
function acompanharOsArquivos(
  { componentRef }: ComponentFixture<EnvioDoDocumentoComponent>,
  envio: EnvioDeDocumentos,
  avaliacao: Signal<AvaliacaoDosArquivos>,
): void {
  const emDia = (): readonly ArquivoEnviado[] => {
    const { arquivos, consideradas } = avaliacao();
    const porConsiderar = alteracoesPorConsiderar(envio.alteracoes(), consideradas);
    return arquivosEmDia(arquivos, { confirmados: envio.arquivos(), porConsiderar });
  };
  TestBed.runInInjectionContext(() => effect(() => componentRef.setInput('arquivos', emDia())));
}

const ENTRADAS_PADRAO = {
  alvo: ALVO,
  formatos: { qualquer: false, lista: ['PDF'] },
  tamanhoMaximoBytes: 10 * 1024 * 1024,
};

type EntradasDoEnvio = Record<string, unknown> & { arquivos?: readonly ArquivoEnviado[] };

/** O cartão montado; `avaliar` entrega a avaliação pedida depois do que o envio já confirmou. */
export const montarEnvio = (
  envio: unknown,
  { arquivos = [], ...entradas }: EntradasDoEnvio = {},
) => {
  const fixture = TestBed.createComponent(EnvioDoDocumentoComponent);
  const doEnvio = envio as EnvioDeDocumentos;
  for (const [nome, valor] of Object.entries({ ...ENTRADAS_PADRAO, envio, ...entradas }))
    fixture.componentRef.setInput(nome, valor);
  const avaliacao = signal<AvaliacaoDosArquivos>({ arquivos });
  acompanharOsArquivos(fixture, doEnvio, avaliacao);
  fixture.detectChanges();
  const avaliar = (novos: readonly ArquivoEnviado[]): void =>
    avaliacao.set({ arquivos: novos, consideradas: doEnvio.alteracoes() });
  return { fixture, tela: fixture.nativeElement as HTMLElement, avaliar };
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
    alteracoes.update((atual) => new Map(atual).set(id, { tipo: 'RETIRADO' }));
    return { ok: true };
  });
}

/** Todo arquivo que o teste põe no envio conta como confirmado, até o teste o retirar. */
function alteracoesDe(arquivos: WritableSignal<readonly ArquivoEnviado[]>) {
  return linkedSignal<readonly ArquivoEnviado[], AlteracoesDosArquivos>({
    source: arquivos,
    computation: (lista, anterior) => registrandoOsNovos(lista, new Map(anterior?.value)),
  });
}

/** O arquivo já registrado mantém o registro que tem: só a confirmação nova cria um. */
function registrandoOsNovos(
  lista: readonly ArquivoEnviado[],
  registros: Map<string, AlteracaoDoArquivo>,
): AlteracoesDosArquivos {
  for (const { arquivoId } of lista) {
    if (!registros.has(arquivoId)) registros.set(arquivoId, { tipo: 'CONFIRMADO' });
  }
  return registros;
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
  avaliar!: (arquivos: readonly ArquivoEnviado[]) => void;

  montar(entradas: Record<string, unknown> = {}): HTMLElement {
    const resultado = montarEnvio(this.envio, entradas);
    this.fixture = resultado.fixture;
    this.avaliar = resultado.avaliar;
    return resultado.tela;
  }

  escolher(...arquivos: File[]): Promise<void> {
    return escolherArquivos(this.fixture, ...arquivos);
  }
}
