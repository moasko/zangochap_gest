"use client";

// Bilan du mois pour l'écran de l'équipe : diaporama plein écran qui enchaîne
// bilan global → bilan de chaque équipe → bilan de chaque personne → champions.
// Flèches ← →, Espace (pause), F (plein écran). Les commandes disparaissent
// quand la souris ne bouge plus.

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AnimatePresence, animate, motion } from "framer-motion";
import { Award, ChevronLeft, ChevronRight, Maximize2, Minimize2, Pause, Play, TrendingDown, TrendingUp, X } from "lucide-react";
import { evolution, RECAP_PATH, type RecapData, type RecapMetric, type RecapPerson, type RecapTeam, type TeamKey } from "@/modules/monthly-recap/recap";
import "./recap.css";

type Slide =
  | { kind: "intro" }
  | { kind: "global" }
  | { kind: "team"; team: RecapTeam }
  | { kind: "person"; team: RecapTeam; person: RecapPerson }
  | { kind: "outro" }
  | { kind: "empty" };

const DURATIONS: Record<Slide["kind"], number> = { intro: 7, global: 13, team: 12, person: 9, outro: 14, empty: 20 };

const TEAM_COLORS: Record<TeamKey, { accent: string; soft: string }> = {
  commercial: { accent: "#FF6B2C", soft: "#FFB38F" },
  livreur: { accent: "#22C55E", soft: "#86EFAC" },
  packing: { accent: "#38BDF8", soft: "#BAE6FD" },
  collection: { accent: "#A78BFA", soft: "#DDD6FE" },
};
const BRAND = { accent: "#FF6B2C", soft: "#FFB38F" };
const EASE = [0.16, 1, 0.3, 1] as const;

function formatValue(kind: RecapMetric["kind"], value: number) {
  if (kind === "percent") return `${Math.round(value)} %`;
  return new Intl.NumberFormat("fr-FR").format(Math.round(value));
}

function slideColors(slide: Slide) {
  return slide.kind === "team" || slide.kind === "person" ? TEAM_COLORS[slide.team.key] : BRAND;
}

// ---------- Petits éléments animés ----------

function CountUp({ value, kind, delay = 0, duration = 1.8 }: { value: number; kind: RecapMetric["kind"]; delay?: number; duration?: number }) {
  const [display, setDisplay] = useState(0);
  useEffect(() => {
    const controls = animate(0, value, { duration, delay, ease: EASE, onUpdate: setDisplay });
    return () => controls.stop();
  }, [value, delay, duration]);
  return <span className="tabular-nums">{formatValue(kind, display)}</span>;
}

