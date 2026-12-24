import type { DetalheNoArquivo } from './situacao-no-arquivo';

const CAMPO = 'unidadeDasBancasCodigo';
const SEM_UNIDADE_PROPRIA = 'a unidade da fase';

type Etapa = Readonly<Record<string, unknown>>;

/** A unidade das bancas da etapa, de qual para qual, pelo nome que o cadastro dá a cada código. */
export function leituraDaUnidadeDasBancas(nomeDaUnidade: (codigo: string) => string) {
  const texto = (codigo: unknown) =>
    typeof codigo === 'string' && codigo ? nomeDaUnidade(codigo) : SEM_UNIDADE_PROPRIA;
  return ({ antes, depois }: { antes: Etapa; depois: Etapa }): DetalheNoArquivo[] => {
    const [anterior, atual] = [texto(antes[CAMPO]), texto(depois[CAMPO])];
    return [{ texto: `Unidade que cuida das bancas: antes, ${anterior}; agora, ${atual}` }];
  };
}
