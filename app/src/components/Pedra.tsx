/**
 * Uma pedra de dominó em SVG, com cara de marfim.
 *
 * Desenhada num sistema de coordenadas próprio (40×80 em pé, 80×40 deitada),
 * para servir tanto na mão quanto na mesa, onde é posicionada por um `<g>`.
 *
 * O volume é feito só de formas chapadas empilhadas (sombra deslocada, lateral
 * escura aparecendo embaixo, realce em cima, meia-lua clara na borda de cada
 * cavidade): sem `<defs>`, sem gradiente e sem filtro. Com 28 pedras na mesa
 * mais a mão, filtro por pedra pesa em celular modesto, e `id` de gradiente
 * colidiria entre os vários `<svg>` da página. De quebra, em tamanho miúdo os
 * detalhes finos somem em vez de borrar.
 *
 * A luz vem sempre de cima da TELA. Por isso a pedra deitada tem desenho
 * próprio em vez de ser a em pé girada: girando, a sombra iria para o lado.
 */

/** Posições dos pontos numa metade de 40×40, para cada número de 0 a 6. */
const PONTOS: Record<number, [number, number][]> = {
  0: [],
  1: [[20, 20]],
  2: [[11, 11], [29, 29]],
  3: [[10, 10], [20, 20], [30, 30]],
  4: [[11, 11], [29, 11], [11, 29], [29, 29]],
  5: [[10, 10], [30, 10], [20, 20], [10, 30], [30, 30]],
  6: [[11, 9], [29, 9], [11, 20], [29, 20], [11, 31], [29, 31]],
};

/** Quanto da lateral aparece embaixo da face: a espessura da pedra. */
const ESPESSURA = 2.5;
/** A face é mais curta que o corpo; os pontos sobem junto para ficar no meio dela. */
const SOBE = ESPESSURA / 2;
const RAIO = 3.9;

