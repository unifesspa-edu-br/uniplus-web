import { HttpClient } from '@angular/common/http';
import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import type { ApiResult } from '@uniplus/shared-core/http';
import type { Observable } from 'rxjs';
import {
  INGRESSO_BASE_PATH,
  vinculosDaPropostaRequest,
  type FaseDeChamadas,
  type VinculosDaPropostaDto,
} from '@uniplus/shared-data/ingresso';

type Leitura =
  | { estado: 'lendo' | 'falhou'; dados?: VinculosDaPropostaDto; consultadaEm?: Date }
  | {
      estado: 'lida';
      dados: VinculosDaPropostaDto;
      consultadaEm: Date;
    };
import { vinculoNaoSeAplica } from './vinculo-nao-se-aplica';

@Injectable()
export class VinculosDaPropostaService {
  private readonly http = inject(HttpClient);
  private readonly basePath = inject(INGRESSO_BASE_PATH);
  private readonly destroyRef = inject(DestroyRef);
  private readonly leituras = signal<Record<string, Leitura>>({});
  private resumo = '';
  private naoSeAplica = false;

  obter(resumo: string, curso: string): Leitura | undefined {
    const leituras = this.leituras();
    return resumo === this.resumo ? leituras[curso] : undefined;
  }

  ler(fase: FaseDeChamadas, numero: number, curso: string, resumo: string): void {
    if (this.resumo !== resumo) {
      this.resumo = resumo;
      this.naoSeAplica = false;
      this.leituras.set({});
    }
    if (this.naoSeAplica || this.leituras()[curso]) return;
    this.pedir(fase, numero, curso, resumo);
  }

  tentarNovamente(fase: FaseDeChamadas, numero: number, curso: string, resumo: string): void {
    if (this.naoSeAplica || this.obter(resumo, curso)?.estado === 'lendo') return;
    this.pedir(fase, numero, curso, resumo);
  }

  private pedir(fase: FaseDeChamadas, numero: number, curso: string, resumo: string): void {
    const anterior = this.obter(resumo, curso);
    const { dados, consultadaEm } = anterior ?? {};
    this.guardar(curso, { estado: 'lendo', dados, consultadaEm });
    this.consultar(fase, numero, curso)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (resultado) => this.receber(resultado, curso, resumo),
        error: () => {
          if (this.resumo === resumo && !this.naoSeAplica)
            this.guardar(curso, { estado: 'falhou', dados, consultadaEm });
        },
      });
  }

  private consultar(
    fase: FaseDeChamadas,
    numero: number,
    curso: string,
  ): Observable<ApiResult<VinculosDaPropostaDto>> {
    const { url, params, context } = vinculosDaPropostaRequest(this.basePath, fase, {
      numero,
      ofertaCursoId: curso,
    });
    return this.http.get<ApiResult<VinculosDaPropostaDto>>(url, {
      params,
      context,
    });
  }

  private receber(
    resultado: ApiResult<VinculosDaPropostaDto>,
    curso: string,
    resumo: string,
  ): void {
    if (this.resumo !== resumo || this.naoSeAplica) return;
    if (resultado.ok) this.registrarNaoSeAplica(resultado.data, resumo);
    this.guardar(
      curso,
      resultado.ok
        ? { estado: 'lida', dados: resultado.data, consultadaEm: new Date() }
        : { ...this.obter(resumo, curso), estado: 'falhou' },
    );
  }

  private registrarNaoSeAplica(dados: VinculosDaPropostaDto, resumo: string): void {
    if (dados.resumoDaProposta !== resumo) return;
    this.naoSeAplica ||= vinculoNaoSeAplica(dados.convocados);
    if (this.naoSeAplica) this.leituras.set({});
  }

  private guardar(curso: string, leitura: Leitura): void {
    this.leituras.update((atuais) => ({ ...atuais, [curso]: leitura }));
  }
}
