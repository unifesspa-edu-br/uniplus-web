import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { coletarPaginas, type RecusaDoProblema } from '@uniplus/shared-core/http';
import { TiposAtoApi, type TipoAtoPublicadoDto } from '@uniplus/shared-data/publicacoes';
import {
  acompanharLeitura,
  FalhaDeLeituraComponent,
  RecusaDoCampoComponent,
} from '@uniplus/shared-ui/components';
import { LeituraDeCatalogo } from '../wizard/passos/cronograma/catalogos/leitura-de-catalogo';
import { excessoDeComprimento } from '../wizard/passos/revisao/comando-de-publicacao';
import { rotuloDoTipoDeAto } from '../wizard/passos/revisao/itens-do-ato';
import {
  AtoDaRetificacaoEmEdicao,
  excessoDoMotivo,
  LIMITE_DO_MOTIVO,
} from './ato-da-retificacao-em-edicao';

type Campo =
  | 'motivo'
  | 'numero'
  | 'tipoAtoCodigo'
  | 'orgao'
  | 'serie'
  | 'ano'
  | 'dataDoAto'
  | 'assinante';

@Component({
  selector: 'sel-motivo-e-ato-da-retificacao',
  standalone: true,
  imports: [FalhaDeLeituraComponent, RecusaDoCampoComponent],
  templateUrl: './motivo-e-ato-da-retificacao.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MotivoEAtoDaRetificacaoComponent {
  readonly recusas = input<readonly RecusaDoProblema[]>([]);
  readonly mostrarFaltas = input(false);
  protected readonly limiteDoMotivo = LIMITE_DO_MOTIVO;
  protected readonly edicao = inject(AtoDaRetificacaoEmEdicao);
  private readonly api = inject(TiposAtoApi);
  protected readonly tipos = signal<readonly TipoAtoPublicadoDto[]>([]);
  protected readonly campos = [
    { nome: 'orgao', rotulo: 'Órgão', tipo: 'text' },
    { nome: 'serie', rotulo: 'Série', tipo: 'text' },
    { nome: 'ano', rotulo: 'Ano', tipo: 'text' },
    { nome: 'dataDoAto', rotulo: 'Data do ato', tipo: 'date' },
    { nome: 'assinante', rotulo: 'Assinante', tipo: 'text' },
  ] as const;
  private readonly catalogo = new LeituraDeCatalogo({
    buscar: () => coletarPaginas((cursor) => this.api.listar({ cursor })),
    aplicar: (tipos) => this.tipos.set(tipos.filter((tipo) => tipo.congelaConfiguracao)),
  });
  protected readonly leitura = acompanharLeitura({
    falha: this.catalogo.erro,
    pendente: this.catalogo.carregando,
    recarregar: () => this.catalogo.recarregar(),
    destino: () => document.getElementById('retificacao-tipoAtoCodigo'),
  });

  constructor() {
    this.catalogo.carregar();
  }

  protected nomeDoCampo(campo: Campo): string {
    return campo === 'motivo' || campo === 'numero' ? campo : `ato.${campo}`;
  }

  protected recusasDoCampo(campo: string): readonly RecusaDoProblema[] {
    return this.recusas().filter((recusa) => recusa.campo === campo);
  }

  protected recusasDoAto(): readonly RecusaDoProblema[] {
    const campos = [
      'ato.tipoAtoCodigo',
      ...this.campos.map((campo) => this.nomeDoCampo(campo.nome)),
    ];
    return this.recusas().filter(
      (recusa) =>
        recusa.campo === 'ato' ||
        (recusa.campo.startsWith('ato.') && !campos.includes(recusa.campo)),
    );
  }

  protected faltasDoCampo(campo: Campo): readonly string[] {
    return this.edicao
      .faltas()
      .filter((falta) => falta.campo === this.nomeDoCampo(campo))
      .filter((falta) => this.mostrarFaltas() || this.excessoDoCampo(campo) === falta.mensagem)
      .map((falta) => falta.mensagem);
  }

  protected temErro(campo: Campo): boolean {
    return (
      this.faltasDoCampo(campo).length > 0 ||
      this.recusasDoCampo(this.nomeDoCampo(campo)).length > 0
    );
  }

  protected descricaoDoCampo(campo: Campo): string | null {
    const prefixo = `retificacao-${campo}`;
    const descricoes = [
      ...(campo === 'motivo' ? [`${prefixo}-contador`] : []),
      ...(this.faltasDoCampo(campo).length ? [`${prefixo}-erros`] : []),
      ...(this.recusasDoCampo(this.nomeDoCampo(campo)).length ? [`${prefixo}-recusas`] : []),
    ];
    return descricoes.length ? descricoes.join(' ') : null;
  }

  protected rotuloDoTipo(tipo: TipoAtoPublicadoDto): string {
    return rotuloDoTipoDeAto([tipo], tipo.codigo);
  }

  protected atualizar(campo: Campo, evento: Event): void {
    const elemento = evento.target as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
    this.edicao[campo].set(elemento.value);
  }

  private excessoDoCampo(campo: Campo): string | null {
    if (campo === 'motivo') return excessoDoMotivo(this.edicao.motivo());
    return excessoDeComprimento(campo, this.edicao[campo]());
  }
}
