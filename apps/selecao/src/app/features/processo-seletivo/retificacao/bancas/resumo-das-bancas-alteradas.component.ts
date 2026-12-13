import { ChangeDetectionStrategy, Component, computed, inject, output } from '@angular/core';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { LeituraDaVersaoVigente } from '../leitura-da-versao-vigente.service';
import { faseEmConsulta } from '../consulta-da-fase';
import { dataLegivelDaRetificacao } from '../data-legivel-da-retificacao';
import { CatalogoDeBancas } from '../../wizard/passos/cronograma/catalogos/catalogo-de-bancas.service';
import {
  diferencasDasBancas,
  type CampoAlterado,
  type DiferencaDasBancas,
} from './diferencas-das-bancas';

const NOMES: Record<string, string> = {
  formaDaSessao: 'forma da sessão',
  dataDeLiberacao: 'liberação da declaração',
  tipoBancaCodigo: 'tipo da banca',
  formaDeAberturaDoRecurso: 'abertura do recurso',
  divisao: 'divisão de votos',
  consequenciaDaAusencia: 'consequência da ausência',
  limiteDeCadastrosPorAvaliador: 'limite de cadastros por avaliador',
  formaDeAtribuicaoAosAvaliadores: 'forma de atribuição aos avaliadores',
  modalidadesDaConvocacao: 'modalidades da convocação',
  modo: 'modo de deliberação',
  integrantes: 'número de titulares',
  faixaDeIntegrantes: 'faixa de integrantes',
  temVicePresidente: 'vice-presidente',
  suplentes: 'suplentes',
  quorum: 'mínimo de votos',
  criterio: 'critério de votação',
  desempate: 'desempate',
  encerramento: 'encerramento da votação',
  semUnanimidade: 'resultado sem unanimidade',
  prazoValor: 'prazo de interposição',
  prazoUnidade: 'unidade do prazo',
  admiteInstanciaSuperior: 'instância superior',
  efeitoSuspensivo: 'efeito suspensivo',
  quemPodeRecorrer: 'quem pode recorrer',
  formularioCodigo: 'formulário',
  guardaDaVaga: 'guarda da vaga',
  prazoSegundaInstanciaValor: 'prazo da segunda instância',
  prazoSegundaInstanciaUnidade: 'unidade do prazo da segunda instância',
};

@Component({
  selector: 'sel-resumo-das-bancas-alteradas',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      .ligacao {
        background: none;
        border: 0;
        color: var(--text-link);
        cursor: pointer;
        font: inherit;
        padding: 0;
        text-align: left;
        text-decoration: underline;
      }
    `,
  ],
  template: `
    @if (itens().length) {
      <section aria-label="Bancas e recurso alterados" aria-live="polite">
        <p><strong>Bancas e recurso alterados</strong></p>
        <ul class="u-list">
          @for (item of itens(); track $index) {
            <li>
              <button type="button" class="ligacao" (click)="selecionado.emit(item)">
                {{ descricao(item, nomeDaBanca(item)) }}
              </button>
            </li>
          }
        </ul>
      </section>
    }
  `,
})
export class ResumoDasBancasAlteradasComponent {
  private readonly edicao = inject(RetificacaoEmEdicao);
  private readonly andamento = inject(LeituraDaVersaoVigente, { optional: true });
  private readonly catalogo = inject(CatalogoDeBancas, { optional: true });
  readonly selecionado = output<DiferencaDasBancas>();
  protected readonly itens = computed(() => {
    const base = this.edicao.base();
    const documento = this.edicao.documento();
    if (!base || !documento) return [];
    return diferencasDasBancas(base.documento, documento).filter(
      (item) => !faseEmConsulta(this.andamento, item.parte.faseChave),
    );
  });
  protected readonly descricao = descricao;
  protected nomeDaBanca(item: DiferencaDasBancas): string {
    const banca = item.banca;
    const tipo = this.catalogo
      ?.bancas()
      .find((opcao) => opcao.codigo.codigo === banca?.tipoBancaCodigo);
    return tipo?.codigo.rotulo ?? banca?.tipoBancaNome ?? valor(banca?.tipoBancaCodigo);
  }
}

function descricao(item: DiferencaDasBancas, nome: string): string {
  if (item.descricao) return item.descricao;
  const lugar = `${item.parte.tipo} ${item.parte.nome}`;
  if (item.estado === 'publicacao')
    return `Publicação ${(item.posicaoDoRecurso ?? 0) + 1}, ${lugar}: bancas responsáveis alteradas`;
  if (item.estado === 'divisao') return `Divisão de votos, ${lugar}: ${campos(item.campos)}`;
  if (item.estado === 'recurso') return `Recurso, ${lugar}: ${campos(item.campos)}`;
  const banca = nome.toLocaleLowerCase('pt-BR').startsWith('banca') ? nome : `Banca ${nome}`;
  if (item.estado === 'incluida') return `${banca}, ${lugar}: incluída`;
  if (item.estado === 'retirada') return `${banca}, ${lugar}: retirada`;
  return `${banca}, ${lugar}: alterada: ${campos(item.campos)}`;
}

function campos(alteracoes: readonly CampoAlterado[]): string {
  return alteracoes
    .map(
      (item) =>
        `${NOMES[item.campo]} de ${valorDoCampo(item.campo, item.antes)} para ${valorDoCampo(item.campo, item.depois)}`,
    )
    .join('; ');
}

function valorDoCampo(campo: string, item: unknown): string {
  if (campo === 'dataDeLiberacao')
    return dataLegivelDaRetificacao(typeof item === 'string' ? item : undefined);
  if (campo === 'formaDaSessao') return typeof item === 'string' ? item : 'não definida';
  return valor(item);
}

function valor(item: unknown): string {
  if (item == null || item === '') return 'não informado';
  if (typeof item === 'boolean') return item ? 'sim' : 'não';
  if (Array.isArray(item)) return item.length ? item.map(valor).join(', ') : 'todas';
  if (typeof item === 'object' && 'minimo' in item && 'maximo' in item)
    return `${String(item.minimo)} a ${String(item.maximo)}`;
  return String(item).replaceAll('_', ' ').toLocaleLowerCase('pt-BR');
}
