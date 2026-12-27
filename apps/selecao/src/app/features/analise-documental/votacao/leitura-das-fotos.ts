import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { ProblemI18nService, isApiOk, type ProblemDetails } from '@uniplus/shared-core/http';
import { CadastrosDaBancaApi, FormaDeEntregaDoArquivoCodigo } from '@uniplus/shared-data/selecao';
import { firstValueFrom } from 'rxjs';

import { ehRecusaSoDaAcao } from '../../../acesso/recusa-de-acesso';
import type { RetiradaDoCadastro } from '../cadastro/cadastro-retirado.component';
import { LeituraDoCadastro, type CadastroAAbrir } from '../cadastro/leitura-do-cadastro';
import { textoDaRecusaDoArquivo } from '../../comum-das-bancas/recusa-do-arquivo';
import { retiradaPeloArquivo } from '../cadastro/recusa-do-arquivo';
import type { FotoEnviada } from './fotos-enviadas';

export type ConteudoDaFoto =
  | { readonly estado: 'carregando' }
  | { readonly estado: 'pronta'; readonly endereco: string }
  | { readonly estado: 'falhou'; readonly mensagem: string };

interface RespostaDaFoto {
  readonly conteudo: ConteudoDaFoto;
  /** Perdido o acesso ao cadastro, o que o tira da tela. */
  readonly retirada?: RetiradaDoCadastro | null;
  readonly negada?: boolean;
}

const NAO_CARREGOU = 'Não foi possível carregar esta foto.';
const NAO_LIDA: RespostaDaFoto = { conteudo: { estado: 'falhou', mensagem: NAO_CARREGOU } };

/**
 * O conteúdo das fotos, só na memória de quem as mostra. Cada leitura pede o acesso pela rota dos
 * arquivos do cadastro, que o registra.
 */
@Injectable()
export class LeituraDasFotos {
  private readonly api = inject(CadastrosDaBancaApi);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly leitura = inject(LeituraDoCadastro);
  private readonly conteudos = signal<ReadonlyMap<string, ConteudoDaFoto>>(new Map());
  private descartada = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => (this.descartada = true));
  }

  de(arquivoId: string): ConteudoDaFoto | undefined {
    return this.conteudos().get(arquivoId);
  }

  /** O conteúdo de foto que saiu do cadastro não fica na memória. */
  manterSomente(arquivoIds: readonly string[]): void {
    const manter = new Set(arquivoIds);
    this.conteudos.update((atuais) =>
      [...atuais.keys()].every((arquivoId) => manter.has(arquivoId))
        ? atuais
        : new Map([...atuais].filter(([arquivoId]) => manter.has(arquivoId))),
    );
  }

  async ler(cadastro: CadastroAAbrir, foto: FotoEnviada): Promise<void> {
    this.guardar(foto.arquivoId, { estado: 'carregando' });
    const { conteudo, retirada, negada } = await this.pedir(cadastro, foto);
    if (!this.aindaVale(cadastro)) return;
    if (retirada) this.leitura.retirar(retirada);
    if (negada) void this.leitura.conferirAcesso();
    // A foto que saiu do cadastro durante a leitura não volta para a memória.
    if (this.de(foto.arquivoId)) this.guardar(foto.arquivoId, conteudo);
  }

  /** O conteúdo chegou, mas o navegador não o mostra como imagem. */
  naoAbriu(arquivoId: string): void {
    this.guardar(arquivoId, { estado: 'falhou', mensagem: NAO_CARREGOU });
  }

  private guardar(arquivoId: string, conteudo: ConteudoDaFoto): void {
    this.conteudos.update((atuais) => new Map(atuais).set(arquivoId, conteudo));
  }

  /** A resposta que chega depois de o cadastro sair da tela não mexe no que está nela. */
  private aindaVale(cadastro: CadastroAAbrir): boolean {
    return !this.descartada && this.leitura.emTela() === cadastro;
  }

  private async pedir(cadastro: CadastroAAbrir, foto: FotoEnviada): Promise<RespostaDaFoto> {
    const { local, avaliacaoId } = cadastro;
    const forma = FormaDeEntregaDoArquivoCodigo.PARA_VER;
    const pedido = { avaliacaoId, arquivoId: foto.arquivoId, forma };
    try {
      const acesso = await firstValueFrom(this.api.obterAcessoAoArquivo(local, pedido));
      if (!isApiOk(acesso)) return this.recusada(acesso.problem);
      if (!this.aindaVale(cadastro)) return NAO_LIDA;
      const endereco = await lerNaMemoria(acesso.data.url, foto.tipo);
      return { conteudo: { estado: 'pronta', endereco } };
    } catch {
      return NAO_LIDA;
    }
  }

  private recusada(problema: ProblemDetails): RespostaDaFoto {
    const { mensagem } = textoDaRecusaDoArquivo(problema, this.problemI18n);
    const retirada = retiradaPeloArquivo(problema);
    const negada = ehRecusaSoDaAcao(problema);
    return { conteudo: { estado: 'falhou', mensagem }, retirada, negada };
  }
}

/** O pedido não passa pelo cache do navegador, e o conteúdo não vira arquivo nem endereço salvo. */
async function lerNaMemoria(url: string, tipo: string): Promise<string> {
  const resposta = await fetch(url, {
    cache: 'no-store',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
  });
  if (!resposta.ok) throw new Error(NAO_CARREGOU);
  return comoEndereco(new Blob([await resposta.arrayBuffer()], { type: tipo }));
}

function comoEndereco(conteudo: Blob): Promise<string> {
  return new Promise((resolver, recusar) => {
    const leitor = new FileReader();
    leitor.onload = () => resolver(String(leitor.result));
    leitor.onerror = () => recusar(leitor.error);
    leitor.readAsDataURL(conteudo);
  });
}
