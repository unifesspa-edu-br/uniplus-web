import { indiceDoCiclo, problemaComCampoDeCiclo } from './recusa-de-ciclo-novo';
import { Injectable, computed, inject, linkedSignal } from '@angular/core';
import { recusasDoProblema, type ProblemDetails } from '@uniplus/shared-core/http';
import type { PedidoDeRetificacao } from '@uniplus/shared-data/selecao';
import { ArquivosDaRetificacao } from './arquivos-da-retificacao';
import { AtoDaRetificacaoEmEdicao } from './ato-da-retificacao-em-edicao';
import { CatalogoDeDocumentos } from '../wizard/passos/cronograma/catalogos/catalogo-de-documentos.service';
import { dadosDoCampo } from './campos-da-retificacao';
import type { FaltaDoCampo } from './falta-do-campo';
import { EnvioDaRetificacao } from './envio-da-retificacao.service';
import {
  CiclosNovosDaRetificacao,
  identidadeDoCiclo,
  identificadorDoCiclo,
} from './ciclos-novos-da-retificacao';
import { RetificacaoEmEdicao } from './retificacao-em-edicao';
import { ConversaoDasExigenciasNovas } from './exigencias/conversao-das-exigencias-novas.service';
import {
  recusasDasBancasNoDocumento,
  recusasDasBancasRetiradas,
} from './bancas/recusas-das-bancas-no-documento';
import { recusasPorExigencia } from './exigencias/recusas-por-exigencia';
import { recusasDaEtapaRetirada } from './recusas-da-etapa-de-conferencia';
import { recusaSegura } from './recusa-segura';
import {
  recusasDosItensDeConferencia,
  recusasDosItensRetirados,
} from './bancas/recusas-dos-itens-de-conferencia';

@Injectable()
export class PublicacaoDaRetificacao {
  readonly edicao = inject(RetificacaoEmEdicao);
  private readonly catalogo = inject(CatalogoDeDocumentos);
  readonly conversao = inject(ConversaoDasExigenciasNovas);
  readonly ato = inject(AtoDaRetificacaoEmEdicao);
  readonly arquivos = inject(ArquivosDaRetificacao);
  readonly envio = inject(EnvioDaRetificacao);
  readonly ciclos = inject(CiclosNovosDaRetificacao);
  readonly faltas = computed<readonly FaltaDoCampo[]>(() => [
    ...this.edicao.faltasDasDatas(),
    ...this.conversao.faltas(),
    ...this.ato.faltas(),
    ...this.arquivos.faltas(),
  ]);
  readonly recusas = linkedSignal(() => {
    const estado = this.envio.estado();
    return temProblema(estado)
      ? recusasDoProblema(problemaComCampoDeCiclo(estado.problema)).deCampo
      : [];
  });
  readonly alteracoes = this.edicao.alteracoes;
  readonly recusasDasExigencias = computed(() =>
    recusasPorExigencia(this.recusas(), this.envio.documentoEnviado(), this.tituloDaFalha()),
  );
  readonly recusasDasBancas = computed(() =>
    recusasDasBancasNoDocumento(
      this.recusas(),
      this.envio.documentoEnviado(),
      this.tituloDaFalha(),
    ),
  );
  readonly recusasDosItens = computed(() =>
    recusasDosItensDeConferencia(
      this.recusas(),
      this.envio.documentoEnviado(),
      this.tituloDaFalha(),
    ),
  );
  readonly recusasDasEtapasRetiradas = computed(() =>
    recusasDaEtapaRetirada(
      this.recusas(),
      this.envio.documentoEnviado(),
      this.edicao.documento(),
    ).map((recusa) => recusaSegura(recusa, this.tituloDaFalha())),
  );
  readonly recusasDasBancasRetiradas = computed(() =>
    [
      ...recusasDasBancasRetiradas(this.recusasDasBancas(), this.edicao.documento()),
      ...recusasDosItensRetirados(this.recusasDosItens(), this.edicao.documento()),
    ]
      .filter(
        (recusa, indice, todas) =>
          todas.findIndex((outra) => outra.ordem === recusa.ordem) === indice,
      )
      .sort((primeira, segunda) => primeira.ordem - segunda.ordem),
  );
  private readonly tituloDaFalha = computed(() => {
    const estado = this.envio.estado();
    return temProblema(estado) ? estado.problema.title : '';
  });
  readonly documentoDasRecusas = computed(
    () => this.envio.documentoEnviado() ?? this.edicao.documento(),
  );
  readonly dadosDoCampo = (campo: string) =>
    dadosDoCampo(campo, this.documentoDasRecusas(), this.arquivos, {
      tipos: this.catalogo.tiposDocumento(),
      contexto: this.edicao.contextoDoNomeDasExigencias(),
    });
  readonly nomeDoCampo = (campo: string): string | null => this.dadosDoCampo(campo)?.nome ?? null;
  pedido(): PedidoDeRetificacao | null {
    const configuracao = this.edicao.documento();
    const documentoEditalId = this.arquivos.documentoEditalId();
    if (!configuracao || !documentoEditalId) return null;
    const anexos = this.arquivos.anexos();
    const ciclosNovos = this.ciclos.marcados().map(({ rotulo: _rotulo, ...ciclo }) => ciclo);
    return {
      configuracao,
      ...this.ato.declaracao(),
      documentoEditalId,
      ...(anexos === undefined ? {} : { anexos }),
      ...(ciclosNovos.length ? { ciclosNovos } : {}),
    };
  }
  cicloDaRecusa(campo: string): string | null {
    const indice = indiceDoCiclo(campo);
    const estado = this.envio.estado();
    if (indice === null || !temProblemaDaPublicacao(estado)) return null;
    const ciclo = estado.pedido.ciclosNovos?.[indice];
    return ciclo ? identidadeDoCiclo(ciclo) : null;
  }
  destinoDoCiclo(campo: string): string | null {
    const identidade = this.cicloDaRecusa(campo);
    const item = this.ciclos.disponiveis().find((ciclo) => identidadeDoCiclo(ciclo) === identidade);
    return item ? identificadorDoCiclo(item) : null;
  }
  limpar(): void {
    this.recusas.set([]);
    this.ciclos.limpar();
    this.ato.limpar();
    this.arquivos.limpar();
  }
  reiniciar(): void {
    this.limpar();
    this.envio.reiniciar();
  }
}

function temProblemaDaPublicacao(
  estado: ReturnType<EnvioDaRetificacao['estado']>,
): estado is Extract<
  ReturnType<EnvioDaRetificacao['estado']>,
  { estado: 'recusado' | 'versaoMudou' }
> {
  return estado.estado === 'recusado' || estado.estado === 'versaoMudou';
}

function temProblema(
  estado: ReturnType<EnvioDaRetificacao['estado']>,
): estado is Extract<ReturnType<EnvioDaRetificacao['estado']>, { problema: ProblemDetails }> {
  return temProblemaDaPublicacao(estado) || estado.estado === 'naoConfirmado';
}
