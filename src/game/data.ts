// ── Tipos ────────────────────────────────────────────────────────────────
export type ShapeKind =
  | "kiosk"
  | "house"
  | "shop"
  | "mid"
  | "tower"
  | "dome"
  | "mega";

export interface BuildingDef {
  id: string;
  nome: string;
  desc: string;
  custoBase: number;
  renda: number; // por segundo (unidade)
  pop: number; // habitantes por unidade
  shape: ShapeKind;
  cor: string; // cor principal
  cor2: string; // cor secundária (detalhes)
  wu: number; // largura em unidades
  hMin: number; // altura base (px em escala)
  hMax: number; // altura máxima
}

export interface UpgradeDef {
  id: string;
  nome: string;
  desc: string;
  custo: number;
  tipo: "renda" | "toque";
  mult: number; // multiplicador (renda) ou valor fixo (toque)
}

export interface AchievementDef {
  id: string;
  nome: string;
  desc: string;
  test: (s: StatsLike) => boolean;
}

export interface StatsLike {
  prediosTotal: number;
  tiposUnicos: number;
  tiposTotal: number;
  toques: number;
  ganhoTotal: number;
}

// ── Prédios ──────────────────────────────────────────────────────────────
export const BUILDINGS: BuildingDef[] = [
  { id: "banca", nome: "Banquinha do Zé", desc: "Jornal, café e fofoca.", custoBase: 12, renda: 0.2, pop: 1, shape: "kiosk", cor: "#ff5d5d", cor2: "#ffd23f", wu: 2.2, hMin: 26, hMax: 34 },
  { id: "casa", nome: "Casinha Amarela", desc: "Onde toda cidade começa.", custoBase: 65, renda: 0.9, pop: 4, shape: "house", cor: "#ffd23f", cor2: "#ff7a5c", wu: 2.6, hMin: 34, hMax: 44 },
  { id: "padaria", nome: "Padaria Pão Quente", desc: "Cheiro de pão às 6h.", custoBase: 360, renda: 4, pop: 6, shape: "shop", cor: "#ff9f45", cor2: "#fff1d6", wu: 3, hMin: 40, hMax: 52 },
  { id: "mercado", nome: "Mercadinho da Vila", desc: "De tudo um pouco.", custoBase: 1700, renda: 14, pop: 10, shape: "shop", cor: "#4ee38d", cor2: "#eafff3", wu: 3.2, hMin: 44, hMax: 58 },
  { id: "lanchonete", nome: "Lanche X-Tudo", desc: "Molho especial da casa.", custoBase: 7600, renda: 52, pop: 14, shape: "shop", cor: "#ff7a5c", cor2: "#ffe08a", wu: 3, hMin: 46, hMax: 60 },
  { id: "oficina", nome: "Oficina Turbo", desc: "Graxa e motor roncando.", custoBase: 33000, renda: 190, pop: 18, shape: "mid", cor: "#59c2ff", cor2: "#c9e8ff", wu: 3.4, hMin: 56, hMax: 84 },
  { id: "boutique", nome: "Boutique Estrela", desc: "Moda na avenida central.", custoBase: 145000, renda: 700, pop: 22, shape: "mid", cor: "#f76fb1", cor2: "#ffe3f1", wu: 3, hMin: 64, hMax: 96 },
  { id: "academia", nome: "Academia Força", desc: "Projeto verão eterno.", custoBase: 620000, renda: 2400, pop: 30, shape: "mid", cor: "#2fc96f", cor2: "#d8ffe9", wu: 3.4, hMin: 70, hMax: 104 },
  { id: "restaurante", nome: "Restaurante Sabor", desc: "Rodízio de sucesso.", custoBase: 2600000, renda: 8600, pop: 40, shape: "mid", cor: "#e04343", cor2: "#ffe9b0", wu: 3.6, hMin: 78, hMax: 116 },
  { id: "hotel", nome: "Hotel Estrela Azul", desc: "5 estrelas com piscina.", custoBase: 11000000, renda: 30000, pop: 65, shape: "tower", cor: "#5ec8f2", cor2: "#0f3f66", wu: 3.2, hMin: 96, hMax: 150 },
  { id: "shopping", nome: "Shopping Solar", desc: "Praça, cinema e ar gelado.", custoBase: 48000000, renda: 105000, pop: 130, shape: "tower", cor: "#ffb703", cor2: "#7a4c00", wu: 4, hMin: 104, hMax: 160 },
  { id: "torre", nome: "Torre Corporativa", desc: "Reunião que podia ser e-mail.", custoBase: 210000000, renda: 365000, pop: 260, shape: "tower", cor: "#8f9bff", cor2: "#1c2a66", wu: 3.2, hMin: 128, hMax: 200 },
  { id: "hospital", nome: "Hospital Central", desc: "Cuida de toda a cidade.", custoBase: 950000000, renda: 1280000, pop: 420, shape: "tower", cor: "#ffffff", cor2: "#ff5d5d", wu: 3.6, hMin: 136, hMax: 208 },
  { id: "estadio", nome: "Estádio Municipal", desc: "Gol aos 45 do 2º tempo.", custoBase: 4200000000, renda: 4500000, pop: 850, shape: "dome", cor: "#2fc96f", cor2: "#eafff3", wu: 4.4, hMin: 80, hMax: 110 },
  { id: "aurora", nome: "Torre Aurora", desc: "Brilha mais que o sol.", custoBase: 19000000000, renda: 16000000, pop: 1600, shape: "mega", cor: "#ffd23f", cor2: "#ff7a5c", wu: 3.4, hMin: 170, hMax: 250 },
  { id: "espacial", nome: "Centro Espacial", desc: "Solicity rumo às estrelas.", custoBase: 85000000000, renda: 58000000, pop: 3200, shape: "mega", cor: "#b8c4ff", cor2: "#ff5d5d", wu: 4, hMin: 180, hMax: 260 },
];