function Delta({ current, previous, kind, label, delay = 0 }: { current: number; previous: number; kind: RecapMetric["kind"]; label: string; delay?: number }) {
  let text: string;
  let direction: number;
  if (kind === "percent") {
    if (!previous && !current) return null;
    const points = Math.round(current - previous);
    direction = Math.sign(points);
    text = `${points > 0 ? "+" : ""}${points} pt${Math.abs(points) > 1 ? "s" : ""}`;
  } else {
    const change = evolution(current, previous);
    if (change === null) return null;
    direction = Math.sign(change);
    text = `${change > 0 ? "+" : ""}${change} %`;
  }
  const tone = direction > 0 ? "bg-emerald-400/15 text-emerald-300" : direction < 0 ? "bg-rose-400/15 text-rose-300" : "bg-white/10 text-white/70";
  return (
    <motion.span
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: delay + 1.2, duration: 0.5, ease: EASE }}
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[clamp(0.7rem,0.9vw,1rem)] font-bold ${tone}`}
    >
      {direction > 0 ? <TrendingUp size={14} /> : direction < 0 ? <TrendingDown size={14} /> : null}
      {text} <span className="font-semibold opacity-70">vs {label}</span>
    </motion.span>
  );
}

function Ring({ value, color, label, delay = 0 }: { value: number; color: string; label: string; delay?: number }) {
  const safe = Math.max(0, Math.min(100, value));
  return (
    <div className="relative flex flex-col items-center gap-3">
      <div className="relative w-[clamp(140px,14vw,260px)] aspect-square">
        <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
          <circle cx="60" cy="60" r="52" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="10" />
          <motion.circle
            cx="60" cy="60" r="52" fill="none" stroke={color} strokeWidth="10" strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: safe / 100 }}
            transition={{ delay: delay + 0.3, duration: 1.8, ease: EASE }}
            style={{ filter: `drop-shadow(0 0 12px ${color}88)` }}
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center text-[clamp(1.8rem,3vw,3.6rem)] font-black">
          <CountUp value={safe} kind="percent" delay={delay + 0.3} />
        </div>
      </div>
      <div className="text-[clamp(0.8rem,1vw,1.2rem)] font-bold uppercase tracking-[0.2em] text-white/60">{label}</div>
    </div>
  );
}

function Avatar({ person, color, size, delay = 0 }: { person: RecapPerson; color: string; size: string; delay?: number }) {
  return (
    <motion.div
      initial={{ scale: 0.4, opacity: 0, rotate: -12 }}
      animate={{ scale: 1, opacity: 1, rotate: 0 }}
      transition={{ delay, type: "spring", stiffness: 160, damping: 16 }}
      className="relative shrink-0 rounded-full p-[4px]"
      style={{ width: size, height: size, background: `conic-gradient(from 180deg, ${color}, #ffffff55, ${color})` }}
    >
      <div className="w-full h-full rounded-full bg-[#11131A] flex items-center justify-center font-black text-white" style={{ fontSize: `calc(${size} * 0.36)` }}>
        {person.initials}
      </div>
    </motion.div>
  );
}

function Kicker({ children, color, delay = 0 }: { children: React.ReactNode; color: string; delay?: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay, duration: 0.6, ease: EASE }}
      className="flex items-center gap-3 text-[clamp(0.8rem,1.1vw,1.3rem)] font-extrabold uppercase tracking-[0.3em]"
      style={{ color }}
    >
      <span className="h-[3px] w-10 rounded-full" style={{ background: color }} />
      {children}
    </motion.div>
  );
}

function MetricCard({ metric, delay, previous, comparisonLabel, hero = false, heroSize = "text-[clamp(2.6rem,6vw,7.5rem)]", color }: { metric: RecapMetric; delay: number; previous?: number; comparisonLabel?: string; hero?: boolean; heroSize?: string; color: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 30, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ delay, duration: 0.7, ease: EASE }}
      className={`relative overflow-hidden rounded-[28px] border border-white/10 bg-white/[0.04] backdrop-blur-md ${hero ? "p-[clamp(20px,2.4vw,44px)]" : "p-[clamp(16px,1.6vw,30px)]"}`}
    >
      <div className="absolute -top-16 -right-16 w-40 h-40 rounded-full opacity-25 blur-3xl" style={{ background: color }} />
      <div className="text-[clamp(0.75rem,0.95vw,1.15rem)] font-bold uppercase tracking-[0.18em] text-white/55">{metric.label}</div>
      <div className={`mt-2 whitespace-nowrap font-black leading-none ${hero ? heroSize : "text-[clamp(1.4rem,2.3vw,3.2rem)]"}`}>
        <CountUp value={metric.value} kind={metric.kind} delay={delay} />
      </div>
      {previous !== undefined && comparisonLabel && (
        <div className="mt-4"><Delta current={metric.value} previous={previous} kind={metric.kind} label={comparisonLabel} delay={delay} /></div>
      )}
    </motion.div>
  );
}

// ---------- Diapositives ----------

