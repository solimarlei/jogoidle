import { useMemo, useRef, useState } from "react";
import { useGame } from "./game/useGame";
import {
  ACHIEVEMENTS,
  BUILDINGS,
  CAT_LABEL,
  DISTRICTS,
  MISSIONS,
  SVC_LABEL,
  TIER_LEVELS,
  UPGRADES,
  cityNameFor,
  levelXpNeed,
  tierIndexFor,
  type Category,
} from "./game/data";
import { fmt, fmtDuration, money } from "./game/format";
import {
  BuildingIcon,
  IconArrowUp,
  IconBolt,
  IconBuild,
  IconCheck,
  IconChevron,
  IconClock,
  IconClose,
  IconCoin,
  IconFace,
  IconGear,
  IconLock,
  IconMap,
  IconPeople,
  IconRestart,
  IconSound,
  IconStar,
  IconTap,
  IconTarget,
  IconTrophy,
} from "./components/icons";

type Tab = "predios" | "melhorias" | "cidade" | "missoes";
type BuyMode = 1 | 10 | -1;

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const g = useGame(canvasRef);
  const [tab, setTab] = useState<Tab>("predios");
  const [panelOpen, setPanelOpen] = useState(true);
  const [buyMode, setBuyMode] = useState<BuyMode>(1);
  const [catFilter, setCatFilter] = useState<"todos" | Category>("todos");
  const [resetArm, setResetArm] = useState(false);

  const s = g.stRef.current;
  const pop = g.population();
  const hap = g.happiness();
  const ips = g.incomePerSec();
  const ev = g.getEvent();
  const mission = g.currentMission();
  const snap = g.makeSnap();
  const xpNeed = levelXpNeed(s.level);

  const mood = hap >= 75 ? "happy" : hap >= 45 ? "ok" : "sad";

  // lista de prédios: disponíveis + até 3 bloqueados como teaser
  const buildingRows = useMemo(() => {
    const avail: number[] = [];
    const locked: number[] = [];
    for (let i = 0; i < BUILDINGS.length; i++) {
      if (g.isAvailable(i)) avail.push(i);
      else locked.push(i);
    }
    const shown = catFilter === "todos" ? locked : locked.filter((i) => BUILDINGS[i].cat === catFilter);
    return [...avail, ...shown.slice(0, 3)];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catFilter, s.districts, s.level, pop, panelOpen]);

  const visibleRows =
    catFilter === "todos" ? buildingRows : buildingRows.filter((i) => BUILDINGS[i].cat === catFilter || !g.isAvailable(i));

  const missionReady = mission ? mission.test(snap) : false;
  const anyNew = BUILDINGS.some((_, i) => g.isNew(i));

  const onCanvasTap = (e: React.PointerEvent) => {
    if (e.target !== canvasRef.current) return;
    g.tapCity(e.clientX, e.clientY);
  };

  return (
    <div className="fixed inset-0 overflow-hidden bg-night-900 font-body" onPointerDown={onCanvasTap}>
      <canvas ref={canvasRef} className="absolute inset-0" />

      {/* ── TELA DE TÍTULO ─────────────────────────────────────────── */}
      {g.screen === "title" && (
        <div className="absolute inset-0 z-40 flex flex-col items-center justify-between bg-gradient-to-b from-night-950/80 via-night-900/40 to-night-950/90 px-6 pb-10 safe-top">
          <div className="mt-10 flex flex-col items-center">
            <div className="animate-float-y flex items-end gap-1.5">
              {[26, 44, 62, 48, 32].map((h, i) => (
                <div
                  key={i}
                  className="rounded-t-md border-2 border-night-600 bg-night-800"
                  style={{ width: 22, height: h, boxShadow: "inset 0 -10px 0 rgba(255,210,63,0.12)" }}
                >
                  <div className="mt-2 flex justify-center gap-1">
                    {[0, 1].map((k) => (
                      <div key={k} className="h-1.5 w-1.5 rounded-[2px] bg-sun-400/80" />
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <h1
              className="mt-4 text-center font-display text-[64px] leading-none tracking-wide text-sun-400"
              style={{ textShadow: "0 4px 0 #b45309, 0 9px 0 rgba(7,13,36,0.9), 0 14px 28px rgba(0,0,0,0.6)" }}
            >
              SOLICITY
            </h1>
            <p className="mt-3 rounded-full border border-night-600 bg-night-900/80 px-4 py-1.5 text-[13px] font-bold tracking-wide text-sky-200/90">
              Construa. Evolua. Vire uma megacidade.
            </p>
          </div>

          <div className="flex w-full max-w-sm flex-col gap-3">
            <button
              onClick={g.start}
              className="btn-chunky rounded-2xl bg-gradient-to-b from-sun-400 to-sun-600 py-4 font-display text-2xl tracking-wide text-night-950"
              style={{ boxShadow: "0 5px 0 #92400e, 0 10px 24px rgba(242,140,15,0.4)" }}
            >
              {g.hasSave ? "CONTINUAR" : "COMEÇAR"}
            </button>
            <button
              onClick={() => g.setShowHelp(true)}
              className="btn-chunky rounded-2xl border-2 border-night-600 bg-night-800/90 py-3 font-display text-lg tracking-wide text-sky-200"
              style={{ boxShadow: "0 4px 0 #0b1533" }}
            >
              COMO JOGAR
            </button>
            {g.hasSave && (
              <p className="text-center text-[12px] font-semibold text-sky-200/60">
                Progresso salvo • {fmt(s.totalEarned)} ganhos no total
              </p>
            )}
          </div>
        </div>
      )}

      {/* ── HUD ─────────────────────────────────────────────────────── */}
      {g.screen === "game" && (
        <>
          <div className="pointer-events-none absolute inset-x-0 top-0 z-20 safe-top">
            <div className="mx-auto flex max-w-md items-start justify-between gap-2 px-3">
              <div className="pointer-events-auto flex-1">
                <div
                  className="flex items-center gap-2 rounded-2xl border-2 border-night-600 bg-night-900/90 px-3 py-2"
                  style={{ boxShadow: "0 4px 0 rgba(7,13,36,0.8)" }}
                >
                  <IconCoin className="h-7 w-7 shrink-0" />
                  <div className="min-w-0">
                    <div className="truncate font-display text-[22px] leading-6 text-sun-300">{money(s.money)}</div>
                    <div className="flex items-center gap-1 text-[11px] font-bold text-grass-400">
                      <IconBolt className="h-3 w-3" />+{money(ips)}/s
                      <span className="text-sky-200/50">• toque +{money(g.tapValue() * g.comboMult())}</span>
                    </div>
                  </div>
                </div>
                {/* nível + xp */}
                <div className="mt-1.5 rounded-xl border border-night-600 bg-night-900/85 px-2.5 py-1.5">
                  <div className="flex items-center justify-between text-[11px] font-extrabold">
                    <span className="font-display text-[13px] tracking-wide text-sky-200">
                      Nv {s.level} • {cityNameFor(s.level)}
                    </span>
                    <span className="text-sky-200/60">
                      {fmt(s.xp)}/{fmt(xpNeed)} XP
                    </span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-night-950">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-sky-pop to-grass-400 transition-all duration-300"
                      style={{ width: `${Math.min(100, (s.xp / xpNeed) * 100)}%` }}
                    />
                  </div>
                </div>
              </div>
              <div className="pointer-events-auto flex flex-col items-end gap-1.5">
                <button
                  onClick={() => g.setSettings(true)}
                  className="btn-chunky rounded-xl border-2 border-night-600 bg-night-900/90 p-2 text-sky-200"
                  style={{ boxShadow: "0 3px 0 rgba(7,13,36,0.8)" }}
                  aria-label="Configurações"
                >
                  <IconGear className="h-5 w-5" />
                </button>
                <div className="flex items-center gap-1 rounded-xl border border-night-600 bg-night-900/85 px-2 py-1">
                  <IconPeople className="h-3.5 w-3.5 text-sky-pop" />
                  <span className="text-[11px] font-extrabold text-sky-100">{fmt(pop)}</span>
                </div>
                <div className="flex items-center gap-1 rounded-xl border border-night-600 bg-night-900/85 px-2 py-1">
                  <IconFace mood={mood} className="h-4 w-4" />
                  <span className="text-[11px] font-extrabold text-sun-300">{hap}%</span>
                </div>
                {s.stars > 0 && (
                  <div className="flex items-center gap-1 rounded-xl border border-sun-500/60 bg-night-900/85 px-2 py-1">
                    <IconStar className="h-3.5 w-3.5 text-sun-400" />
                    <span className="text-[11px] font-extrabold text-sun-300">{s.stars}</span>
                  </div>
                )}
              </div>
            </div>

            {/* evento ativo */}
            {ev && (
              <div className="mx-auto mt-2 flex max-w-md justify-center px-3">
                <div className="animate-pop-in flex items-center gap-2 rounded-full border-2 border-sun-500/70 bg-night-900/92 px-4 py-1.5">
                  <IconClock className="h-4 w-4 text-sun-400" />
                  <span className="font-display text-[13px] tracking-wide text-sun-300">{ev.def.nome}</span>
                  <span className="text-[11px] font-bold text-sky-200/70">
                    {ev.def.desc} • {Math.max(0, Math.ceil((ev.endsAt - performance.now()) / 1000))}s
                  </span>
                </div>
              </div>
            )}

            {/* combo */}
            {s.combo > 1 && (
              <div className="pointer-events-none absolute inset-x-0 bottom-[46vh] flex justify-center">
                <div key={s.combo} className="bump rounded-full bg-coral-500/90 px-3 py-1 font-display text-[13px] tracking-wider text-white" style={{ boxShadow: "0 3px 0 rgba(7,13,36,0.6)" }}>
                  COMBO ×{(1 + s.combo * 0.05).toFixed(2).replace(".", ",")}
                </div>
              </div>
            )}
          </div>

          {/* ── PAINEL INFERIOR ─────────────────────────────────────── */}
          <div className="absolute inset-x-0 bottom-0 z-30">
            <div className="mx-auto max-w-md px-2 safe-bottom">
              {/* alça */}
              <button
                onClick={() => setPanelOpen((v) => !v)}
                className="mx-auto mb-1 flex items-center gap-2 rounded-full border-2 border-night-600 bg-night-800 px-5 py-1 text-sky-200"
                style={{ boxShadow: "0 3px 0 rgba(7,13,36,0.8)" }}
              >
                <IconChevron up={panelOpen} className="h-4 w-4" />
                <span className="font-display text-[12px] tracking-wider">{panelOpen ? "RECOLHER" : "CONSTRUIR"}</span>
              </button>

              <div
                className={`overflow-hidden rounded-t-3xl border-2 border-b-0 border-night-600 bg-night-900/95 backdrop-blur-sm transition-all duration-300 ${panelOpen ? "max-h-[46vh]" : "max-h-0 border-transparent"}`}
                style={{ boxShadow: "0 -6px 24px rgba(7,13,36,0.7)" }}
              >
                {/* abas */}
                <div className="flex gap-1 border-b border-night-700 px-2 pt-2">
                  {(
                    [
                      ["predios", "PRÉDIOS", <IconBuild key="a" className="h-4 w-4" />],
                      ["melhorias", "MELHORIAS", <IconBolt key="b" className="h-4 w-4" />],
                      ["cidade", "CIDADE", <IconMap key="c" className="h-4 w-4" />],
                      ["missoes", "MISSÕES", <IconTarget key="d" className="h-4 w-4" />],
                    ] as [Tab, string, React.ReactNode][]
                  ).map(([t, label, ic]) => (
                    <button
                      key={t}
                      onClick={() => setTab(t)}
                      className={`relative flex flex-1 flex-col items-center gap-0.5 rounded-t-xl px-1 py-1.5 font-display text-[11px] tracking-wide transition-colors ${
                        tab === t ? "bg-night-700 text-sun-300" : "text-sky-200/60"
                      }`}
                    >
                      {ic}
                      {label}
                      {t === "missoes" && missionReady && <span className="absolute right-2 top-1 h-2 w-2 animate-pulse-soft rounded-full bg-grass-400" />}
                      {t === "predios" && anyNew && <span className="absolute right-2 top-1 h-2 w-2 animate-pulse-soft rounded-full bg-sun-400" />}
                    </button>
                  ))}
                </div>

                <div className="no-scrollbar max-h-[38vh] overflow-y-auto p-2.5">
                  {tab === "predios" && (
                    <BuildingsTab
                      g={g}
                      buyMode={buyMode}
                      setBuyMode={setBuyMode}
                      catFilter={catFilter}
                      setCatFilter={setCatFilter}
                      rows={visibleRows}
                    />
                  )}
                  {tab === "melhorias" && <UpgradesTab g={g} />}
                  {tab === "cidade" && (
                    <CityTab g={g} snap={snap} hap={hap} mood={mood} resetArm={resetArm} setResetArm={setResetArm} />
                  )}
                  {tab === "missoes" && <MissionsTab g={g} snap={snap} missionReady={missionReady} />}
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* ── TOASTS ──────────────────────────────────────────────────── */}
      <div className="pointer-events-none absolute inset-x-0 top-[18vh] z-40 flex flex-col items-center gap-2 px-4">
        {g.toasts.map((t) => (
          <div
            key={t.id}
            className="animate-toast-in flex items-center gap-2.5 rounded-2xl border-2 px-4 py-2"
            style={{
              borderColor: t.kind === "level" ? "#ffd23f" : t.kind === "achieve" ? "#4ee38d" : t.kind === "event" ? "#59c2ff" : "#2e4484",
              background: "rgba(11,21,51,0.94)",
              boxShadow: "0 6px 20px rgba(7,13,36,0.8)",
            }}
          >
            {t.kind === "level" ? (
              <IconStar className="h-5 w-5 shrink-0 text-sun-400" />
            ) : t.kind === "achieve" || t.kind === "mission" ? (
              <IconTrophy className="h-5 w-5 shrink-0 text-grass-400" />
            ) : t.kind === "event" ? (
              <IconClock className="h-5 w-5 shrink-0 text-sky-pop" />
            ) : (
              <IconCoin className="h-5 w-5 shrink-0" />
            )}
            <div>
              <div className="font-display text-[14px] leading-4 tracking-wide text-sun-300">{t.title}</div>
              <div className="text-[11px] font-semibold text-sky-200/80">{t.sub}</div>
            </div>
          </div>
        ))}
      </div>

      {/* ── MODAL OFFLINE ───────────────────────────────────────────── */}
      {g.offline && (
        <Modal onClose={g.collectOffline}>
          <div className="flex flex-col items-center text-center">
            <IconClock className="h-12 w-12 text-sky-pop" />
            <h2 className="mt-2 font-display text-2xl tracking-wide text-sun-300">BEM-VINDO DE VOLTA!</h2>
            <p className="mt-1 text-[13px] font-semibold text-sky-200/70">
              Sua cidade trabalhou por {fmtDuration(g.offline.secs)}
            </p>
            <div className="mt-4 w-full rounded-2xl border-2 border-night-600 bg-night-950/80 px-4 py-3">
              <div className="text-[11px] font-bold uppercase tracking-widest text-sky-200/50">Impostos coletados</div>
              <div className="mt-1 flex items-center justify-center gap-2 font-display text-3xl text-sun-300">
                <IconCoin className="h-7 w-7" />
                {money(g.offline.amount)}
              </div>
            </div>
            <button
              onClick={g.collectOffline}
              className="btn-chunky mt-4 w-full rounded-2xl bg-gradient-to-b from-grass-400 to-grass-600 py-3 font-display text-lg tracking-wide text-night-950"
              style={{ boxShadow: "0 4px 0 #14532d" }}
            >
              COLETAR
            </button>
          </div>
        </Modal>
      )}

      {/* ── MODAL AJUDA ─────────────────────────────────────────────── */}
      {g.showHelp && (
        <Modal onClose={() => g.setShowHelp(false)}>
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl tracking-wide text-sun-300">COMO JOGAR</h2>
            <button onClick={() => g.setShowHelp(false)} className="text-sky-200/70">
              <IconClose className="h-5 w-5" />
            </button>
          </div>
          <div className="mt-3 flex flex-col gap-2.5 text-[13px] font-semibold text-sky-100/90">
            <HelpRow ic={<IconTap className="h-5 w-5 text-sun-400" />} txt="Toque no céu para coletar impostos. Toques rápidos geram COMBO (até ×2)." />
            <HelpRow ic={<IconBuild className="h-5 w-5 text-sky-pop" />} txt="Compre prédios: eles geram § por segundo sozinhos. Use ×1, ×10 ou MÁX." />
            <HelpRow ic={<IconArrowUp className="h-5 w-5 text-grass-400" />} txt="Melhore o nível de cada prédio: renda sobe e o visual evolui — casinha vira arranha-céu!" />
            <HelpRow ic={<IconMap className="h-5 w-5 text-coral-400" />} txt="Desbloqueie distritos na aba CIDADE para expandir o mapa e liberar construções." />
            <HelpRow ic={<IconFace mood="happy" className="h-5 w-5" />} txt="Felicidade vem de escolas, saúde, lazer e segurança. Cidade feliz paga mais impostos." />
            <HelpRow ic={<IconStar className="h-5 w-5 text-sun-400" />} txt="No Renascimento você recomeça em troca de Estrelas: +10% de renda permanente cada." />
          </div>
        </Modal>
      )}

      {/* ── MODAL CONFIG ────────────────────────────────────────────── */}
      {g.settings && (
        <Modal onClose={() => g.setSettings(false)}>
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl tracking-wide text-sun-300">CONFIGURAÇÕES</h2>
            <button onClick={() => g.setSettings(false)} className="text-sky-200/70">
              <IconClose className="h-5 w-5" />
            </button>
          </div>
          <div className="mt-4 flex flex-col gap-2.5">
            <button
              onClick={g.toggleMute}
              className="btn-chunky flex items-center justify-between rounded-xl border-2 border-night-600 bg-night-800 px-4 py-3"
              style={{ boxShadow: "0 3px 0 rgba(7,13,36,0.8)" }}
            >
              <span className="font-display text-[14px] tracking-wide text-sky-100">SOM</span>
              <span className="flex items-center gap-2 text-[12px] font-bold text-sky-200/70">
                {s.muted ? "MUDO" : "LIGADO"}
                <IconSound off={s.muted} className="h-5 w-5 text-sun-400" />
              </span>
            </button>
            <button
              onClick={() => g.setShowHelp(true)}
              className="btn-chunky flex items-center justify-between rounded-xl border-2 border-night-600 bg-night-800 px-4 py-3"
              style={{ boxShadow: "0 3px 0 rgba(7,13,36,0.8)" }}
            >
              <span className="font-display text-[14px] tracking-wide text-sky-100">COMO JOGAR</span>
              <IconTap className="h-5 w-5 text-sky-pop" />
            </button>
            <button
              onClick={() => {
                if (!resetArm) {
                  setResetArm(true);
                  window.setTimeout(() => setResetArm(false), 2500);
                } else {
                  g.resetGame();
                  setResetArm(false);
                }
              }}
              className={`btn-chunky flex items-center justify-between rounded-xl border-2 px-4 py-3 ${
                resetArm ? "border-coral-500 bg-coral-600/40" : "border-night-600 bg-night-800"
              }`}
              style={{ boxShadow: "0 3px 0 rgba(7,13,36,0.8)" }}
            >
              <span className="font-display text-[14px] tracking-wide text-sky-100">
                {resetArm ? "TOQUE DE NOVO PARA CONFIRMAR" : "REINICIAR CIDADE"}
              </span>
              <IconRestart className="h-5 w-5 text-coral-400" />
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ── subcomponentes ───────────────────────────────────────────────────────

function Modal({ children, onClose }: { children: React.ReactNode; onClose?: () => void }) {
  return (
    <div className="absolute inset-0 z-50 flex items-end justify-center bg-night-950/70 sm:items-center" onPointerDown={(e) => e.stopPropagation()}>
      <div
        className="animate-sheet-up w-full max-w-md rounded-t-3xl border-2 border-night-600 bg-night-900 p-5 pb-8 sm:rounded-3xl sm:pb-5"
        style={{ boxShadow: "0 -8px 40px rgba(7,13,36,0.9)" }}
        onPointerDown={(e) => e.stopPropagation()}
      >
        {children}
      </div>
      {onClose && <span className="hidden">{""}</span>}
    </div>
  );
}

function HelpRow({ ic, txt }: { ic: React.ReactNode; txt: string }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-night-700 bg-night-800/60 px-3 py-2.5">
      <span className="mt-0.5 shrink-0">{ic}</span>
      <span>{txt}</span>
    </div>
  );
}

type G = ReturnType<typeof useGame>;

function BuildingsTab({
  g,
  buyMode,
  setBuyMode,
  catFilter,
  setCatFilter,
  rows,
}: {
  g: G;
  buyMode: BuyMode;
  setBuyMode: (m: BuyMode) => void;
  catFilter: "todos" | Category;
  setCatFilter: (c: "todos" | Category) => void;
  rows: number[];
}) {
  const s = g.stRef.current;
  const cats: ("todos" | Category)[] = ["todos", "residencial", "comercio", "escritorio", "industrial", "servicos"];
  return (
    <div className="flex flex-col gap-2">
      {/* modo de compra */}
      <div className="flex items-center gap-1.5">
        {([1, 10, -1] as BuyMode[]).map((m) => (
          <button
            key={m}
            onClick={() => setBuyMode(m)}
            className={`btn-chunky rounded-lg px-3 py-1 font-display text-[12px] tracking-wide ${
              buyMode === m ? "bg-sun-400 text-night-950" : "border border-night-600 bg-night-800 text-sky-200/70"
            }`}
            style={buyMode === m ? { boxShadow: "0 2px 0 #92400e" } : undefined}
          >
            {m === -1 ? "MÁX" : `×${m}`}
          </button>
        ))}
        <span className="ml-auto text-[10px] font-bold uppercase tracking-widest text-sky-200/40">Comprar</span>
      </div>
      {/* categorias */}
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
        {cats.map((c) => (
          <button
            key={c}
            onClick={() => setCatFilter(c)}
            className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-extrabold transition-colors ${
              catFilter === c ? "bg-sky-pop text-night-950" : "border border-night-600 bg-night-800 text-sky-200/70"
            }`}
          >
            {c === "todos" ? "Todos" : CAT_LABEL[c]}
          </button>
        ))}
      </div>

      {rows.map((i) => {
        const d = BUILDINGS[i];
        const avail = g.isAvailable(i);
        const tier = tierIndexFor(s.levels[i]);
        const tv = d.tiers[tier];
        const count = s.counts[i];
        const level = s.levels[i];
        const cost = g.costOf(i, buyMode === -1 ? Math.max(1, g.maxAffordable(i)) : buyMode);
        const nBuy = buyMode === -1 ? g.maxAffordable(i) : buyMode;
        const upCost = g.upCostOf(i);
        const nextTierAt = TIER_LEVELS[tier + 1];
        const lockedPop = popOf(g) < d.unlockPop;
        const lockedLevel = s.level < d.unlockLevel;
        const lockedZone = d.zone > s.districts;

        if (!avail) {
          const req = lockedZone
            ? `Distrito: ${DISTRICTS[d.zone - 1].nome}`
            : lockedPop
              ? `População: ${fmt(d.unlockPop)} hab`
              : `Cidade nível ${d.unlockLevel}`;
          const prog = lockedZone ? s.districts / d.zone : lockedPop ? Math.min(1, popOf(g) / d.unlockPop) : s.level / d.unlockLevel;
          return (
            <div key={d.id} className="flex items-center gap-2.5 rounded-2xl border border-night-700 bg-night-800/50 px-3 py-2.5 opacity-70">
              <span className="relative grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-night-950/60">
                <BuildingIcon shape={d.tiers[0].shape} cor="#3a4560" cor2="#2a3350" className="h-8 w-8 opacity-60" />
                <IconLock className="absolute -bottom-1 -right-1 h-4 w-4 text-sky-200/70" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate font-display text-[13px] tracking-wide text-sky-200/70">{d.nome}</div>
                <div className="text-[11px] font-bold text-sky-200/50">{req}</div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-night-950">
                  <div className="h-full rounded-full bg-sky-pop/50" style={{ width: `${Math.min(100, prog * 100)}%` }} />
                </div>
              </div>
            </div>
          );
        }

        return (
          <div key={d.id} className="rounded-2xl border border-night-600 bg-night-800/80 px-3 py-2.5">
            <div className="flex items-center gap-2.5">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-night-950/70">
                <BuildingIcon shape={tv.shape} cor={tv.cor} cor2={tv.cor2} className="h-8 w-8" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="truncate font-display text-[14px] tracking-wide text-sky-50">{d.nome}</span>
                  {g.isNew(i) && (
                    <span className="animate-pulse-soft rounded-md bg-coral-500 px-1.5 py-0.5 font-display text-[9px] tracking-wider text-white">
                      NOVO
                    </span>
                  )}
                  {count > 0 && (
                    <span className="rounded-md bg-night-600 px-1.5 py-0.5 font-display text-[10px] tracking-wide text-sun-300">
                      Nv {level}
                    </span>
                  )}
                </div>
                <div className="truncate text-[11px] font-bold text-sky-200/70">
                  {count > 0 ? (
                    <>
                      <span className="text-grass-400">+{money(g.buildingIncome(i))}/s</span> • {fmt(Math.round(d.pop * count * (1 + 0.08 * (level - 1))))} hab • ×{count}
                    </>
                  ) : (
                    <>
                      {CAT_LABEL[d.cat]} • {fmt(d.pop)} hab cada
                    </>
                  )}
                </div>
              </div>
              <button
                onClick={() => g.buyBuilding(i, buyMode)}
                disabled={s.money < cost || nBuy < 1}
                className={`btn-chunky shrink-0 rounded-xl px-3 py-2 text-center ${
                  s.money >= cost && nBuy >= 1
                    ? "bg-gradient-to-b from-grass-400 to-grass-600 text-night-950"
                    : "bg-night-700 text-sky-200/40"
                }`}
                style={s.money >= cost && nBuy >= 1 ? { boxShadow: "0 3px 0 #14532d" } : undefined}
              >
                <div className="font-display text-[13px] leading-4 tracking-wide">
                  {buyMode === -1 ? `×${Math.max(0, nBuy)}` : `×${buyMode}`}
                </div>
                <div className="text-[10px] font-extrabold opacity-90">{money(cost)}</div>
              </button>
            </div>
            {count > 0 && (
              <button
                onClick={() => g.upgradeBuilding(i)}
                disabled={s.money < upCost}
                className={`btn-chunky mt-2 flex w-full items-center justify-between rounded-xl px-3 py-1.5 ${
                  s.money >= upCost ? "border border-sun-500/60 bg-sun-500/15" : "border border-night-600 bg-night-900/60 opacity-60"
                }`}
              >
                <span className="flex items-center gap-1.5 font-display text-[12px] tracking-wide text-sun-300">
                  <IconArrowUp className="h-3.5 w-3.5" />
                  NÍVEL {level + 1}
                  <span className="font-body text-[10px] font-bold text-sky-200/60">
                    renda +22%{nextTierAt ? ` • novo visual no nv ${nextTierAt}` : ""}
                  </span>
                </span>
                <span className="text-[11px] font-extrabold text-sun-300">{money(upCost)}</span>
              </button>
            )}
          </div>
        );
      })}
    </div>
  );

  function popOf(gg: G) {
    return gg.population();
  }
}

function UpgradesTab({ g }: { g: G }) {
  const s = g.stRef.current;
  const avail = UPGRADES.filter((u) => !s.upgrades.includes(u.id) && s.level >= u.unlockLevel);
  const future = UPGRADES.filter((u) => !s.upgrades.includes(u.id) && s.level < u.unlockLevel);
  const done = UPGRADES.filter((u) => s.upgrades.includes(u.id));
  return (
    <div className="flex flex-col gap-2">
      {avail.length === 0 && future.length === 0 && (
        <div className="rounded-xl border border-night-700 bg-night-800/60 px-3 py-4 text-center text-[12px] font-bold text-sky-200/60">
          Todas as melhorias compradas!
        </div>
      )}
      {avail.map((u) => (
        <div key={u.id} className="flex items-center gap-2.5 rounded-2xl border border-night-600 bg-night-800/80 px-3 py-2.5">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-night-950/70">
            <IconBolt className="h-5 w-5 text-sun-400" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="truncate font-display text-[13px] tracking-wide text-sky-50">{u.nome}</div>
            <div className="truncate text-[11px] font-bold text-sky-200/70">{u.desc}</div>
          </div>
          <button
            onClick={() => g.buyUpgrade(u.id)}
            disabled={s.money < u.custo}
            className={`btn-chunky shrink-0 rounded-xl px-3 py-2 text-[11px] font-extrabold ${
              s.money >= u.custo ? "bg-gradient-to-b from-sun-400 to-sun-600 text-night-950" : "bg-night-700 text-sky-200/40"
            }`}
            style={s.money >= u.custo ? { boxShadow: "0 3px 0 #92400e" } : undefined}
          >
            {money(u.custo)}
          </button>
        </div>
      ))}
      {future.map((u) => (
        <div key={u.id} className="flex items-center gap-2.5 rounded-2xl border border-night-700 bg-night-800/40 px-3 py-2.5 opacity-60">
          <IconLock className="h-5 w-5 shrink-0 text-sky-200/60" />
          <div className="min-w-0 flex-1">
            <div className="truncate font-display text-[13px] tracking-wide text-sky-200/70">{u.nome}</div>
            <div className="text-[11px] font-bold text-sky-200/50">Desbloqueia no nível {u.unlockLevel}</div>
          </div>
          <span className="text-[11px] font-extrabold text-sky-200/40">{money(u.custo)}</span>
        </div>
      ))}
      {done.length > 0 && (
        <div className="mt-1 rounded-xl border border-night-700 bg-night-950/40 px-3 py-2">
          <div className="text-[10px] font-bold uppercase tracking-widest text-sky-200/40">Ativas ({done.length})</div>
          <div className="mt-1 flex flex-wrap gap-1">
            {done.map((u) => (
              <span key={u.id} className="flex items-center gap-1 rounded-md bg-night-700 px-2 py-0.5 text-[10px] font-bold text-grass-400">
                <IconCheck className="h-2.5 w-2.5" />
                {u.nome}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function CityTab({
  g,
  snap,
  hap,
  mood,
  resetArm,
  setResetArm,
}: {
  g: G;
  snap: ReturnType<G["makeSnap"]>;
  hap: number;
  mood: "happy" | "ok" | "sad";
  resetArm: boolean;
  setResetArm: (v: boolean) => void;
}) {
  const s = g.stRef.current;
  const svc = g.services();
  const next = DISTRICTS[s.districts];
  const canDistrict = next && s.level >= next.levelReq && s.money >= next.custo;
  const gain = g.prestigeGain();
  return (
    <div className="flex flex-col gap-2.5">
      {/* felicidade */}
      <div className="flex items-center gap-3 rounded-2xl border border-night-600 bg-night-800/80 px-3 py-2.5">
        <IconFace mood={mood} className="h-10 w-10 shrink-0" />
        <div className="flex-1">
          <div className="flex items-center justify-between">
            <span className="font-display text-[14px] tracking-wide text-sky-50">Felicidade</span>
            <span className="font-display text-[15px] text-sun-300">{hap}%</span>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-night-950">
            <div
              className={`h-full rounded-full transition-all duration-500 ${hap >= 75 ? "bg-grass-400" : hap >= 45 ? "bg-sun-400" : "bg-coral-500"}`}
              style={{ width: `${hap}%` }}
            />
          </div>
          <div className="mt-0.5 text-[10px] font-bold text-sky-200/50">Cidade feliz paga até +20% de impostos</div>
        </div>
      </div>

      {/* serviços */}
      <div className="rounded-2xl border border-night-600 bg-night-800/80 px-3 py-2.5">
        <div className="text-[10px] font-bold uppercase tracking-widest text-sky-200/40">Serviços públicos</div>
        <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2">
          {(Object.keys(SVC_LABEL) as ("edu" | "sau" | "laz" | "seg")[]).map((k) => {
            const c = Math.round(svc.cov[k] * 100);
            return (
              <div key={k}>
                <div className="flex justify-between text-[11px] font-extrabold">
                  <span className="text-sky-100/90">{SVC_LABEL[k]}</span>
                  <span className={c >= 100 ? "text-grass-400" : c >= 50 ? "text-sun-300" : "text-coral-400"}>{c}%</span>
                </div>
                <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-night-950">
                  <div className={`h-full rounded-full ${c >= 100 ? "bg-grass-400" : c >= 50 ? "bg-sun-400" : "bg-coral-400"}`} style={{ width: `${c}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* distrito atual + próximo */}
      <div className="rounded-2xl border border-night-600 bg-night-800/80 px-3 py-2.5">
        <div className="flex items-center justify-between">
          <span className="font-display text-[14px] tracking-wide text-sky-50">Distritos</span>
          <span className="text-[11px] font-extrabold text-sky-200/60">
            {s.districts}/{DISTRICTS.length}
          </span>
        </div>
        <div className="mt-1.5 flex flex-wrap gap-1">
          {DISTRICTS.map((d, i) => (
            <span
              key={d.id}
              className={`rounded-md px-2 py-0.5 text-[10px] font-extrabold ${
                i < s.districts ? "bg-grass-500/25 text-grass-400" : i === s.districts ? "bg-sun-500/25 text-sun-300" : "bg-night-700 text-sky-200/40"
              }`}
            >
              {d.nome}
            </span>
          ))}
        </div>
        {next && (
          <div className="mt-2.5 flex items-center gap-2.5 rounded-xl border border-sun-500/40 bg-night-900/70 px-3 py-2">
            <IconMap className="h-6 w-6 shrink-0 text-sun-400" />
            <div className="min-w-0 flex-1">
              <div className="font-display text-[13px] tracking-wide text-sun-300">{next.nome}</div>
              <div className="text-[10px] font-bold text-sky-200/60">
                Requer nível {next.levelReq}
                {s.level < next.levelReq ? ` (atual: ${s.level})` : ""} • {next.desc}
              </div>
            </div>
            <button
              onClick={g.buyDistrict}
              disabled={!canDistrict}
              className={`btn-chunky shrink-0 rounded-xl px-3 py-2 text-[11px] font-extrabold ${
                canDistrict ? "bg-gradient-to-b from-sun-400 to-sun-600 text-night-950" : "bg-night-700 text-sky-200/40"
              }`}
              style={canDistrict ? { boxShadow: "0 3px 0 #92400e" } : undefined}
            >
              {money(next.custo)}
            </button>
          </div>
        )}
      </div>

      {/* prestígio */}
      <div className="rounded-2xl border border-sun-500/40 bg-gradient-to-b from-night-800 to-night-900 px-3 py-2.5">
        <div className="flex items-center gap-2">
          <IconStar className="h-5 w-5 text-sun-400" />
          <span className="font-display text-[14px] tracking-wide text-sun-300">Renascimento da Cidade</span>
        </div>
        <p className="mt-1 text-[11px] font-bold leading-4 text-sky-200/70">
          Recomece do zero em troca de <span className="text-sun-300">Estrelas de Urbanista</span>: +10% de renda permanente cada.
          {s.stars > 0 && ` Você tem ${s.stars} estrela${s.stars > 1 ? "s" : ""} (+${s.stars * 10}%).`}
        </p>
        <button
          onClick={g.doPrestige}
          disabled={!g.prestigeReady() || gain < 1}
          className={`btn-chunky mt-2 w-full rounded-xl py-2 font-display text-[13px] tracking-wide ${
            g.prestigeReady() && gain >= 1 ? "bg-gradient-to-b from-sun-400 to-sun-600 text-night-950" : "bg-night-700 text-sky-200/40"
          }`}
          style={g.prestigeReady() && gain >= 1 ? { boxShadow: "0 3px 0 #92400e" } : undefined}
        >
          {g.prestigeReady() && gain >= 1
            ? `RENASCER • +${gain} ESTRELA${gain > 1 ? "S" : ""}`
            : `RENASCER • ganhe §${fmt(1e9)} nesta era (${fmt(s.runEarned)})`}
        </button>
      </div>

      {/* estatísticas */}
      <div className="grid grid-cols-2 gap-2">
        <Stat label="Ganhos totais" value={money(snap.ganhoTotal)} />
        <Stat label="Prédios" value={fmt(snap.prediosTotal)} />
        <Stat label="Tipos construídos" value={`${snap.tiposUnicos}/${BUILDINGS.length}`} />
        <Stat label="Toques de imposto" value={fmt(snap.toques)} />
      </div>

      <button
        onClick={() => {
          if (!resetArm) {
            setResetArm(true);
            window.setTimeout(() => setResetArm(false), 2500);
          } else {
            g.resetGame();
            setResetArm(false);
          }
        }}
        className={`btn-chunky flex items-center justify-center gap-2 rounded-xl border-2 px-3 py-2 font-display text-[12px] tracking-wide ${
          resetArm ? "border-coral-500 bg-coral-600/40 text-white" : "border-night-600 bg-night-800 text-sky-200/60"
        }`}
      >
        <IconRestart className="h-4 w-4" />
        {resetArm ? "TOQUE DE NOVO PARA CONFIRMAR" : "REINICIAR TUDO"}
      </button>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-night-700 bg-night-800/60 px-3 py-2">
      <div className="text-[9px] font-bold uppercase tracking-widest text-sky-200/40">{label}</div>
      <div className="font-display text-[15px] tracking-wide text-sky-100">{value}</div>
    </div>
  );
}

function MissionsTab({
  g,
  snap,
  missionReady,
}: {
  g: G;
  snap: ReturnType<G["makeSnap"]>;
  missionReady: boolean;
}) {
  const s = g.stRef.current;
  const mission = g.currentMission();
  const doneCount = s.missionsClaimed.length;
  return (
    <div className="flex flex-col gap-2.5">
      {mission ? (
        <div
          className={`rounded-2xl border-2 px-3 py-3 ${missionReady ? "border-grass-400 bg-grass-500/10" : "border-night-600 bg-night-800/80"}`}
        >
          <div className="text-[9px] font-bold uppercase tracking-widest text-sky-200/40">
            Missão {doneCount + 1} de {MISSIONS.length}
          </div>
          <div className="mt-1 font-display text-[16px] tracking-wide text-sky-50">{mission.nome}</div>
          <div className="text-[12px] font-bold text-sky-200/70">{mission.desc}</div>
          <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-night-950">
            <div
              className={`h-full rounded-full transition-all duration-500 ${missionReady ? "bg-grass-400" : "bg-sky-pop"}`}
              style={{ width: `${Math.min(100, mission.progresso(snap) * 100)}%` }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[12px] font-extrabold text-sun-300">
              <IconCoin className="h-4 w-4" />
              {money(mission.reward)}
            </span>
            <button
              onClick={g.claimMission}
              disabled={!missionReady}
              className={`btn-chunky rounded-xl px-4 py-2 font-display text-[13px] tracking-wide ${
                missionReady ? "animate-pulse-soft bg-gradient-to-b from-grass-400 to-grass-600 text-night-950" : "bg-night-700 text-sky-200/40"
              }`}
              style={missionReady ? { boxShadow: "0 3px 0 #14532d" } : undefined}
            >
              {missionReady ? "COLETAR" : "EM PROGRESSO"}
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-night-700 bg-night-800/60 px-3 py-4 text-center text-[12px] font-bold text-sky-200/60">
          Todas as missões concluídas. Você é uma lenda urbana!
        </div>
      )}

      {/* conquistas */}
      <div className="rounded-2xl border border-night-600 bg-night-800/80 px-3 py-2.5">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 font-display text-[14px] tracking-wide text-sky-50">
            <IconTrophy className="h-4 w-4 text-sun-400" />
            Conquistas
          </span>
          <span className="text-[11px] font-extrabold text-sky-200/60">
            {s.achievements.length}/{ACHIEVEMENTS.length} • +{s.achievements.length * 2}% renda
          </span>
        </div>
        <div className="mt-2 grid grid-cols-1 gap-1.5">
          {ACHIEVEMENTS.map((a) => {
            const ok = s.achievements.includes(a.id);
            return (
              <div
                key={a.id}
                className={`flex items-center gap-2 rounded-lg px-2 py-1.5 ${ok ? "bg-grass-500/10" : "bg-night-950/40 opacity-60"}`}
              >
                <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-md ${ok ? "bg-grass-500/30 text-grass-400" : "bg-night-700 text-sky-200/40"}`}>
                  {ok ? <IconCheck className="h-3.5 w-3.5" /> : <IconLock className="h-3.5 w-3.5" />}
                </span>
                <div className="min-w-0">
                  <div className={`truncate text-[12px] font-extrabold ${ok ? "text-grass-400" : "text-sky-200/60"}`}>{a.nome}</div>
                  <div className="truncate text-[10px] font-bold text-sky-200/45">{a.desc}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
