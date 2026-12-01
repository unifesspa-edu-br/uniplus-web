import { seletorDoCampo } from './seletor-do-campo.testing';
import { type Pagina, urlDoDado } from './dados-candidato.testing';
import { corRaca } from './dados-candidato.fixtures';

export const campo = (nome: string): string => seletorDoCampo(nome);
export const DESCRITIVO = '#cfg-dado-descritivo';
export const botaoDoValor = (codigo: string, acao: string): string =>
  `#cfg-dado-valor-${codigo}-${acao}`;

/** Conduz o envio do nome, da descrição e do componente, sobre a página que o teste montou. */
export class ConducaoDoDescritivo {
  constructor(private readonly pagina: () => Pagina) {}

  readonly salvarDescritivo = async (): Promise<void> => {
    const p = this.pagina();
    p.submeter(DESCRITIVO);
    await p.propagar();
  };

  readonly putDoDado = () =>
    this.pagina().http.expectOne((r) => r.method === 'PUT' && r.url === urlDoDado(corRaca));
}
