"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  annotateLoadText,
  api,
  appendLoad,
  basisSentence,
  isPercentColumn,
  percentContexts,
  resolvePercentLoad,
  soleBasis,
  useQuery,
  type LoadScope,
  type ResolvedLoad,
} from "@transcend/convex";
import {
  wodCategoryLabels,
  type StoredWod,
  type WodBlock,
  type WodMovement,
  type WodSection,
  type WodVariant,
} from "@/lib/wod";

const DEFAULT_VARIANT_ID = "standard";

function formatClock(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

function minuteLabel(totalSeconds: number) {
  if (totalSeconds % 60 === 0) return `${totalSeconds / 60} min`;
  return formatClock(totalSeconds);
}

function sectionKindLabel(type: string) {
  if (type === "warmup") return "WARM-UP";
  return type.replace(/[-_]/g, " ").toUpperCase();
}

function movementParts(movement: WodMovement, scope: LoadScope) {
  const subtitle: string[] = [];
  let quantity: string | null = null;

  if (movement.distance != null) {
    quantity = String(movement.distance);
    if (movement.unit) subtitle.push(movement.unit);
  } else if (movement.repsPerSide != null) {
    quantity = String(movement.repsPerSide);
    subtitle.push("per side");
  } else if (movement.reps != null) {
    quantity = String(movement.reps);
    if (movement.perSide) subtitle.push("per side");
  }

  if (movement.weight) {
    subtitle.unshift(
      `${movement.weight.male}/${movement.weight.female} ${movement.weight.unit}`,
    );
  }
  if (movement.prescription) {
    subtitle.push(
      annotateLoadText(
        movement.prescription,
        [movement.name, scope.sectionTitle, scope.notes],
        scope.maxes,
      ),
    );
  }

  return {
    quantity,
    subtitle: subtitle.length > 0 ? subtitle.join(" · ") : null,
  };
}

function formatCell(key: string, value: string | number | undefined) {
  if (value == null) return "—";
  if (typeof value === "number" && key.toLowerCase().includes("percent")) {
    return `${value}%`;
  }
  return String(value);
}

function defaultVariantId(options: readonly WodVariant[]) {
  return (
    options.find((option) => option.id === DEFAULT_VARIANT_ID)?.id ??
    options[0]?.id ??
    ""
  );
}

function DetailLine({
  quantity,
  title,
  subtitle,
}: {
  quantity: string | null;
  title: string;
  subtitle: string | null;
}) {
  const wide = quantity != null && quantity.length > 2;
  return (
    <div className="flex items-center gap-4 border-b border-zinc-800 py-4">
      <p
        className={`font-semibold tabular-nums ${
          wide ? "min-w-16 text-2xl" : "w-16 text-4xl leading-none"
        }`}
      >
        {quantity ?? ""}
      </p>
      <div className="min-w-0 flex-1">
        <p className="text-xl font-semibold leading-7">{title}</p>
        {subtitle ? (
          <p className="mt-1 text-base leading-6 text-zinc-500">{subtitle}</p>
        ) : null}
      </div>
    </div>
  );
}

function MovementRows({
  movements,
  scope,
}: {
  movements: readonly WodMovement[];
  scope: LoadScope;
}) {
  return (
    <div>
      {movements.map((movement, index) => {
        const parts = movementParts(movement, scope);
        return (
          <DetailLine
            key={`${movement.name}-${index}`}
            quantity={parts.quantity}
            title={movement.name}
            subtitle={parts.subtitle}
          />
        );
      })}
    </div>
  );
}

function VariantPicker({
  options,
  selectedId,
  onSelect,
}: {
  options: readonly WodVariant[];
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((option) => {
        const selected = option.id === selectedId;
        return (
          <button
            key={option.id}
            type="button"
            aria-pressed={selected}
            onClick={() => onSelect(option.id)}
            className={`cursor-pointer rounded-full px-4 py-2 text-base font-semibold ${
              selected
                ? "bg-zinc-800 text-white"
                : "text-zinc-300 hover:bg-zinc-900 hover:text-white"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

function protocolPills(block: Extract<WodBlock, { type: "protocol" }>) {
  const pills: string[] = [];
  if (block.intervalSeconds != null) {
    pills.push(`Every ${minuteLabel(block.intervalSeconds)}`);
  }
  if (block.targetSeconds) {
    const { min, max } = block.targetSeconds;
    pills.push(
      min % 60 === 0 && max % 60 === 0
        ? `Target ${min / 60}–${max / 60} min`
        : `Target ${formatClock(min)}–${formatClock(max)}`,
    );
  }
  if (block.timeCapSeconds != null) {
    pills.push(`Cap ${minuteLabel(block.timeCapSeconds)}`);
  }
  return pills;
}

function setRowTitle(
  column: { key: string; label: string } | undefined,
  row: Record<string, string | number>,
) {
  if (!column) return "";
  const cell = formatCell(column.key, row[column.key]);
  const label = column.label.trim().toLowerCase();
  if (!label || !/^\d+$/.test(cell)) return cell;
  return `${cell} ${label}`;
}

function WodBlockView({
  block,
  selectedVariantId,
  onSelectVariant,
  scope,
}: {
  block: WodBlock;
  selectedVariantId?: string;
  onSelectVariant?: (id: string) => void;
  scope: LoadScope;
}) {
  switch (block.type) {
    case "heading":
      return <h3 className="text-2xl font-semibold">{block.text}</h3>;
    case "movementList":
      return <MovementRows movements={block.items} scope={scope} />;
    case "movementComplex":
      return (
        <div className="space-y-2">
          {block.label ? (
            <p className="text-base text-zinc-500">{block.label}</p>
          ) : null}
          <MovementRows movements={block.movements} scope={scope} />
        </div>
      );
    case "protocol": {
      const pills = protocolPills(block);
      return (
        <div className="space-y-3">
          <h3 className="text-2xl font-semibold">{block.label}</h3>
          {pills.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {pills.map((pill) => (
                <span
                  key={pill}
                  className="rounded-lg bg-zinc-900 px-3 py-1.5 text-sm text-zinc-300"
                >
                  {pill}
                </span>
              ))}
            </div>
          ) : null}
        </div>
      );
    }
    case "setTable": {
      const setColumn = block.columns.find((column) => column.key === "set");
      const rest = block.columns.filter((column) => column.key !== "set");
      const liftColumn = block.columns.find((column) => column.key === "lift");
      const prepared = block.rows.map((row) => {
        const rowLift = liftColumn ? String(row[liftColumn.key] ?? "") : "";
        const loadFor = (key: string) =>
          isPercentColumn(key)
            ? resolvePercentLoad(
                row[key],
                percentContexts(row[key], rowLift, scope),
                scope.maxes,
              )
            : null;
        const titleColumn = rest[0];
        return {
          row,
          titleLoad: titleColumn ? loadFor(titleColumn.key) : null,
          subtitleParts: rest.slice(1).map((column) => ({
            plain: formatCell(column.key, row[column.key]),
            load: loadFor(column.key),
          })),
        };
      });
      const loads = prepared.flatMap((item) =>
        [item.titleLoad, ...item.subtitleParts.map((part) => part.load)].filter(
          (load): load is ResolvedLoad => load != null,
        ),
      );
      const shared = soleBasis(loads);
      const withBasis = shared == null;
      return (
        <div>
          {prepared.map((item, index) => {
            const subtitle = item.subtitleParts
              .map((part) => appendLoad(part.plain, part.load, withBasis))
              .join(" · ");
            return (
              <DetailLine
                key={index}
                quantity={
                  setColumn
                    ? formatCell(setColumn.key, item.row[setColumn.key])
                    : null
                }
                title={appendLoad(
                  setRowTitle(rest[0], item.row),
                  item.titleLoad,
                  withBasis,
                )}
                subtitle={subtitle || null}
              />
            );
          })}
          {shared ? (
            <p className="mt-3 text-sm text-zinc-500">
              {basisSentence(shared)}
            </p>
          ) : null}
        </div>
      );
    }
    case "note":
      return (
        <p className="text-base leading-7 text-zinc-400">
          {annotateLoadText(block.text, [scope.sectionTitle], scope.maxes)}
        </p>
      );
    case "alternative":
      return (
        <div className="space-y-3">
          <div>
            <h3 className="text-2xl font-semibold">{block.label}</h3>
            {block.description ? (
              <p className="mt-1 text-base text-zinc-500">
                {block.description}
              </p>
            ) : null}
          </div>
          <MovementRows movements={block.movements} scope={scope} />
        </div>
      );
    case "variants": {
      const selected =
        block.options.find((option) => option.id === selectedVariantId) ??
        block.options.find(
          (option) => option.id === defaultVariantId(block.options),
        );
      if (!selected) return null;
      return (
        <div className="space-y-3">
          {block.options.length > 1 && onSelectVariant ? (
            <VariantPicker
              options={block.options}
              selectedId={selected.id}
              onSelect={onSelectVariant}
            />
          ) : null}
          <MovementRows movements={selected.movements} scope={scope} />
        </div>
      );
    }
    case "score": {
      const genericTimeLabel =
        block.label === "Total completion time" || block.label === "Total Time";
      const title =
        block.metric === "time" && genericTimeLabel
          ? "Score · Total Time"
          : `Score · ${block.label}`;
      const cap =
        block.timeCapSeconds == null
          ? null
          : block.timeCapSeconds % 60 === 0
            ? `Complete within the ${block.timeCapSeconds / 60}-minute cap`
            : `Complete within ${formatClock(block.timeCapSeconds)}`;
      return (
        <div>
          <p className="text-xl font-semibold">{title}</p>
          {cap ? <p className="mt-1 text-base text-zinc-500">{cap}</p> : null}
        </div>
      );
    }
    default: {
      const unreachable: never = block;
      return unreachable;
    }
  }
}

function sectionScope(
  section: WodSection,
  maxes: LoadScope["maxes"],
): LoadScope {
  return {
    maxes,
    sectionTitle: section.title,
    notes: section.blocks
      .filter((block) => block.type === "note")
      .map((block) => block.text)
      .join(" "),
  };
}

function WodSectionView({
  section,
  index,
  selectedByKey,
  onSelectVariant,
  maxes,
}: {
  section: WodSection;
  index: number;
  selectedByKey: Record<string, string>;
  onSelectVariant: (key: string, id: string) => void;
  maxes: LoadScope["maxes"];
}) {
  const scope = sectionScope(section, maxes);
  return (
    <section>
      <p className="text-xs tracking-[0.16em] text-zinc-500">
        {String(index + 1).padStart(2, "0")} / {sectionKindLabel(section.type)}
      </p>
      <h2 className="mt-1 text-4xl font-semibold tracking-tight sm:text-5xl">
        {section.title}
      </h2>
      <div className="mt-2 h-px bg-zinc-800" />
      <div className="mt-6 space-y-6">
        {section.blocks.map((block, blockIndex) => {
          const variantKey = `${section.id}:${blockIndex}`;
          const selectedVariantId =
            block.type === "variants"
              ? (selectedByKey[variantKey] ?? defaultVariantId(block.options))
              : undefined;
          return (
            <WodBlockView
              key={variantKey}
              block={block}
              scope={scope}
              selectedVariantId={selectedVariantId}
              onSelectVariant={
                block.type === "variants"
                  ? (id) => onSelectVariant(variantKey, id)
                  : undefined
              }
            />
          );
        })}
      </div>
    </section>
  );
}

function FocusedPart({
  wod,
  index,
  selectedByKey,
  onSelectVariant,
  onClose,
  onSelect,
  maxes,
}: {
  wod: StoredWod;
  index: number;
  selectedByKey: Record<string, string>;
  onSelectVariant: (key: string, id: string) => void;
  onClose: () => void;
  onSelect: (index: number) => void;
  maxes: LoadScope["maxes"];
}) {
  const section = wod.sections[index];
  const previous = wod.sections[index - 1];
  const next = wod.sections[index + 1];
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 });
  }, [index]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowRight" && next) onSelect(index + 1);
      if (event.key === "ArrowLeft" && previous) onSelect(index - 1);
    }
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [index, next, onClose, onSelect, previous]);

  if (!section) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={section.title}
      className="fixed inset-0 z-30 flex bg-black"
    >
      <nav
        aria-label="Workout parts"
        className="flex w-16 shrink-0 flex-col border-r border-zinc-900 py-4 sm:w-20"
      >
        {wod.sections.map((item, itemIndex) => {
          const current = itemIndex === index;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={current ? "step" : undefined}
              aria-label={item.title}
              title={item.title}
              onClick={() => onSelect(itemIndex)}
              className={`group flex h-16 cursor-pointer items-center justify-center text-sm font-semibold tabular-nums ${
                current ? "text-white" : "text-zinc-600 hover:text-white"
              }`}
            >
              <span
                className={`flex h-9 w-9 items-center justify-center rounded-full ${
                  current ? "bg-white text-black" : "group-hover:bg-zinc-800"
                }`}
              >
                {String(itemIndex + 1).padStart(2, "0")}
              </span>
            </button>
          );
        })}
      </nav>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-16 items-center justify-end px-4 sm:px-6">
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-2xl leading-none text-zinc-400 hover:bg-zinc-900 hover:text-white"
          >
            ×
          </button>
        </div>
        <div
          ref={scroller}
          className="flex-1 overflow-y-auto px-6 pb-10 sm:px-10"
        >
          <div className="mx-auto max-w-3xl">
            <WodSectionView
              section={section}
              index={index}
              maxes={maxes}
              selectedByKey={selectedByKey}
              onSelectVariant={onSelectVariant}
            />
            <div className="mt-16 flex items-center justify-between gap-6 border-t border-zinc-900 pt-6">
              {previous ? (
                <button
                  type="button"
                  onClick={() => onSelect(index - 1)}
                  className="min-w-0 cursor-pointer truncate text-left text-sm font-medium text-zinc-400 hover:text-white"
                >
                  ‹ {previous.title}
                </button>
              ) : (
                <span />
              )}
              {next ? (
                <button
                  type="button"
                  onClick={() => onSelect(index + 1)}
                  className="min-w-0 cursor-pointer truncate text-right text-sm font-semibold text-white hover:text-zinc-300"
                >
                  {next.title} ›
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  className="cursor-pointer text-sm font-semibold text-white hover:text-zinc-300"
                >
                  Done
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function WodDisplay({ wod }: { wod: StoredWod }) {
  const liftMaxes = useQuery(api.liftMaxes.listLiftMaxes.listLiftMaxes);
  const maxes = useMemo(
    () =>
      (liftMaxes ?? []).map((max) => ({
        name: max.name,
        pounds: max.pounds,
      })),
    [liftMaxes],
  );
  const [focusIndex, setFocusIndex] = useState<number | null>(null);
  const [selectedByKey, setSelectedByKey] = useState<Record<string, string>>(
    {},
  );
  const onSelectVariant = (key: string, id: string) =>
    setSelectedByKey((current) => ({ ...current, [key]: id }));

  return (
    <article className="mx-auto max-w-3xl">
      <p className="text-xs tracking-[0.22em] text-zinc-500">
        {wodCategoryLabels[wod.category].toUpperCase()}
      </p>
      <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">
        {wod.title}
      </h1>
      <div className="mt-10 divide-y divide-zinc-800 border-y border-zinc-800">
        {wod.sections.map((section, index) => (
          <button
            key={section.id}
            type="button"
            onClick={() => setFocusIndex(index)}
            className="group flex w-full cursor-pointer items-center gap-5 px-3 py-5 text-left transition-colors hover:bg-zinc-800"
          >
            <span className="w-8 shrink-0 text-sm tabular-nums text-zinc-500 group-hover:text-white">
              {String(index + 1).padStart(2, "0")}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-xs tracking-[0.16em] text-zinc-500">
                {sectionKindLabel(section.type)}
              </span>
              <span className="mt-1 block text-2xl font-semibold tracking-tight">
                {section.title}
              </span>
            </span>
            <span
              className="text-xl text-zinc-500 transition-colors group-hover:text-white"
              aria-hidden
            >
              ›
            </span>
          </button>
        ))}
      </div>
      {focusIndex != null ? (
        <FocusedPart
          wod={wod}
          index={focusIndex}
          maxes={maxes}
          selectedByKey={selectedByKey}
          onSelectVariant={onSelectVariant}
          onClose={() => setFocusIndex(null)}
          onSelect={setFocusIndex}
        />
      ) : null}
    </article>
  );
}
