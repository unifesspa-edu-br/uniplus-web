import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  untracked,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import {
  ofertasEmOrdem,
  type InscricaoDoProcessoDto,
  type OfertaExibida,
} from '@uniplus/shared-data/selecao';
import { varianteDaSituacaoDaInscricao } from '@uniplus/shared-inscricao/situacao-da-inscricao';
import {
  acompanharLeitura,
  AlertComponent,
  DEFAULT_PAGE_SIZE_OPTIONS,
  EmptyStateComponent,
  FalhaDeLeituraComponent,
  IconButtonComponent,
  IndicadorDaLeituraDirective,
  ListFooterComponent,
  SpinnerComponent,
  TagComponent,
} from '@uniplus/shared-ui/components';
import { DateBrPipe } from '@uniplus/shared-ui/pipes';

import { PERMISSOES_DAS_INSCRICOES_DO_PROCESSO } from '../../acesso/permissoes-das-telas';
import { OfertasEscolhidasComponent } from './ofertas-escolhidas.component';
import { InscricoesDoProcesso } from './inscricoes-do-processo.service';

/** Uma linha pronta para a tabela: cada campo é o que a API devolveu, ou `null` quando ela o omitiu. */
interface LinhaDaInscricao {
  readonly id: string;
  readonly numero: string | null;
  readonly nome: string | null;
  readonly cpf: string | null;
  /** `null` quando a API omitiu as ofertas da linha. */
  readonly ofertas: readonly OfertaExibida[] | null;
  readonly situacao: NonNullable<InscricaoDoProcessoDto['situacao']> | null;
  readonly enviadaEm: string | null;
  readonly nomeDoLink: string;
}

/**
 * O nome do link: o número da inscrição. Sem ele, a posição na página distingue as linhas (WCAG
 * 2.4.4), junto do que a linha mostra (nome, curso).
 */
function nomeDoLink(linha: Omit<LinhaDaInscricao, 'nomeDoLink'>, posicao: number): string {
  if (linha.numero !== null) return `Abrir inscrição ${linha.numero}`;
  const naPagina = `${posicao}ª da página`;
  const visiveis = [linha.nome, linha.ofertas?.[0]?.nome ?? null].filter((v) => v !== null);
  if (visiveis.length > 0) return `Abrir inscrição ${naPagina}, ${visiveis.join(', ')}`;
  return `Abrir inscrição ${naPagina}`;
}

/** Se a conta pode ver a lista: `verificando` enquanto as permissões carregam. */
type AcessoALista = 'verificando' | 'negado' | 'concedido';

/**
 * As inscrições enviadas do processo seletivo, para quem as opera, no conteúdo da aba Inscrições
 * do acompanhamento: o cabeçalho, a trilha e o retorno são da página que a contém.
 *
 * Só consulta com a permissão de consultar inscrições; a API ainda decide por processo e unidade, e
 * a recusa dela (403) é dita como acesso negado. Mostra só o que a API devolve em cada linha: a
 * visibilidade de cada campo é decisão dela, e a tela não a deduz de permissão. Campo omitido fica
 * vazio, sem marca; a coluna que nenhuma linha da página traz não aparece.
 */
@Component({
  selector: 'sel-inscricoes-do-processo',
  standalone: true,
  imports: [
    NgTemplateOutlet,
    AlertComponent,
    DateBrPipe,
    EmptyStateComponent,
    FalhaDeLeituraComponent,
    IconButtonComponent,
    IndicadorDaLeituraDirective,
    ListFooterComponent,
    OfertasEscolhidasComponent,
    SpinnerComponent,
    TagComponent,
  ],
  providers: [InscricoesDoProcesso],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './inscricoes-do-processo.component.html',
  styleUrl: './inscricoes-do-processo.component.css',
})
export class InscricoesDoProcessoComponent {
  readonly processoId = input.required<string>();

  private readonly permissoes = inject(PermissoesService);
  protected readonly inscricoes = inject(InscricoesDoProcesso);
  protected readonly opcoesLimite = DEFAULT_PAGE_SIZE_OPTIONS;

  protected readonly leitura = acompanharLeitura({
    falha: computed(() => {
      const situacao = this.inscricoes.situacao();
      return situacao.estado === 'falha' ? situacao.mensagem : null;
    }),
    pendente: this.inscricoes.carregando,
    recarregar: () => this.inscricoes.tentarNovamente(),
    destino: () => document.getElementById('insc-page-titulo'),
    recusada: computed(() => {
      const estado = this.inscricoes.situacao().estado;
      return estado === 'nao-encontrado' || estado === 'acesso-negado';
    }),
  });

  /** A permissão de consultar abre a consulta; sem ela (ou sem a lista das permissões) nada é pedido. */
  private readonly permitida = computed(
    () =>
      this.permissoes.estado() === 'carregada' &&
      this.permissoes.temAlguma(...PERMISSOES_DAS_INSCRICOES_DO_PROCESSO),
  );

  protected readonly acesso = computed<AcessoALista>(() => {
    const estado = this.permissoes.estado();
    if (estado === 'pendente' || estado === 'carregando') return 'verificando';
    const recusada = this.inscricoes.situacao().estado === 'acesso-negado';
    return this.permitida() && !recusada ? 'concedido' : 'negado';
  });

  protected readonly varianteDaSituacaoDaInscricao = varianteDaSituacaoDaInscricao;

  protected readonly linhas = computed<readonly LinhaDaInscricao[]>(() =>
    this.inscricoes.inscricoes().map((inscricao, indice) => this.linha(inscricao, indice)),
  );

  /** A coluna que nenhuma linha da página traz não aparece: a omissão é por classe de dado. */
  protected readonly colunas = computed(() => {
    const linhas = this.linhas();
    const traz = (campo: keyof LinhaDaInscricao): boolean =>
      linhas.some((linha) => linha[campo] !== null);
    return {
      numero: traz('numero'),
      nome: traz('nome'),
      cpf: traz('cpf'),
      ofertas: traz('ofertas'),
      situacao: traz('situacao'),
      envio: traz('enviadaEm'),
    };
  });

  constructor() {
    effect(() => {
      const permitida = this.permitida();
      const id = this.processoId();
      untracked(() => (permitida ? this.inscricoes.abrir(id) : this.inscricoes.descartar()));
    });
  }

  private linha(inscricao: InscricaoDoProcessoDto, indice: number): LinhaDaInscricao {
    const campos = {
      id: inscricao.id,
      numero: inscricao.numeroInscricao ?? null,
      nome: inscricao.nome?.valor ?? null,
      cpf: inscricao.cpf?.valor ?? null,
      ofertas: inscricao.ofertas?.length ? ofertasEmOrdem(inscricao.ofertas) : null,
      situacao: inscricao.situacao ?? null,
      enviadaEm: inscricao.enviadaEm ?? null,
    };
    return {
      ...campos,
      nomeDoLink: nomeDoLink(campos, indice + 1),
    };
  }

  protected aoTrocarLimite(valor: number | null): void {
    if (valor !== null) this.inscricoes.trocarLimite(valor);
  }
}