function IntroSlide({ data }: { data: RecapData }) {
  const words = data.month.label.split(" ");
  return (
    <div className="flex h-full flex-col items-center justify-center text-center">
      <motion.img
        src="/logo.png" alt="ZangoChap"
        initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: EASE }}
        className="h-auto w-[clamp(160px,14vw,280px)]"
      />
      <motion.div
        initial={{ opacity: 0, letterSpacing: "0.8em" }} animate={{ opacity: 1, letterSpacing: "0.35em" }} transition={{ delay: 0.4, duration: 1.2, ease: EASE }}
        className="mt-10 text-[clamp(1rem,1.6vw,2rem)] font-extrabold uppercase text-white/60"
      >
        Bilan du mois
      </motion.div>
      <h1 className="mt-4 flex flex-wrap justify-center gap-x-[0.3em] text-[clamp(4rem,11vw,13rem)] font-black leading-[0.95]">
        {words.map((word, index) => (
          <motion.span
            key={word + index}
            initial={{ opacity: 0, y: 80, rotateX: -60 }}
            animate={{ opacity: 1, y: 0, rotateX: 0 }}
            transition={{ delay: 0.8 + index * 0.25, duration: 1, ease: EASE }}
            className={index === 0 ? "recap-shine-text capitalize" : "text-white/90"}
          >
            {word}
          </motion.span>
        ))}
      </h1>
      <motion.div
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.8, duration: 0.8 }}
        className="mt-10 flex items-center gap-4 text-[clamp(0.9rem,1.3vw,1.6rem)] font-semibold text-white/60"
      >
        <span>Bilan global</span><span className="h-1.5 w-1.5 rounded-full bg-[#FF6B2C]" />
        <span>Bilan par équipe</span><span className="h-1.5 w-1.5 rounded-full bg-[#FF6B2C]" />
        <span>Bilan de chacun</span>
      </motion.div>
      {data.month.inProgress && (
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 2.2 }}
          className="mt-8 rounded-full border border-white/15 px-5 py-2 text-[clamp(0.8rem,1vw,1.2rem)] font-bold text-white/70"
        >
          Mois en cours — chiffres au {new Date(data.month.to).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}
        </motion.div>
      )}
    </div>
  );
}

function GlobalSlide({ data }: { data: RecapData }) {
  const [hero, ...others] = data.global.metrics.map((metric, index) => ({ metric, previous: data.global.previous[index] }));
  // Un chiffre à zéro (ex. emballage non saisi) n'a pas sa place sur l'écran de l'équipe.
  const rest = others.filter((entry) => entry.metric.value > 0);
  return (
    <div className="flex h-full flex-col justify-center gap-[clamp(16px,2.4vw,40px)]">
      <div>
        <Kicker color={BRAND.accent}>Toute l&apos;entreprise</Kicker>
        <motion.h2 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15, duration: 0.7, ease: EASE }} className="mt-3 text-[clamp(2.4rem,5vw,6rem)] font-black leading-none">
          Bilan global
        </motion.h2>
      </div>
      <MetricCard metric={hero.metric} hero delay={0.3} previous={hero.previous} comparisonLabel={data.comparisonLabel} color={BRAND.accent} />
      <div className="grid gap-[clamp(10px,1.2vw,24px)]" style={{ gridTemplateColumns: `repeat(${Math.max(rest.length, 1)}, minmax(0, 1fr))` }}>
        {rest.map(({ metric, previous }, index) => (
          <MetricCard key={metric.label} metric={metric} delay={0.6 + index * 0.12} previous={previous} comparisonLabel={data.comparisonLabel} color={BRAND.accent} />
        ))}
      </div>
    </div>
  );
}

