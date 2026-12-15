import type { ReactNode } from 'react';

/**
 * Os ícones da interface, desenhados aqui mesmo.
 *
 * Sem biblioteca: o teto do bundle é curto e a CSP não deixa buscar nada de
 * fora. Todos saem do mesmo molde — grade de 24, traço de 1,75 com pontas e
 * cantos redondos, cor herdada do texto (`currentColor`) — para que dois
 * ícones lado a lado pareçam da mesma família.
 *
 * São decorativos por padrão (`aria-hidden`): quem dá nome ao botão é o
 * `aria-label` dele. Passe `titulo` só quando o ícone for a única coisa que
 * diz o que aquilo é.
 */
export interface PropsDoIcone {
  /** Lado do quadrado, em px. O traço acompanha a escala. */
  tamanho?: number;
  /** Espessura do traço na grade de 24. */
  traco?: number;
  className?: string;
  /** Nome acessível. Sem ele, o ícone some para o leitor de tela. */
  titulo?: string;
}

function Icone({ tamanho = 20, traco = 1.75, className, titulo, children }: PropsDoIcone & { children: ReactNode }) {
  return (
    <svg
      className={className ? `icone ${className}` : 'icone'}
      width={tamanho}
      height={tamanho}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={traco}
      strokeLinecap="round"
      strokeLinejoin="round"
      focusable="false"
      {...(titulo ? { role: 'img', 'aria-label': titulo } : { 'aria-hidden': true })}
    >
      {children}
    </svg>
  );
}

/** Um ponto cheio: o traço de comprimento zero não aparece igual em todo navegador. */
const Ponto = ({ x, y, r = 1.1 }: { x: number; y: number; r?: number }) => (
  <circle cx={x} cy={y} r={r} fill="currentColor" stroke="none" />
);

export const IconeChat = (p: PropsDoIcone) => (
  <Icone {...p}>
    <path d="M6 4.5h12A2.5 2.5 0 0 1 20.5 7v7.5A2.5 2.5 0 0 1 18 17h-5.5L8 20.5V17H6a2.5 2.5 0 0 1-2.5-2.5V7A2.5 2.5 0 0 1 6 4.5Z" />
    <Ponto x={8.25} y={10.75} />
    <Ponto x={12} y={10.75} />
    <Ponto x={15.75} y={10.75} />
  </Icone>
);

export const IconeMenu = (p: PropsDoIcone) => (
  <Icone {...p}>
    <path d="M4 7h16M4 12h16M4 17h16" />
  </Icone>
);

export const IconeFechar = (p: PropsDoIcone) => (
  <Icone {...p}>
    <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />
  </Icone>
);

export const IconeSetaCima = (p: PropsDoIcone) => (
  <Icone {...p}>
    <path d="M12 19V5.5M6.5 11L12 5.5l5.5 5.5" />
  </Icone>
);

export const IconeSetaBaixo = (p: PropsDoIcone) => (
  <Icone {...p}>
    <path d="M12 5v13.5M6.5 13l5.5 5.5 5.5-5.5" />
  </Icone>
);

export const IconeSetaEsquerda = (p: PropsDoIcone) => (
  <Icone {...p}>
    <path d="M19 12H5.5M11 6.5L5.5 12l5.5 5.5" />
  </Icone>
);

export const IconeChevronBaixo = (p: PropsDoIcone) => (
  <Icone {...p}>
    <path d="M6.5 9.5L12 15l5.5-5.5" />
  </Icone>
);

export const IconeChevronDireita = (p: PropsDoIcone) => (
  <Icone {...p}>
    <path d="M9.5 6.5L15 12l-5.5 5.5" />
  </Icone>
);

export const IconeChevronEsquerda = (p: PropsDoIcone) => (
  <Icone {...p}>
    <path d="M14.5 6.5L9 12l5.5 5.5" />
  </Icone>
);

export const IconeChevronCima = (p: PropsDoIcone) => (
  <Icone {...p}>
    <path d="M6.5 14.5L12 9l5.5 5.5" />
  </Icone>
);

export const IconeMais = (p: PropsDoIcone) => (
  <Icone {...p}>
    <path d="M12 5.5v13M5.5 12h13" />
  </Icone>
);

export const IconeMenos = (p: PropsDoIcone) => (
  <Icone {...p}>
    <path d="M5.5 12h13" />
  </Icone>
);

export const IconeTresPontos = (p: PropsDoIcone) => (
  <Icone {...p}>
    <Ponto x={5.5} y={12} r={1.5} />
    <Ponto x={12} y={12} r={1.5} />
    <Ponto x={18.5} y={12} r={1.5} />
  </Icone>
);

