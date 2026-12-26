import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import {
  AlertComponent,
  DialogComponent,
  IndisponivelPeloMotivoDirective,
  SpinnerComponent,
  ValorEmConsultaComponent,
} from '@uniplus/shared-ui/components';

import { LeituraDoCadastro } from '../cadastro/leitura-do-cadastro';
import { fotosEnviadas, type FotoEnviada } from './fotos-enviadas';
import { LeituraDasFotos, type ConteudoDaFoto } from './leitura-das-fotos';

const CARREGANDO: ConteudoDaFoto = { estado: 'carregando' };

/** Quem é a pessoa do parecer e as fotos dela, para não trocar pessoas de mesmo nome. */
@Component({
  selector: 'sel-fotos-do-parecer',
  standalone: true,
  imports: [
    AlertComponent,
    DialogComponent,
    IndisponivelPeloMotivoDirective,
    SpinnerComponent,
    ValorEmConsultaComponent,
  ],
  providers: [LeituraDasFotos],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[hidden]': 'fotos().length === 0' },
  templateUrl: './fotos-do-parecer.component.html',
  styles: `
    .sel-foto {
      display: block;
      inline-size: 100%;
      padding: 0;
      border: 0;
      background: none;
      cursor: zoom-in;
    }

    img {
      display: block;
      max-inline-size: 100%;
      block-size: auto;
    }
  `,
})
export class FotosDoParecerComponent {
  private readonly leitura = inject(LeituraDoCadastro);
  /** Sem confirmar o acesso, a foto ampliada cobriria o aviso e a nova tentativa. */
  protected readonly esperaOAcesso = this.leitura.acessoNaoConfirmado;
  protected readonly conteudos = inject(LeituraDasFotos);
  protected readonly cadastro = this.leitura.cadastro;
  protected readonly fotos = computed(() => {
    const emTela = this.cadastro();
    return emTela ? fotosEnviadas(emTela) : [];
  });
  /** Cada foto com o que dizer dela e o que já se tem do conteúdo. */
  protected readonly linhas = computed(() =>
    this.fotos().map((foto, indice) => ({
      foto,
      descricao: this.descricao(indice),
      conteudo: this.conteudos.de(foto.arquivoId) ?? CARREGANDO,
    })),
  );
  private readonly escolhida = signal<string | null>(null);
  protected readonly ampliada = computed(() => {
    const linha = this.linhas().find(({ foto }) => foto.arquivoId === this.escolhida());
    if (linha?.conteudo.estado !== 'pronta') return null;
    return { endereco: linha.conteudo.endereco, descricao: linha.descricao };
  });

  constructor() {
    effect(() => {
      const fotos = this.fotos();
      untracked(() => {
        this.conteudos.manterSomente(fotos.map((foto) => foto.arquivoId));
        fotos.filter((foto) => !this.conteudos.de(foto.arquivoId)).forEach(this.ler);
      });
    });
    effect(() => {
      if (this.esperaOAcesso()) this.escolhida.set(null);
    });
  }

  protected ampliar(foto: FotoEnviada): void {
    if (!this.esperaOAcesso()) this.escolhida.set(foto.arquivoId);
  }

  protected aoMudarAmpliacao(aberta: boolean): void {
    if (!aberta) this.escolhida.set(null);
  }

  /** Diz de quem é e qual das fotos é, sem descrever a pessoa. */
  private descricao(indice: number): string {
    const emTela = this.cadastro();
    const dono = emTela?.nome ?? `inscrição ${emTela?.numeroInscricao}`;
    const qual = `Foto ${indice + 1} de ${this.fotos().length}`;
    return `${qual}, enviada por ${dono}: ${this.fotos()[indice]?.documento}`;
  }

  /** O foco fica na foto, porque o aviso de falha, com o botão, sai da tela. */
  protected tentarDeNovo(linha: HTMLElement, foto: FotoEnviada): void {
    linha.focus();
    this.ler(foto);
  }

  private readonly ler = (foto: FotoEnviada): void => {
    const emTela = this.leitura.emTela();
    if (emTela) void this.conteudos.ler(emTela, foto);
  };
}