function Podium({ team, color }: { team: RecapTeam; color: string }) {
  const top = team.people.slice(0, 3);
  const order = [top[1], top[0], top[2]].filter(Boolean) as RecapPerson[];
  const heights: Record<number, string> = { 1: "100%", 2: "72%", 3: "52%" };
  return (
    <div className="flex h-full items-end justify-center gap-[clamp(10px,1.4vw,28px)]">
      {order.map((person) => {
        const delay = person.rank === 1 ? 1.4 : person.rank === 2 ? 0.9 : 0.6;
        return (
          <div key={person.id} className="flex h-full w-[clamp(120px,11vw,220px)] flex-col items-center justify-end">
            <Avatar person={person} color={person.rank === 1 ? "#FACC15" : color} size="clamp(64px,6vw,120px)" delay={delay + 0.4} />
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: delay + 0.6 }} className="mt-3 w-full text-center">
              <div className="truncate text-[clamp(0.9rem,1.3vw,1.6rem)] font-extrabold">{person.name}</div>
              <div className="text-[clamp(0.8rem,1.05vw,1.3rem)] font-bold" style={{ color }}>{formatValue(person.main.kind, person.main.value)}</div>
            </motion.div>
            <motion.div
              initial={{ height: 0 }}
              animate={{ height: heights[person.rank] }}
              transition={{ delay, duration: 1, ease: EASE }}
              className="mt-3 flex w-full max-h-[38vh] items-start justify-center rounded-t-[22px] pt-4 text-[clamp(2rem,3.6vw,4.4rem)] font-black"
              style={{
                background: person.rank === 1
                  ? "linear-gradient(180deg, #FACC15, #FACC1522)"
                  : `linear-gradient(180deg, ${color}, ${color}18)`,
                color: person.rank === 1 ? "#1A1400" : "#0B0D12",
              }}
            >
              {person.rank}
            </motion.div>
          </div>
        );
      })}
    </div>
  );
}

function TeamSlide({ team, data }: { team: RecapTeam; data: RecapData }) {
  const colors = TEAM_COLORS[team.key];
  return (
    <div className="grid h-full grid-cols-[1.05fr_1fr] items-center gap-[clamp(20px,4vw,80px)]">
      <div className="flex flex-col gap-[clamp(14px,2vw,32px)]">
        <div>
          <Kicker color={colors.accent}>Bilan d&apos;équipe · {team.people.length} personne{team.people.length > 1 ? "s" : ""}</Kicker>
          <motion.h2 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15, duration: 0.7, ease: EASE }} className="mt-3 text-[clamp(2.2rem,4.6vw,5.6rem)] font-black leading-none">
            {team.title}
          </motion.h2>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }} className="mt-3 text-[clamp(1rem,1.4vw,1.7rem)] font-semibold text-white/55">
            {team.subtitle}
          </motion.p>
        </div>
        <div className="grid grid-cols-2 gap-[clamp(10px,1.2vw,24px)]">
          {team.totals.filter((metric, index) => index === 0 || metric.value > 0).map((metric, index) => (
            <MetricCard
              key={metric.label}
              metric={metric}
              delay={0.4 + index * 0.12}
              previous={index === 0 ? team.previousMainTotal : undefined}
              comparisonLabel={index === 0 ? data.comparisonLabel : undefined}
              color={colors.accent}
            />
          ))}
        </div>
      </div>
      <div className="flex h-[62vh] flex-col">
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }} className="mb-4 text-center text-[clamp(0.8rem,1.1vw,1.3rem)] font-extrabold uppercase tracking-[0.3em] text-white/50">
          Podium · {team.people[0].main.label.toLowerCase()}
        </motion.div>
        <div className="flex-1"><Podium team={team} color={colors.accent} /></div>
      </div>
    </div>
  );
}

