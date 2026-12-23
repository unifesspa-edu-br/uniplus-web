import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  output,
} from '@angular/core';
import { codigoComNome } from '@uniplus/shared-utils';
import { CatalogoDasOpcoesDoRecurso } from '../../wizard/passos/cronograma/catalogos/catalogo-das-opcoes-do-recurso.service';
import { nomeDaBanca } from './nome-da-banca';
import { nomeDoCatalogo, RotulosDoCatalogo } from './rotulos-do-catalogo';
import {
  modalidadesDaBancaNoResumo,
  type ModalidadesDoProcesso,
} from './modalidades-da-banca-no-resumo';
import { modalidadesDoDocumento } from '../vagas/conjunto-do-documento';
import { NomesDoArquivo } from '../configuracao-preparada/nomes-do-arquivo.service';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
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
              @if (arquivoCompleto()) {
                {{ descricao(item) }}
              } @else {
                <button type="button" class="ligacao" (click)="selecionado.emit(item)">
                  {{ descricao(item) }}
                </button>
              }
              @for (lista of listasDeModalidades(item, nomes()); track lista.titulo) {
                <p>{{ lista.titulo }}:</p>
                <ul class="u-list">
                  @for (modalidade of lista.itens; track $index) {
                    <li class="quebra-palavra-longa">{{ modalidade }}</li>
                  }
                </ul>
              }
            </li>
          }
        </ul>
      </section>
    }
  `,
})
export class ResumoDasBancasAlteradasComponent {
  private readonly edicao = inject(RetificacaoEmEdicao);
  private readonly rotulos = inject(RotulosDoCatalogo);
  private readonly catalogo = inject(CatalogoDeBancas, { optional: true });
  private readonly opcoesDoRecurso = inject(CatalogoDasOpcoesDoRecurso, { optional: true });
  private readonly nomesDoArquivo = inject(NomesDoArquivo, { optional: true });
  readonly selecionado = output<DiferencaDasBancas>();
  /** Com a configuração de um arquivo em uso, não há campo de edição para onde levar a pessoa. */
  protected readonly arquivoCompleto = this.edicao.arquivoCompleto;
  protected readonly itens = computed(() => {
    const base = this.edicao.base();
    const documento = this.edicao.documentoParaMostrar();
    if (!base || !documento || this.esperaOsNomes()) return [];
    const diferencas = diferencasDasBancas(base.documento, documento);
    return this.edicao.arquivoCompleto() ? diferencas.filter(foraDoResumoDoArquivo) : diferencas;
  });
  /** O resumo do arquivo, na mesma página, é quem diz que os nomes estão sendo carregados. */
  private esperaOsNomes(): boolean {
    return this.edicao.arquivoCompleto() && !!this.nomesDoArquivo?.carregando();
  }
  private opcoesDoCatalogo() {
    const recurso = this.opcoesDoRecurso;
    return [
      ...(recurso?.unidadesDePrazo() ?? []),
      ...(recurso?.efeitosSuspensivos() ?? []),
      ...(recurso?.quemPodeRecorrer() ?? []),
      ...(recurso?.guardasDaVaga() ?? []),
    ];
  }

  private formularios() {
    return (this.edicao.documento()?.formularios ?? []).map((formulario) => ({
      codigo: formulario.codigo,
      rotulo: formulario.titulo ?? '',
    }));
  }

  private modalidadesPublicadas() {
    return (this.edicao.base()?.documento.distribuicaoVagas ?? []).flatMap((oferta) =>
      (oferta.modalidades ?? []).map(({ codigo, nome }) => ({ codigo, rotulo: nome ?? '' })),
    );
  }

  protected readonly nomes = this.rotulos.mapa;

  constructor() {
    effect(() => this.registrarRotulos());
  }

  private registrarRotulos(): void {
    this.rotulos.adicionar([
      ...(this.catalogo?.bancas() ?? []).map((banca) => banca.codigo),
      ...this.opcoesDoCatalogo(),
      ...this.formularios(),
      ...this.modalidadesPublicadas(),
    ]);
  }
  private readonly modalidadesDoProcesso = computed(() => {
    const [antes, depois] = [this.edicao.base()?.documento, this.edicao.documento()];
    return {
      antes: antes ? modalidadesDoDocumento(antes) : [],
      depois: depois ? modalidadesDoDocumento(depois) : [],
    };
  });
  protected descricao(item: DiferencaDasBancas): string {
    return descricao(item, this.nomeDaBanca(item), {
      nomes: this.nomes(),
      doProcesso: this.modalidadesDoProcesso(),
    });
  }
  protected readonly listasDeModalidades = listasDeModalidades;
  private nomeDaBanca(item: DiferencaDasBancas): string {
    return nomeDaBanca(item.banca, this.catalogo?.bancas() ?? [], this.nomes());
  }
}

/** Com a configuração de um arquivo em uso, as bancas que entram e saem estão no resumo do arquivo. */
function foraDoResumoDoArquivo({ estado }: DiferencaDasBancas): boolean {
  return estado !== 'incluida' && estado !== 'retirada';
}

type MapaDeNomes = ReadonlyMap<string, string>;

interface NomesEModalidades {
  readonly nomes: MapaDeNomes;
  readonly doProcesso: ModalidadesDoProcesso;
}

function descricao(item: DiferencaDasBancas, banca: string, dados: NomesEModalidades): string {
  if (item.descricao) return item.descricao;
  const lugar = `${item.parte.tipo} ${item.parte.nome}`;
  if (item.estado === 'publicacao')
    return `Publicação ${(item.posicaoDoRecurso ?? 0) + 1}, ${lugar}: bancas responsáveis alteradas`;
  if (item.estado === 'divisao')
    return `Divisão de votos, ${lugar}: ${antesEAgora(item.campos, dados.nomes)}`;
  if (item.estado === 'recurso') return `Recurso, ${lugar}: ${campos(item.campos, dados)}`;
  if (item.estado === 'incluida') return `${banca}, ${lugar}: incluída`;
  if (item.estado === 'retirada') return `${banca}, ${lugar}: retirada`;
  return `${banca}, ${lugar}: alterada: ${campos(item.campos, dados)}`;
}

function antesEAgora(alteracoes: readonly CampoAlterado[], nomes: MapaDeNomes): string {
  const texto = (item: unknown) =>
    item == null ? 'não informada' : comecandoComMinuscula(valor(item, nomes));
  return alteracoes
    .map(({ antes, depois }) => `antes ${texto(antes)}; agora, ${texto(depois)}`)
    .join('; ');
}

function comecandoComMinuscula(texto: string): string {
  return texto.charAt(0).toLocaleLowerCase('pt-BR') + texto.slice(1);
}

/** Os nomes das modalidades têm vírgula: duas ou mais saem em lista, e não no meio da frase. */
function listasDeModalidades(item: DiferencaDasBancas, nomes: MapaDeNomes) {
  const alteracao = item.campos.find(({ campo }) => campo === 'modalidadesDaConvocacao');
  return [
    { titulo: 'Modalidades atendidas antes', codigos: alteracao?.antes },
    { titulo: 'Modalidades atendidas agora', codigos: alteracao?.depois },
  ].flatMap(({ titulo, codigos }) =>
    Array.isArray(codigos) && codigos.length > 1
      ? [{ titulo, itens: codigos.map((codigo) => codigoComNome(codigo, nomes.get(codigo))) }]
      : [],
  );
}

function campos(
  alteracoes: readonly CampoAlterado[],
  { nomes, doProcesso }: NomesEModalidades,
): string {
  return alteracoes
    .map((item) => {
      if (item.campo === 'modalidadesDaConvocacao')
        return modalidadesDaBancaNoResumo(item, nomes, doProcesso);
      return `${NOMES[item.campo]} de ${valorDoCampo(item.campo, item.antes, nomes)} para ${valorDoCampo(item.campo, item.depois, nomes)}`;
    })
    .join('; ');
}

function valorDoCampo(campo: string, item: unknown, nomes: ReadonlyMap<string, string>): string {
  if (campo === 'dataDeLiberacao')
    return dataLegivelDaRetificacao(typeof item === 'string' ? item : undefined);
  if (campo === 'formaDaSessao') return typeof item === 'string' ? item : 'não definida';
  if (
    (campo === 'prazoValor' || campo === 'prazoSegundaInstanciaValor') &&
    typeof item === 'string'
  )
    return item;
  return valor(item, nomes);
}

function valor(item: unknown, nomes: ReadonlyMap<string, string>): string {
  if (item == null || item === '') return 'não informado';
  if (typeof item === 'boolean') return item ? 'sim' : 'não';
  if (Array.isArray(item)) return item.map((parte) => valor(parte, nomes)).join(', ');
  if (typeof item === 'object') return faixa(item, nomes);
  if (typeof item === 'number') return String(item);
  return typeof item === 'string' ? nomeDoCatalogo(nomes, item) : nomeDoCatalogo(nomes, '');
}

function faixa(item: object, nomes: MapaDeNomes): string {
  if ('minimo' in item && 'maximo' in item)
    return `${String(item.minimo)} a ${String(item.maximo)}`;
  return nomeDoCatalogo(nomes, '');
}