/** Os três nós ligados: mandar para alguém. */
export const IconeCompartilhar = (p: PropsDoIcone) => (
  <Icone {...p}>
    <circle cx="17.5" cy="5.5" r="2.75" />
    <circle cx="6.5" cy="12" r="2.75" />
    <circle cx="17.5" cy="18.5" r="2.75" />
    <path d="M8.9 10.6l6.2-3.7M8.9 13.4l6.2 3.7" />
  </Icone>
);

export const IconeLink = (p: PropsDoIcone) => (
  <Icone {...p}>
    <path d="M10.25 13.75a4.25 4.25 0 0 0 6 0l3-3a4.25 4.25 0 0 0-6-6l-1.25 1.25" />
    <path d="M13.75 10.25a4.25 4.25 0 0 0-6 0l-3 3a4.25 4.25 0 0 0 6 6L12 18" />
  </Icone>
);

export const IconeCopiar = (p: PropsDoIcone) => (
  <Icone {...p}>
    <rect x="8.5" y="8.5" width="12" height="12" rx="2.5" />
    <path d="M5.5 15.5A2 2 0 0 1 3.5 13.5V6A2.5 2.5 0 0 1 6 3.5h7.5a2 2 0 0 1 2 2" />
  </Icone>
);

export const IconeSair = (p: PropsDoIcone) => (
  <Icone {...p}>
    <path d="M9.5 4H6.5A2.5 2.5 0 0 0 4 6.5v11A2.5 2.5 0 0 0 6.5 20h3" />
    <path d="M20 12H9.5M15.5 7.5L20 12l-4.5 4.5" />
  </Icone>
);

/** O livro aberto das regras. */
export const IconeRegras = (p: PropsDoIcone) => (
  <Icone {...p}>
    <path d="M12 7c-1.6-1.5-4-2.25-7.25-2.25A1.25 1.25 0 0 0 3.5 6v10.5a1.25 1.25 0 0 0 1.25 1.25C8 17.75 10.4 18.5 12 20c1.6-1.5 4-2.25 7.25-2.25a1.25 1.25 0 0 0 1.25-1.25V6a1.25 1.25 0 0 0-1.25-1.25C16 4.75 13.6 5.5 12 7Z" />
    <path d="M12 7v13" />
  </Icone>
);

export const IconeCheck = (p: PropsDoIcone) => (
  <Icone {...p}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </Icone>
);

export const IconeRelogio = (p: PropsDoIcone) => (
  <Icone {...p}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 2" />
  </Icone>
);

export const IconeRobo = (p: PropsDoIcone) => (
  <Icone {...p}>
    <rect x="4.5" y="8" width="15" height="11.5" rx="3" />
    <path d="M12 8V5.25M2.25 12.75v2.5M21.75 12.75v2.5M9.5 16h5" />
    <Ponto x={12} y={4} r={1.25} />
    <Ponto x={9.25} y={12.5} r={1.25} />
    <Ponto x={14.75} y={12.5} r={1.25} />
  </Icone>
);

/** Quem está assistindo. */
export const IconeOlho = (p: PropsDoIcone) => (
  <Icone {...p}>
    <path d="M2.5 12c2.2-4.2 5.4-6.5 9.5-6.5S19.3 7.8 21.5 12c-2.2 4.2-5.4 6.5-9.5 6.5S4.7 16.2 2.5 12Z" />
    <circle cx="12" cy="12" r="2.75" />
  </Icone>
);

/** O anfitrião. */
export const IconeCoroa = (p: PropsDoIcone) => (
  <Icone {...p}>
    <path d="M3.5 8l4.5 3.5 4-6 4 6L20.5 8 19 16.5H5L3.5 8Z" />
    <path d="M5.5 19.75h13" />
  </Icone>
);

export const IconeEnviar = (p: PropsDoIcone) => (
  <Icone {...p}>
    <path d="M20.5 3.5L3.5 10l6.75 3.75L14 20.5l6.5-17Z" />
    <path d="M10.25 13.75L20.5 3.5" />
  </Icone>
);

/** Silenciado no chat. */
export const IconeMudo = (p: PropsDoIcone) => (
  <Icone {...p}>
    <path d="M11.5 5.5L7 9H4.5a1 1 0 0 0-1 1v4a1 1 0 0 0 1 1H7l4.5 3.5v-13Z" />
    <path d="M16 9.5l5 5M21 9.5l-5 5" />
  </Icone>
);

export const IconeSom = (p: PropsDoIcone) => (
  <Icone {...p}>
    <path d="M11.5 5.5L7 9H4.5a1 1 0 0 0-1 1v4a1 1 0 0 0 1 1H7l4.5 3.5v-13Z" />
    <path d="M15.5 9.25a4 4 0 0 1 0 5.5M18 6.75a7.5 7.5 0 0 1 0 10.5" />
  </Icone>
);