function PersonSlide({ team, person, data }: { team: RecapTeam; person: RecapPerson; data: RecapData }) {
  const colors = TEAM_COLORS[team.key];
  // Un indicateur à zéro pour toute l'équipe (ex. rappels non saisis) est masqué.
  const metrics = person.metrics.filter((metric) => team.people.some((other) => other.metrics.some((item) => item.label === metric.label && item.value > 0)));
  const medal = person.rank === 1 ? "#FACC15" : person.rank === 2 ? "#E5E7EB" : person.rank === 3 ? "#F59E0B" : null;
  return (
    <div className="grid h-full grid-cols-[0.9fr_1.1fr] items-center gap-[clamp(24px,4vw,90px)]">
      <div className="flex flex-col items-start">
        <Kicker color={colors.accent}>{team.title} · {person.rank} sur {team.people.length}</Kicker>
        <div className="mt-[clamp(16px,2.4vw,44px)] relative">
          <Avatar person={person} color={medal || colors.accent} size="clamp(150px,15vw,300px)" delay={0.2} />
          <motion.div
            initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} transition={{ delay: 0.9, type: "spring", stiffness: 220, damping: 14 }}
            className="absolute -bottom-2 -right-2 flex h-[clamp(52px,4.6vw,88px)] w-[clamp(52px,4.6vw,88px)] items-center justify-center rounded-full border-4 border-[#0B0D12] text-[clamp(1.1rem,1.8vw,2.2rem)] font-black"
            style={{ background: medal || colors.accent, color: "#0B0D12" }}
          >
            #{person.rank}
          </motion.div>
        </div>
        <motion.h2
          initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45, duration: 0.8, ease: EASE }}
          className="mt-[clamp(16px,2vw,36px)] line-clamp-2 text-[clamp(2.4rem,5vw,6.2rem)] font-black leading-[0.95]"
        >
          {person.name}
        </motion.h2>
        <div className="mt-5 flex flex-wrap gap-3">
          {person.distinctions.map((text, index) => (
            <motion.span
              key={text}
              initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 1.2 + index * 0.2, type: "spring", stiffness: 260, damping: 16 }}
              className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-[clamp(0.85rem,1.1vw,1.35rem)] font-extrabold"
              style={{ background: `${colors.accent}22`, color: colors.soft, boxShadow: `inset 0 0 0 1px ${colors.accent}55` }}
            >
              <Award size={18} /> {text}
            </motion.span>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-[clamp(12px,1.4vw,26px)]">
        <div className="grid grid-cols-[1fr_auto] items-center gap-[clamp(12px,2vw,40px)]">
          <MetricCard metric={person.main} hero heroSize="text-[clamp(2.2rem,4.4vw,5.8rem)]" delay={0.5} previous={person.previousMain} comparisonLabel={data.comparisonLabel} color={colors.accent} />
          <Ring value={person.rate.value} color={colors.accent} label={person.rate.label} delay={0.7} />
        </div>
        <div className="grid gap-[clamp(10px,1.2vw,24px)]" style={{ gridTemplateColumns: `repeat(${Math.max(metrics.length, 1)}, minmax(0, 1fr))` }}>
          {metrics.map((metric, index) => (
            <MetricCard key={metric.label} metric={metric} delay={0.8 + index * 0.12} color={colors.accent} />
          ))}
        </div>
      </div>
    </div>
  );
}

function Confetti() {
  const pieces = useMemo(() => Array.from({ length: 46 }, (_, index) => {
    const seed = (index * 9301 + 49297) % 233280;
    const random = (offset: number) => (((seed + offset * 7919) % 233280) / 233280);
    return {
      left: random(1) * 100,
      delay: random(2) * 4,
      duration: 5 + random(3) * 5,
      size: 6 + random(4) * 8,
      color: ["#FF6B2C", "#FACC15", "#22C55E", "#38BDF8", "#A78BFA", "#ffffff"][index % 6],
      drift: (random(5) - 0.5) * 160,
    };
  }), []);
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {pieces.map((piece, index) => (
        <motion.span
          key={index}
          className="absolute top-[-5%] rounded-[2px]"
          style={{ left: `${piece.left}%`, width: piece.size, height: piece.size * 0.45, background: piece.color }}
          initial={{ y: "-10vh", x: 0, rotate: 0, opacity: 0 }}
          animate={{ y: "110vh", x: piece.drift, rotate: 720, opacity: [0, 1, 1, 0.8] }}
          transition={{ delay: piece.delay, duration: piece.duration, repeat: Infinity, ease: "linear" }}
        />
      ))}
    </div>
  );
}

