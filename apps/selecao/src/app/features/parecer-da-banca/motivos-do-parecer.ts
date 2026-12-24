import { Injectable, computed, inject, signal } from '@angular/core';
import { coletarPaginas } from '@uniplus/shared-core/http';
import { MotivosDeDecisaoApi, type MotivoDeDecisaoDto } from '@uniplus/shared-data/selecao';
import { LeituraDeCatalogo } from '../processo-seletivo/wizard/passos/cronograma/catalogos/leitura-de-catalogo';
import { AtoDoParecer } from './ato-do-parecer';

@Injectable()
export class MotivosDoParecer {
  private readonly api = inject(MotivosDeDecisaoApi);
  private readonly ato: AtoDoParecer = inject(AtoDoParecer);
  private readonly motivos = signal<readonly MotivoDeDecisaoDto[]>([]);
  private readonly leitura = new LeituraDeCatalogo({
    buscar: () =>
      coletarPaginas((cursor) =>
        this.api.listar({ tipo: this.ato.tipoDoMotivo, apenasAtivos: true, cursor }),
      ),
    aplicar: (dados) =>
      this.motivos.set([...dados].sort((a, b) => a.descricao.localeCompare(b.descricao, 'pt-BR'))),
  });
  readonly carregando = this.leitura.carregando;
  readonly erro = this.leitura.erro;
  readonly favoraveis = computed(() =>
    this.motivos().filter((motivo) => motivo.sentido.codigo === 'FAVORAVEL'),
  );
  readonly desfavoraveis = computed(() =>
    this.motivos().filter((motivo) => motivo.sentido.codigo === 'DESFAVORAVEL'),
  );
  carregar(): void {
    this.leitura.carregar();
  }
  recarregar(): void {
    this.leitura.recarregar();
  }
}