export const IconeTrofeu = (p: PropsDoIcone) => (
  <Icone {...p}>
    <path d="M7.5 4h9v5.5a4.5 4.5 0 0 1-9 0V4Z" />
    <path d="M7.5 6H5a1 1 0 0 0-1 1v.5A3.5 3.5 0 0 0 7.5 11M16.5 6H19a1 1 0 0 1 1 1v.5A3.5 3.5 0 0 1 16.5 11" />
    <path d="M12 14v3.5M8.5 20.5v-1a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v1M7 20.5h10" />
  </Icone>
);

export const IconeEstrela = (p: PropsDoIcone) => (
  <Icone {...p}>
    <path d="M12 3.75l2.55 5.17 5.7.83-4.125 4.02.975 5.68L12 16.77l-5.1 2.68.975-5.68L3.75 9.75l5.7-.83L12 3.75Z" />
  </Icone>
);

export const IconePessoa = (p: PropsDoIcone) => (
  <Icone {...p}>
    <circle cx="12" cy="8" r="3.5" />
    <path d="M5 19.5c0-3.3 3.1-5.5 7-5.5s7 2.2 7 5.5" />
  </Icone>
);

export const IconePessoas = (p: PropsDoIcone) => (
  <Icone {...p}>
    <circle cx="9" cy="8" r="3.25" />
    <path d="M2.75 19.5c0-3.2 2.8-5.25 6.25-5.25s6.25 2.05 6.25 5.25" />
    <path d="M15.5 4.9a3.25 3.25 0 0 1 0 6.2M17.75 14.65c2.1.75 3.5 2.45 3.5 4.85" />
  </Icone>
);

/** Tirar alguém da mesa. */
export const IconePessoaFora = (p: PropsDoIcone) => (
  <Icone {...p}>
    <circle cx="9.5" cy="8" r="3.25" />
    <path d="M3.25 19.5c0-3.2 2.8-5.25 6.25-5.25 1.5 0 2.9.4 4 1.1" />
    <path d="M16.5 15.5l4.5 4.5M21 15.5L16.5 20" />
  </Icone>
);

export const IconeAlerta = (p: PropsDoIcone) => (
  <Icone {...p}>
    <path d="M10.27 4.75a2 2 0 0 1 3.46 0l7 12.25a2 2 0 0 1-1.73 3H5a2 2 0 0 1-1.73-3l7-12.25Z" />
    <path d="M12 9.5v4.25" />
    <Ponto x={12} y={16.75} />
  </Icone>
);

export const IconeInfo = (p: PropsDoIcone) => (
  <Icone {...p}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 11.25v5" />
    <Ponto x={12} y={8} />
  </Icone>
);

/** Sem conexão: as ondas apagadas e o risco por cima. */
export const IconeSemConexao = (p: PropsDoIcone) => (
  <Icone {...p}>
    <g opacity="0.45">
      <path d="M2.75 9.25a13.5 13.5 0 0 1 18.5 0M5.75 12.75a9 9 0 0 1 12.5 0M8.75 16.25a4.75 4.75 0 0 1 6.5 0" />
    </g>
    <Ponto x={12} y={19.5} r={1.25} />
    <path d="M4.5 4l15 15.5" />
  </Icone>
);

export const IconeRecarregar = (p: PropsDoIcone) => (
  <Icone {...p}>
    <path d="M20 12a8 8 0 1 1-8-8c2.2 0 4.3.9 5.9 2.4L20 8.5" />
    <path d="M20 4v4.5h-4.5" />
  </Icone>
);

export const IconeEditar = (p: PropsDoIcone) => (
  <Icone {...p}>
    <path d="M4 20l1-4.5L16.25 4.25a2.12 2.12 0 0 1 3 0l.5.5a2.12 2.12 0 0 1 0 3L8.5 19 4 20Z" />
    <path d="M14.5 6l3.5 3.5" />
  </Icone>
);

export const IconePausa = (p: PropsDoIcone) => (
  <Icone {...p}>
    <rect x="6" y="5" width="4.25" height="14" rx="1.25" />
    <rect x="13.75" y="5" width="4.25" height="14" rx="1.25" />
  </Icone>
);

export const IconeCasa = (p: PropsDoIcone) => (
  <Icone {...p}>
    <path d="M4 10.75L12 4l8 6.75V18.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5v-7.75Z" />
    <path d="M9.75 20v-5.5h4.5V20" />
  </Icone>
);

export const IconeLixeira = (p: PropsDoIcone) => (
  <Icone {...p}>
    <path d="M4.5 6.5h15M9.5 6.5V5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v1.5M6.5 6.5l.8 11.65A2 2 0 0 0 9.3 20h5.4a2 2 0 0 0 2-1.85L17.5 6.5M10.25 10.5v5.5M13.75 10.5v5.5" />
  </Icone>
);