function OutroSlide({ data }: { data: RecapData }) {
  return (
    <div className="relative flex h-full flex-col items-center justify-center text-center">
      <Confetti />
      <Kicker color={BRAND.accent}>Champions de {data.month.shortLabel}</Kicker>
      <motion.h2 initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.2, duration: 0.9, ease: EASE }} className="mt-4 text-[clamp(3rem,7vw,8.5rem)] font-black leading-none">
        <span className="recap-shine-text">Bravo à toute l&apos;équipe</span>
      </motion.h2>
      <div className="mt-[clamp(24px,4vw,70px)] flex flex-wrap justify-center gap-[clamp(14px,2vw,40px)]">
        {data.teams.map((team, index) => {
          const champion = team.people[0];
          const colors = TEAM_COLORS[team.key];
          return (
            <motion.div
              key={team.key}
              initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.9 + index * 0.2, duration: 0.7, ease: EASE }}
              className="flex w-[clamp(180px,17vw,320px)] flex-col items-center rounded-[28px] border border-white/10 bg-white/[0.04] p-[clamp(16px,1.6vw,30px)] backdrop-blur-md"
            >
              <Avatar person={champion} color={colors.accent} size="clamp(70px,6vw,120px)" delay={1.1 + index * 0.2} />
              <div className="mt-4 text-[clamp(0.7rem,0.85vw,1rem)] font-extrabold uppercase tracking-[0.2em]" style={{ color: colors.accent }}>{team.title}</div>
              <div className="mt-1 w-full truncate text-[clamp(1rem,1.5vw,1.9rem)] font-black">{champion.name}</div>
              <div className="mt-1 text-[clamp(0.85rem,1.1vw,1.35rem)] font-bold text-white/70">{formatValue(champion.main.kind, champion.main.value)} {champion.main.label.toLowerCase()}</div>
            </motion.div>
          );
        })}
      </div>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2 }} className="mt-[clamp(20px,3vw,50px)] text-[clamp(1rem,1.5vw,1.8rem)] font-semibold text-white/60">
        Merci pour votre travail. On fait encore mieux le mois prochain !
      </motion.p>
    </div>
  );
}

function EmptySlide({ data }: { data: RecapData }) {
  return (
    <div className="flex h-full flex-col items-center justify-center text-center">
      <Kicker color={BRAND.accent}>Bilan de {data.month.label}</Kicker>
      <h2 className="mt-4 text-[clamp(2.4rem,5vw,6rem)] font-black">Pas encore d&apos;activité</h2>
      <p className="mt-4 text-[clamp(1rem,1.4vw,1.7rem)] text-white/60">Les chiffres apparaîtront dès les premières commandes du mois.</p>
    </div>
  );
}

// ---------- Diaporama ----------

