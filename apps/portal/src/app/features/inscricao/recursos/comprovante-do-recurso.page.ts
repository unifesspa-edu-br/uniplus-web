import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom, map, of } from 'rxjs';
import { RecursosDaInscricaoApi } from '@uniplus/shared-data/selecao';
import { baixarPeloAcesso, MENSAGEM_SEM_RESPOSTA, type ApiResult } from '@uniplus/shared-core/http';
import {
  CodigoDoComprovanteComponent,
  SecoesDoComprovanteComponent,
  TermosDoComprovanteComponent,
} from '@uniplus/shared-inscricao/comprovante';
import {
  AlertComponent,
  DadoDirective,
  DocumentoComponent,
  FalhaDeLeituraComponent,
  ListaDeDadosComponent,
  SecaoDeDocumentoComponent,
} from '@uniplus/shared-ui/components';
import { caminhoDaVersao, caminhoDosRecursos } from './caminhos-do-recurso';
import { desfechoDe } from './carga-do-recurso';
import { lerNaPagina } from './leitura-da-pagina';
import { ReciboDoRecursoComponent } from './recibo-do-recurso.component';
import { instanteEmBelem } from '../instante-em-belem';

function desfechoDaConsulta<T>(resultado: ApiResult<T>) {
  const desfecho = desfechoDe(resultado);
  if (desfecho.ok) return desfecho;
  const mensagem =
    !resultado.ok && resultado.problem.code === 'uniplus.selecao.recurso.versao_nao_encontrada'
      ? 'Não encontramos esta versão do recurso.'
      : desfecho.falha.definitiva
        ? desfecho.falha.mensagem
        : MENSAGEM_SEM_RESPOSTA;
  return {
    ok: false as const,
    falha: { ...desfecho.falha, mensagem },
  };
}

@Component({
  selector: 'ptl-comprovante-do-recurso-page',
  imports: [
    AlertComponent,
    CodigoDoComprovanteComponent,
    DadoDirective,
    DocumentoComponent,
    FalhaDeLeituraComponent,
    ListaDeDadosComponent,
    ReciboDoRecursoComponent,
    RouterLink,
    SecaoDeDocumentoComponent,
    SecoesDoComprovanteComponent,
    TermosDoComprovanteComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './comprovante-do-recurso.page.html',
})
export class ComprovanteDoRecursoPage {
  private readonly api = inject(RecursosDaInscricaoApi);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly documento = viewChild.required(DocumentoComponent);
  readonly processoId = input.required<string>();
  readonly prazoId = input.required<string>();
  readonly numero = input.required<string>();
  private readonly identificacao = computed(() => ({
    processoSeletivoId: this.processoId(),
    prazoDeRecursoId: this.prazoId(),
  }));
  protected readonly voltar = computed(() => caminhoDosRecursos(this.processoId()));
  protected readonly falhaAoBaixar = signal(false);
  private readonly arquivosEmDownload = new Set<string>();
  private readonly registroDoComprovante = computed(
    () => `${this.processoId()}|${this.prazoId()}|${this.numero()}`,
  );
  private readonly registroDasVersoes = computed(() => `${this.processoId()}|${this.prazoId()}`);
  protected readonly leitura = lerNaPagina({
    parametros: () => ({ identificacao: this.identificacao(), numero: this.numero() }),
    ler: ({ identificacao, numero }) => {
      const versao = Number(numero);
      if (!/^[1-9]\d*$/.test(numero) || !Number.isSafeInteger(versao))
        return of({
          ok: false as const,
          falha: { mensagem: 'Não encontramos este comprovante.', definitiva: true },
        });
      return this.api.obterComprovante(identificacao, versao).pipe(map(desfechoDaConsulta));
    },
    registro: this.registroDoComprovante,
    destino: () => this.host.nativeElement.querySelector('h1'),
  });
  protected readonly leituraDasVersoes = lerNaPagina({
    parametros: this.identificacao,
    ler: (identificacao) => this.api.listarVersoes(identificacao).pipe(map(desfechoDaConsulta)),
    registro: this.registroDasVersoes,
    destino: () => this.host.nativeElement.querySelector('h2'),
  });
  protected readonly versoes = computed(() =>
    (this.leituraDasVersoes.dado() ?? []).map((item) => ({
      ...item,
      data: instanteEmBelem(item.apresentadaEm),
      caminho: caminhoDaVersao(this.identificacao(), item.versao),
    })),
  );
  protected imprimir(): void {
    this.documento().imprimir();
  }

  protected async baixar(arquivoId: string): Promise<void> {
    if (this.arquivosEmDownload.has(arquivoId)) return;
    this.arquivosEmDownload.add(arquivoId);
    this.falhaAoBaixar.set(false);
    try {
      const resultado = await baixarPeloAcesso(() =>
        firstValueFrom(this.api.obterAcessoAoArquivo(this.identificacao(), arquivoId)),
      );
      this.falhaAoBaixar.set(resultado.situacao !== 'iniciado');
    } catch {
      this.falhaAoBaixar.set(true);
    } finally {
      this.arquivosEmDownload.delete(arquivoId);
    }
  }
}