export const COST_MULT = 1.15;

// ── Melhorias ────────────────────────────────────────────────────────────
export const UPGRADES: UpgradeDef[] = [
  { id: "cafe", nome: "Café da Prefeitura", desc: "Toque +2 · ombrelones nas bancas", custo: 400, tipo: "toque", mult: 2 },
  { id: "asfalto", nome: "Asfalto Novo", desc: "Toque ×2 · asfalto repintado", custo: 2500, tipo: "toque", mult: 2 },
  { id: "semaforo", nome: "Semáforo Inteligente", desc: "Renda +25% · semáforos nas vias", custo: 18000, tipo: "renda", mult: 1.25 },
  { id: "plano", nome: "Plano Diretor", desc: "Renda +40% · árvores e +1 andar", custo: 150000, tipo: "renda", mult: 1.4 },
  { id: "marketing", nome: "Marketing da Cidade", desc: "Toque ×3 · toldos, neon e outdoor", custo: 900000, tipo: "toque", mult: 3 },
  { id: "metro", nome: "Metrô Leve", desc: "Renda +50% · VLT na avenida", custo: 7500000, tipo: "renda", mult: 1.5 },
  { id: "solar", nome: "Energia Solar", desc: "Renda +75% · painéis nos telhados", custo: 55000000, tipo: "renda", mult: 1.75 },
  { id: "cincoG", nome: "5G Municipal", desc: "Toque ×4 · antenas 5G pulsando", custo: 350000000, tipo: "toque", mult: 4 },
  { id: "turismo", nome: "Turismo Internacional", desc: "Renda ×2 · casas novas e balões", custo: 2400000000, tipo: "renda", mult: 2 },
  { id: "ia", nome: "IA Urbana", desc: "Renda ×2,5 · drones e hologramas", custo: 45000000000, tipo: "renda", mult: 2.5 },
];

// ── Conquistas (+2% de renda cada) ──────────────────────────────────────
export const ACHIEVEMENTS: AchievementDef[] = [
  { id: "primeiro", nome: "Primeiro Teto", desc: "Construa 1 prédio", test: (s) => s.prediosTotal >= 1 },
  { id: "vila", nome: "Vila", desc: "Construa 10 prédios", test: (s) => s.prediosTotal >= 10 },
  { id: "bairro", nome: "Bairro", desc: "Construa 50 prédios", test: (s) => s.prediosTotal >= 50 },
  { id: "metropole", nome: "Metrópole", desc: "Construa 150 prédios", test: (s) => s.prediosTotal >= 150 },
  { id: "megapol", nome: "Megalópole", desc: "Construa 400 prédios", test: (s) => s.prediosTotal >= 400 },
  { id: "dedo", nome: "Dedo Quente", desc: "Toque 100 vezes", test: (s) => s.toques >= 100 },
  { id: "calo", nome: "Mãos de Prefeito", desc: "Toque 1.000 vezes", test: (s) => s.toques >= 1000 },
  { id: "mil", nome: "Primeiro Milheiro", desc: "Ganhe 1 mil no total", test: (s) => s.ganhoTotal >= 1e3 },
  { id: "mili", nome: "Milionário", desc: "Ganhe 1 milhão no total", test: (s) => s.ganhoTotal >= 1e6 },
  { id: "bili", nome: "Bilionário", desc: "Ganhe 1 bilhão no total", test: (s) => s.ganhoTotal >= 1e9 },
  { id: "diverso", nome: "Bairro Misto", desc: "Tenha 8 tipos de prédio", test: (s) => s.tiposUnicos >= 8 },
  { id: "urbanista", nome: "Urbanista Master", desc: "Tenha todos os 16 tipos", test: (s) => s.tiposUnicos >= s.tiposTotal },
];

export const ACH_BONUS = 0.02;
export const LEVEL_INCOME_BONUS = 0.05;
export const OFFLINE_RATE = 0.6;
export const OFFLINE_CAP_H = 8;

// nível: XP necessário para ir do nível L para L+1
export function levelXpNeed(level: number): number {
  return Math.round(120 * Math.pow(level, 2.35));
}

export function cityNameFor(level: number): string {
  if (level < 3) return "Vilarejo";
  if (level < 6) return "Vila";
  if (level < 10) return "Cidade";
  if (level < 15) return "Cidade Grande";
  if (level < 22) return "Metrópole";
  if (level < 32) return "Megalópole";
  return "Capital Mundial";
}
