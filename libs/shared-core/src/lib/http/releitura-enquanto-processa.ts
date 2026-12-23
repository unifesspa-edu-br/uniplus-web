import { signal, type DestroyRef } from '@angular/core';

/** Quanto insistir numa situação que o servidor ainda processa. */
export interface RitmoDaReleitura {
  /** A espera antes de cada releitura, na ordem; a última vale para as seguintes. */
  readonly esperasEmMs: readonly number[];
  readonly limiteDeReleituras: number;
  readonly limiteDeFalhasSeguidas: number;
}

/** Como terminou uma leitura. A recusa (403 ou 404) não se repete. */
export type FimDaLeitura =
  | { readonly tipo: 'lida'; readonly emProcessamento: boolean }
  | { readonly tipo: 'falhou' }
  | { readonly tipo: 'recusada' };

/**
 * Relê uma situação enquanto o servidor ainda a processa. A espera conta do fim de cada leitura,
 * então nunca há duas ao mesmo tempo. Com a aba oculta não se espera: a releitura sai quando a
 * pessoa volta. Sai da tela junto com quem a criou.
 */
export class ReleituraEnquantoProcessa {
  private releituras = 0;
  private falhas = 0;
  private emProcessamento = false;
  private adiada = false;
  private espera: ReturnType<typeof setTimeout> | null = null;
  private readonly interrompida = signal(false);
  /** Desistiu com o processamento ainda em curso: cabe à tela avisar e oferecer nova consulta. */
  readonly parou = this.interrompida.asReadonly();

  constructor(
    private readonly reler: () => void,
    private readonly documento: Document,
    destroyRef: DestroyRef,
    private readonly ritmo: RitmoDaReleitura,
  ) {
    const aoMudarAVisibilidade = (): void => this.aoMudarAVisibilidade();
    documento.addEventListener('visibilitychange', aoMudarAVisibilidade);
    destroyRef.onDestroy(() => {
      documento.removeEventListener('visibilitychange', aoMudarAVisibilidade);
      this.parar();
    });
  }

  aoTerminarALeitura(fim: FimDaLeitura): void {
    this.cancelar();
    if (fim.tipo === 'recusada') return this.parar();
    this.contar(fim);
    const vaiReler = this.devoReler();
    this.interrompida.set(this.emProcessamento && !vaiReler);
    if (vaiReler) this.agendar();
  }

  /** A pessoa pediu a leitura, ou algo mudou: a espera e os limites voltam ao começo. */
  recomecar(): void {
    this.cancelar();
    this.releituras = 0;
    this.falhas = 0;
    this.interrompida.set(false);
  }

  parar(): void {
    this.recomecar();
    this.emProcessamento = false;
  }

  private contar(fim: Exclude<FimDaLeitura, { tipo: 'recusada' }>): void {
    if (fim.tipo === 'falhou') {
      this.falhas += 1;
      return;
    }
    this.falhas = 0;
    this.emProcessamento = fim.emProcessamento;
    if (!fim.emProcessamento) this.releituras = 0;
  }

  private devoReler(): boolean {
    return (
      this.emProcessamento &&
      this.falhas < this.ritmo.limiteDeFalhasSeguidas &&
      this.releituras < this.ritmo.limiteDeReleituras
    );
  }

  private agendar(): void {
    if (this.abaOculta()) {
      this.adiada = true;
      return;
    }
    const { esperasEmMs } = this.ritmo;
    const espera = esperasEmMs[Math.min(this.releituras, esperasEmMs.length - 1)];
    this.espera = setTimeout(() => this.relerAgora(), espera);
  }

  private relerAgora(): void {
    this.espera = null;
    this.releituras += 1;
    this.reler();
  }

  private aoMudarAVisibilidade(): void {
    if (this.abaOculta()) {
      if (this.espera === null) return;
      this.cancelar();
      this.adiada = true;
      return;
    }
    if (!this.adiada) return;
    this.adiada = false;
    this.relerAgora();
  }

  private abaOculta(): boolean {
    return this.documento.visibilityState === 'hidden';
  }

  private cancelar(): void {
    if (this.espera !== null) clearTimeout(this.espera);
    this.espera = null;
    this.adiada = false;
  }
}