export default function RecapShow({ data, months }: { data: RecapData; months: { key: string; label: string }[] }) {
  const router = useRouter();
  const slides = useMemo<Slide[]>(() => {
    if (data.teams.length === 0 && data.global.metrics.every((metric) => !metric.value)) return [{ kind: "empty" }];
    const list: Slide[] = [{ kind: "intro" }, { kind: "global" }];
    for (const team of data.teams) {
      list.push({ kind: "team", team });
      for (const person of team.people) list.push({ kind: "person", team, person });
    }
    if (data.teams.length > 0) list.push({ kind: "outro" });
    return list;
  }, [data]);

  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [idle, setIdle] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const current = slides[Math.min(index, slides.length - 1)];
  const colors = slideColors(current);

  const go = useCallback((delta: number) => {
    const next = (Math.min(index, slides.length - 1) + delta + slides.length) % slides.length;
    // Mois en cours : chiffres rafraîchis à chaque tour complet du diaporama.
    if (delta > 0 && next === 0 && data.month.inProgress) router.refresh();
    setIndex(next);
  }, [index, slides.length, data.month.inProgress, router]);

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.().catch(() => undefined);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLSelectElement) return;
      if (event.key === "ArrowRight") go(1);
      else if (event.key === "ArrowLeft") go(-1);
      else if (event.key === " ") { event.preventDefault(); setPaused((value) => !value); }
      else if (event.key.toLowerCase() === "f") toggleFullscreen();
    };
    const onFullscreen = () => setIsFullscreen(Boolean(document.fullscreenElement));
    window.addEventListener("keydown", onKey);
    document.addEventListener("fullscreenchange", onFullscreen);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("fullscreenchange", onFullscreen);
    };
  }, [go, toggleFullscreen]);

  // Commandes et curseur masqués après 3 s sans mouvement de souris.
  useEffect(() => {
    let timer = window.setTimeout(() => setIdle(true), 3000);
    const wake = () => {
      setIdle(false);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setIdle(true), 3000);
    };
    window.addEventListener("mousemove", wake);
    window.addEventListener("touchstart", wake);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("mousemove", wake);
      window.removeEventListener("touchstart", wake);
    };
  }, []);

  // L'écran de la télé ne doit pas se mettre en veille pendant le diaporama.
  useEffect(() => {
    type WakeLock = { release: () => Promise<void> };
    let lock: WakeLock | null = null;
    const request = async () => {
      try {
        lock = await (navigator as Navigator & { wakeLock?: { request: (type: "screen") => Promise<WakeLock> } }).wakeLock?.request("screen") ?? null;
      } catch {
        lock = null;
      }
    };
    void request();
    const onVisible = () => { if (document.visibilityState === "visible") void request(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      void lock?.release().catch(() => undefined);
    };
  }, []);

  const sectionLabel = current.kind === "team" || current.kind === "person" ? current.team.title : current.kind === "global" ? "Bilan global" : current.kind === "outro" ? "Champions" : "";
  const sections = ["Bilan global", ...data.teams.map((team) => team.title), "Champions"];

  return (
    <div className={`fixed inset-0 z-[2147483000] overflow-hidden bg-[#0B0D12] text-white ${idle ? "cursor-none" : ""}`}>
      {/* Fond animé aux couleurs de l'équipe affichée */}
      <div className="recap-grid-bg absolute inset-0" />
      <motion.div
        className="absolute -left-[15%] -top-[25%] h-[70vh] w-[70vh] rounded-full blur-[120px]"
        animate={{ backgroundColor: colors.accent, x: [0, 80, 0], y: [0, 40, 0], opacity: 0.32 }}
        transition={{ backgroundColor: { duration: 1.2 }, x: { duration: 18, repeat: Infinity, ease: "easeInOut" }, y: { duration: 14, repeat: Infinity, ease: "easeInOut" } }}
      />
      <motion.div
        className="absolute -bottom-[30%] -right-[10%] h-[80vh] w-[80vh] rounded-full blur-[140px]"
        animate={{ backgroundColor: colors.soft, x: [0, -60, 0], y: [0, -50, 0], opacity: 0.16 }}
        transition={{ backgroundColor: { duration: 1.2 }, x: { duration: 22, repeat: Infinity, ease: "easeInOut" }, y: { duration: 16, repeat: Infinity, ease: "easeInOut" } }}
      />

      {/* En-tête */}
      <div className="absolute left-0 right-0 top-0 z-10 flex items-center justify-between px-[clamp(20px,3.4vw,72px)] pt-[clamp(16px,2.4vh,40px)]">
        <img src="/logo.png" alt="ZangoChap" className="h-auto w-[clamp(110px,8vw,170px)] opacity-90" />
        <div className="text-[clamp(0.8rem,1vw,1.2rem)] font-bold uppercase tracking-[0.25em] text-white/50">
          Bilan · <span className="text-white/80">{data.month.label}</span>{data.month.inProgress ? " · en cours" : ""}
        </div>
      </div>

      {/* Diapositive */}
      <div className="absolute inset-0 px-[clamp(20px,4.4vw,96px)] pb-[clamp(60px,9vh,120px)] pt-[clamp(70px,11vh,140px)]">
        {/* Fondu enchaîné (sans mode « wait », qui reste bloqué si on change vite de diapositive). */}
        <div className="relative h-full">
        <AnimatePresence initial={false}>
          <motion.div
            key={index}
            className="absolute inset-0"
            initial={{ opacity: 0, y: 30, filter: "blur(14px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)", transition: { delay: 0.25, duration: 0.6, ease: EASE } }}
            exit={{ opacity: 0, y: -24, filter: "blur(14px)", transition: { duration: 0.4, ease: EASE } }}
          >
            {current.kind === "intro" && <IntroSlide data={data} />}
            {current.kind === "global" && <GlobalSlide data={data} />}
            {current.kind === "team" && <TeamSlide team={current.team} data={data} />}
            {current.kind === "person" && <PersonSlide team={current.team} person={current.person} data={data} />}
            {current.kind === "outro" && <OutroSlide data={data} />}
            {current.kind === "empty" && <EmptySlide data={data} />}
          </motion.div>
        </AnimatePresence>
        </div>
      </div>

      {/* Pied : sections et progression */}
      <div className="absolute bottom-0 left-0 right-0 z-10 px-[clamp(20px,3.4vw,72px)] pb-[clamp(14px,2.2vh,32px)]">
        {slides.length > 1 && (
          <div className="mb-3 flex items-center gap-[clamp(10px,1.4vw,28px)] text-[clamp(0.7rem,0.85vw,1rem)] font-extrabold uppercase tracking-[0.18em]">
            {sections.map((section) => (
              <span key={section} className="transition-colors duration-500" style={{ color: section === sectionLabel ? colors.accent : "rgba(255,255,255,0.3)" }}>
                {section}
              </span>
            ))}
            <span className="ml-auto tabular-nums text-white/35">{index + 1} / {slides.length}</span>
          </div>
        )}
        <div className="h-[4px] w-full overflow-hidden rounded-full bg-white/10">
          <div
            key={`${index}-${slides.length}`}
            className="recap-progress h-full w-full rounded-full"
            style={{ background: colors.accent, animationDuration: `${DURATIONS[current.kind]}s`, animationPlayState: paused || slides.length < 2 ? "paused" : "running" }}
            onAnimationEnd={() => go(1)}
          />
        </div>
      </div>

      {/* Commandes (masquées quand la souris ne bouge plus) */}
      <motion.div
        animate={{ opacity: idle ? 0 : 1, y: idle ? 16 : 0 }}
        transition={{ duration: 0.4 }}
        className={`absolute bottom-[clamp(56px,8vh,100px)] right-[clamp(20px,3.4vw,72px)] z-20 flex items-center gap-2 rounded-2xl border border-white/10 bg-black/60 p-2 backdrop-blur-md ${idle ? "pointer-events-none" : ""}`}
      >
        <select
          aria-label="Mois du bilan"
          value={data.month.key}
          onChange={(event) => { setIndex(0); router.push(`${RECAP_PATH}?mois=${event.target.value}`); }}
          className="h-9 rounded-xl border border-white/10 bg-white/10 px-3 text-sm font-bold capitalize text-white outline-none"
        >
          {months.map((month) => <option key={month.key} value={month.key} className="text-black">{month.label}</option>)}
        </select>
        <button type="button" onClick={() => go(-1)} aria-label="Diapositive précédente" className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 hover:bg-white/20"><ChevronLeft size={18} /></button>
        <button type="button" onClick={() => setPaused((value) => !value)} aria-label={paused ? "Lecture" : "Pause"} className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 hover:bg-white/20">{paused ? <Play size={16} /> : <Pause size={16} />}</button>
        <button type="button" onClick={() => go(1)} aria-label="Diapositive suivante" className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 hover:bg-white/20"><ChevronRight size={18} /></button>
        <button type="button" onClick={toggleFullscreen} aria-label={isFullscreen ? "Quitter le plein écran" : "Plein écran"} title="Plein écran (F)" className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 hover:bg-white/20">{isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}</button>
        <Link href="/zangochap-manager/admin/performance" aria-label="Fermer le bilan" title="Fermer" className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-red-500"><X size={16} /></Link>
      </motion.div>
    </div>
  );
}