const circulo = (x: number, y: number, r: number) =>
  `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;

/**
 * Todos os pontos da pedra num caminho só (um elemento por pedra, não um por
 * ponto). Deitada, a pedra é a em pé girada um quarto de volta para a
 * esquerda: o ponto (x, y) da metade vai para (y, 40 − x).
 */
const caminhos = new Map<string, string>();
function caminhoDosPontos(primeiro: number, segundo: number, deitada: boolean, desce: number): string {
  const chave = `${primeiro}-${segundo}-${deitada ? 'd' : 'p'}-${desce}`;
  let d = caminhos.get(chave);
  if (d === undefined) {
    d = '';
    [primeiro, segundo].forEach((n, metade) => {
      for (const [x, y] of PONTOS[n] ?? []) {
        const px = deitada ? y + metade * 40 : x;
        const py = deitada ? 40 - x : y + metade * 40;
        d += circulo(px, py - SOBE + desce, RAIO);
      }
    });
    caminhos.set(chave, d);
  }
  return d;
}

/**
 * O desenho da pedra: em pé (40×80), `primeiro` em cima e `segundo` embaixo;
 * `deitada` (80×40), `primeiro` à esquerda e `segundo` à direita.
 *
 * `destaque` acende um anel dourado em volta, sem mudar o tamanho da pedra.
 * A sombra e o anel passam um pouco da caixa: quem embrulha num `<svg>`
 * precisa de `overflow: visible` (a `Pedra` já faz).
 */
export function FaceDaPedra({
  primeiro, segundo, destaque, deitada = false, sombra = true,
}: {
  primeiro: number;
  segundo: number;
  destaque?: boolean | undefined;
  deitada?: boolean | undefined;
  sombra?: boolean | undefined;
}) {
  const w = deitada ? 80 : 40;
  const h = deitada ? 40 : 80;
  // Meio da face (não do corpo): onde passam a divisória e o pino.
  const mx = w / 2;
  const my = h / 2 - SOBE;
  return (
    <g className="pedra-face">
      {sombra && <rect className="pedra-sombra" x={1.5} y={4} width={w - 2} height={h - 2.5} rx={7} />}
      {destaque && (
        <>
          <rect className="pedra-halo pedra-halo--largo" x={-2.5} y={-2.5} width={w + 5} height={h + 5} rx={10} />
          <rect className="pedra-halo" x={-1} y={-1} width={w + 2} height={h + 2} rx={8.5} />
        </>
      )}
      <rect x={1} y={1} width={w - 2} height={h - 2} rx={6.5} fill="var(--pedra-lado)" />
      <rect x={1} y={1} width={w - 2} height={h - 2 - ESPESSURA} rx={6} fill="var(--pedra)" />
      {/* Luz batendo na quina de cima; penumbra na quina de baixo da face. */}
      <rect x={5} y={2.1} width={w - 10} height={1.3} rx={0.65} fill="var(--pedra-brilho)" />
      <rect x={5} y={h - 3.9 - ESPESSURA} width={w - 10} height={1.2} rx={0.6} fill="var(--pedra-penumbra)" />
      {/* Divisória em baixo-relevo: risco escuro com um fio de luz do lado. */}
      {deitada ? (
        <>
          <line x1={mx - 0.5} y1={5.5} x2={mx - 0.5} y2={h - 6.5 - ESPESSURA} stroke="var(--pedra-linha)" strokeWidth={1.1} strokeLinecap="round" />
          <line x1={mx + 0.5} y1={5.5} x2={mx + 0.5} y2={h - 6.5 - ESPESSURA} stroke="var(--pedra-brilho)" strokeWidth={0.9} strokeLinecap="round" />
        </>
      ) : (
        <>
          <line x1={6.5} y1={my - 0.5} x2={w - 6.5} y2={my - 0.5} stroke="var(--pedra-linha)" strokeWidth={1.1} strokeLinecap="round" />
          <line x1={6.5} y1={my + 0.5} x2={w - 6.5} y2={my + 0.5} stroke="var(--pedra-brilho)" strokeWidth={0.9} strokeLinecap="round" />
        </>
      )}
      {/* Pino de latão no meio, como nas pedras de verdade. */}
      <circle cx={mx} cy={my} r={2.6} fill="var(--pedra-pino)" stroke="var(--pedra-pino-borda)" strokeWidth={0.7} />
      <circle cx={mx - 0.8} cy={my - 0.8} r={0.9} fill="var(--pedra-pino-brilho)" />
      {/* Cavidades: a meia-lua clara embaixo é a luz na borda de dentro do furo. */}
      <path d={caminhoDosPontos(primeiro, segundo, deitada, 0.9)} fill="var(--pedra-brilho)" />
      <path d={caminhoDosPontos(primeiro, segundo, deitada, 0)} fill="var(--pedra-ponto)" />
    </g>
  );
}

/** Uma pedra solta, para a mão e para o fim da mão. */
export function Pedra({
  tileId, largura = 34, deitada = false, destaque = false, sombra = true,
}: {
  tileId: string;
  /** O lado curto, em px. */
  largura?: number;
  deitada?: boolean;
  /** Anel dourado em volta (pedra escolhida, última jogada). */
  destaque?: boolean;
  /** Sombra projetada embaixo. Desligue onde a pedra não está pousada em nada. */
  sombra?: boolean;
}) {
  const [a, b] = tileId.split('-').map(Number) as [number, number];
  const w = deitada ? largura * 2 : largura;
  const h = deitada ? largura : largura * 2;
  return (
    <svg
      className="pedra"
      width={w}
      height={h}
      viewBox={deitada ? '0 0 80 40' : '0 0 40 80'}
      role="img"
      aria-label={`pedra ${a} e ${b}`}
    >
      <FaceDaPedra primeiro={a} segundo={b} destaque={destaque} deitada={deitada} sombra={sombra} />
    </svg>
  );
}

/**
 * As costas de uma pedra: o que se vê da mão dos outros. Moldura e losango,
 * que em 8 px de largura viram um ponto claro no meio e grande mostram o
 * desenho inteiro.
 */
export function CostasDaPedra({ largura = 10, deitada = false }: { largura?: number; deitada?: boolean }) {
  const w = deitada ? 80 : 40;
  const h = deitada ? 40 : 80;
  const mx = w / 2;
  const my = h / 2 - SOBE;
  // O losango acompanha o lado comprido.
  const rx = deitada ? 11 : 8;
  const ry = deitada ? 8 : 11;
  return (
    <svg
      className="pedra pedra--costas"
      width={deitada ? largura * 2 : largura}
      height={deitada ? largura : largura * 2}
      viewBox={`0 0 ${w} ${h}`}
      aria-hidden
    >
      <rect x={1} y={1} width={w - 2} height={h - 2} rx={6.5} fill="var(--pedra-costas-lado)" />
      <rect x={1} y={1} width={w - 2} height={h - 2 - ESPESSURA} rx={6} fill="var(--pedra-costas)" />
      <rect x={5} y={2.1} width={w - 10} height={1.3} rx={0.65} fill="var(--pedra-costas-brilho)" />
      <rect
        x={5.5} y={5.5} width={w - 11} height={h - 11 - ESPESSURA} rx={3}
        fill="none" stroke="var(--pedra-costas-detalhe)" strokeWidth={1.4} opacity={0.55}
      />
      <path
        d={`M${mx} ${my - ry}L${mx + rx} ${my}L${mx} ${my + ry}L${mx - rx} ${my}Z`}
        fill="var(--pedra-costas-detalhe)"
      />
      <circle cx={mx} cy={my} r={2.2} fill="var(--pedra-costas)" />
    </svg>
  );
}
