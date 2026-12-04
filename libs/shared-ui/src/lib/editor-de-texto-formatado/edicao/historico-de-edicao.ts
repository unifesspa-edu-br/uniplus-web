import type { EstadoDeEdicao } from './aplicar-comando';

export class HistoricoDeEdicao {
  private anteriores: EstadoDeEdicao[] = [];
  private posteriores: EstadoDeEdicao[] = [];
  private ultimaDigitacao = 0;
  private agrupando = false;
  constructor(
    private readonly agora: () => number = () => Date.now(),
    private readonly limite = 200,
  ) {}

  get podeDesfazer(): boolean {
    return this.anteriores.length > 0;
  }
  get podeRefazer(): boolean {
    return this.posteriores.length > 0;
  }

  registrar(anterior: EstadoDeEdicao, agrupar = false): void {
    const instante = this.agora();
    if (!agrupar || !this.agrupando || instante - this.ultimaDigitacao > 800) {
      this.anteriores.push({ ...anterior });
      if (this.anteriores.length > this.limite) this.anteriores.shift();
    }
    this.posteriores = [];
    this.ultimaDigitacao = instante;
    this.agrupando = agrupar;
  }

  desfazer(atual: EstadoDeEdicao): EstadoDeEdicao | undefined {
    const anterior = this.anteriores.pop();
    if (anterior) this.posteriores.push({ ...atual });
    this.agrupando = false;
    return anterior;
  }

  refazer(atual: EstadoDeEdicao): EstadoDeEdicao | undefined {
    const posterior = this.posteriores.pop();
    if (posterior) this.anteriores.push({ ...atual });
    this.agrupando = false;
    return posterior;
  }

  limpar(): void {
    this.anteriores = [];
    this.posteriores = [];
    this.agrupando = false;
  }

  encerrarAgrupamento(): void {
    this.agrupando = false;
  }
}
