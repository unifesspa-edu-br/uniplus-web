export class ErroMensagemSegura extends Error {
  constructor(mensagem: string) {
    super(mensagem);
    this.name = 'ErroMensagemSegura';
  }
}
