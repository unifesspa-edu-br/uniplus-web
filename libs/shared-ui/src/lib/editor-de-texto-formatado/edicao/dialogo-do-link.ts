import { afterNextRender, signal, type Injector } from '@angular/core';
import type { AvisoDaAcao } from './aviso-da-acao';
import { enderecoPermitido, rotuloSimples } from '@uniplus/shared-ui/texto-formatado';
import type { EstadoDeEdicao } from './aplicar-comando';
import { ehRecusa, type MotivoDaRecusa } from './motivo-da-recusa';
import { mensagemDaRecusa } from './mensagem-de-recusa';
import { criarLink, selecionarConteudo } from './link-do-editor';

interface EditorDoLink {
  avisoDaAcao: AvisoDaAcao;
  textoAtual: () => string;
  excedeLimite: (tamanho: number, faixa: EstadoDeEdicao) => boolean;
  registrar: (estado: EstadoDeEdicao) => void;
  apresentar: (estado: EstadoDeEdicao) => void;
  selecionar: (estado: EstadoDeEdicao) => void;
  focarCampo: (direcao: 'forward' | 'backward' | 'none') => void;
}

export class DialogoDoLink {
  readonly dialogoLink = signal(false);
  readonly enderecoLink = signal('');
  readonly textoLink = signal('');
  readonly erroLink = signal(false);
  private selecaoDoLink?: EstadoDeEdicao;
  private direcao: 'forward' | 'backward' | 'none' = 'none';

  constructor(
    private readonly editor: EditorDoLink,
    private readonly injector: Injector,
  ) {}

  abrirLink(estado: EstadoDeEdicao, direcao: 'forward' | 'backward' | 'none'): void {
    this.selecaoDoLink = estado;
    this.direcao = direcao;
    const conteudo = selecionarConteudo(estado);
    this.enderecoLink.set('');
    this.textoLink.set(rotuloSimples(conteudo.texto.slice(conteudo.inicio, conteudo.fim)));
    this.erroLink.set(false);
    this.editor.avisoDaAcao.limpar();
    this.dialogoLink.set(true);
  }
  atualizarLink(evento: Event, endereco: boolean): void {
    this.editor.avisoDaAcao.limpar();
    const valor = (evento.target as HTMLInputElement).value;
    if (endereco) this.enderecoLink.set(valor);
    else this.textoLink.set(valor);
  }
  confirmarLink(): void {
    const endereco = this.enderecoCodificado();
    if (!enderecoPermitido(endereco)) return this.erroLink.set(true);
    const atual = this.selecaoDoLink;
    if (!atual) return;
    if (atual.texto !== this.editor.textoAtual())
      return this.informarRecusa('selecao-perdida', atual);
    const resultado = criarLink(selecionarConteudo(atual), this.textoLink(), endereco);
    if (ehRecusa(resultado)) return this.informarRecusa(resultado.recusa, atual);
    this.editor.avisoDaAcao.limpar();
    if (this.editor.excedeLimite(resultado.texto.length, atual)) return this.fecharLink(atual);
    this.editor.registrar(atual);
    this.fecharLink(resultado, true);
  }
  private informarRecusa(motivo: MotivoDaRecusa, faixa: EstadoDeEdicao): void {
    this.editor.avisoDaAcao.informar(mensagemDaRecusa(motivo, 'link'), faixa);
  }
  private enderecoCodificado(): string {
    return this.enderecoLink()
      .replace(/ /g, '%20')
      .replace(/\(/g, '%28')
      .replace(/\)/g, '%29')
      .replace(/\|/g, '%7C');
  }
  cancelarLink(): void {
    this.editor.avisoDaAcao.limpar();
    if (this.selecaoDoLink) this.fecharLink(this.selecaoDoLink);
  }
  private fecharLink(estado: EstadoDeEdicao, publicar = false): void {
    this.dialogoLink.set(false);
    this.selecaoDoLink = undefined;
    if (publicar) return queueMicrotask(() => this.editor.apresentar(estado));
    const direcao = this.direcao;
    afterNextRender(
      () => {
        this.editor.selecionar(estado);
        this.editor.focarCampo(direcao);
      },
      { injector: this.injector },
    );
  }
}
