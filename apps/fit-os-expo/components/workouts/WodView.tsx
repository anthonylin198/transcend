import { useMemo, useState } from "react";
import {
  annotateLoadText,
  api,
  appendLoad,
  basisSentence,
  isPercentColumn,
  percentContexts,
  resolvePercentLoad,
  soleBasis,
  type LoadScope,
  type ResolvedLoad,
} from "@transcend/convex";
import { useQuery } from "convex/react";
import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, View } from "react-native";
import Eyebrow from "@/components/ui/Eyebrow";
import Text from "@/components/ui/Text";
import {
  wodCategoryLabels,
  type Wod,
  type WodBlock,
  type WodMovement,
  type WodSection,
  type WodVariant,
} from "@/data/wod";
import { useWodBoard, type WodBoard } from "@/components/workouts/wodBoard";

const DEFAULT_VARIANT_ID = "standard";
const lineColor = "#3A3A3C";
const muted = "#8E8E93";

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

function MetaPill({ label, board }: { label: string; board: WodBoard }) {
  return (
    <View
      style={{
        borderRadius: board.display ? 10 : 8,
        backgroundColor: "#2C2C2E",
        paddingHorizontal: board.display ? 14 : 10,
        paddingVertical: board.display ? 8 : 6,
      }}
    >
      <Text
        type="text-medium"
        color="#A1A1AA"
        style={{ fontSize: board.metaSize, lineHeight: board.metaLine }}
      >
        {label}
      </Text>
    </View>
  );
}

function DetailLine({
  quantity,
  title,
  subtitle,
  board,
}: {
  quantity: string | null;
  title: string;
  subtitle: string | null;
  board: WodBoard;
}) {
  const wide = quantity != null && quantity.length > 2;
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: board.rowGap,
        paddingVertical: board.rowPadV,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: lineColor,
      }}
    >
      <Text
        type="text-semibold"
        style={
          wide
            ? {
                minWidth: board.quantityWidth,
                fontSize: board.quantityWideSize,
                lineHeight: board.quantityWideLine,
                fontVariant: ["tabular-nums"],
              }
            : {
                width: board.quantityWidth,
                fontSize: board.quantitySize,
                lineHeight: board.quantityLine,
                fontVariant: ["tabular-nums"],
              }
        }
      >
        {quantity ?? ""}
      </Text>
      <View style={{ flex: 1, gap: board.display ? 4 : 2 }}>
        <Text
          type="text-semibold"
          style={{
            fontSize: board.movementSize,
            lineHeight: board.movementLine,
          }}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text
            type="text-detail"
            color={muted}
            style={{ fontSize: board.detailSize, lineHeight: board.detailLine }}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

function MovementRows({
  movements,
  board,
  scope,
}: {
  movements: readonly WodMovement[];
  board: WodBoard;
  scope: LoadScope;
}) {
  return (
    <View>
      {movements.map((movement, index) => {
        const parts = movementParts(movement, scope);
        return (
          <DetailLine
            key={`${movement.name}-${index}`}
            quantity={parts.quantity}
            title={movement.name}
            subtitle={parts.subtitle}
            board={board}
          />
        );
      })}
    </View>
  );
}

function VariantPicker({
  options,
  selectedId,
  onSelect,
  board,
}: {
  options: readonly WodVariant[];
  selectedId: string;
  onSelect: (id: string) => void;
  board: WodBoard;
}) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        flexWrap: board.display ? "wrap" : "nowrap",
        justifyContent: board.display ? "flex-start" : "space-between",
        gap: board.display ? 10 : 8,
      }}
    >
      {options.map((option) => {
        const selected = option.id === selectedId;
        return (
          <Pressable
            key={option.id}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={option.label}
            onPress={() => onSelect(option.id)}
            style={({ pressed }) => ({
              borderRadius: 999,
              backgroundColor: selected ? "#3A3A3C" : "transparent",
              paddingHorizontal: selected ? (board.display ? 20 : 18) : 8,
              paddingVertical: board.display ? 12 : 10,
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <Text
              type="text-semibold"
              color={selected ? "#FFFFFF" : "#D4D4D4"}
              style={{
                fontSize: board.variantSize,
                lineHeight: board.variantSize + 5,
              }}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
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
  display: boolean,
) {
  if (!column) return "";
  const cell = formatCell(column.key, row[column.key]);
  const label = column.label.trim().toLowerCase();
  if (!display || !label || !/^\d+$/.test(cell)) return cell;
  return `${cell} ${label}`;
}

function WodBlockView({
  block,
  selectedVariantId,
  onSelectVariant,
  board,
  scope,
}: {
  block: WodBlock;
  selectedVariantId?: string;
  onSelectVariant?: (id: string) => void;
  board: WodBoard;
  scope: LoadScope;
}) {
  switch (block.type) {
    case "heading":
      return (
        <Text
          type="text-semibold"
          style={{
            fontSize: board.blockTitleSize,
            lineHeight: board.blockTitleLine,
          }}
        >
          {block.text}
        </Text>
      );
    case "movementList":
      return (
        <MovementRows movements={block.items} board={board} scope={scope} />
      );
    case "movementComplex":
      return (
        <View style={{ gap: board.display ? 10 : 8 }}>
          {block.label ? (
            <Text
              type="text-detail"
              color={muted}
              style={
                board.display
                  ? {
                      fontSize: board.detailSize,
                      lineHeight: board.detailLine,
                    }
                  : undefined
              }
            >
              {block.label}
            </Text>
          ) : null}
          <MovementRows
            movements={block.movements}
            board={board}
            scope={scope}
          />
        </View>
      );
    case "protocol": {
      const pills = protocolPills(block);
      return (
        <View style={{ gap: board.display ? 14 : 12 }}>
          <Text
            type="text-semibold"
            style={{
              fontSize: board.blockTitleSize,
              lineHeight: board.blockTitleLine,
            }}
          >
            {block.label}
          </Text>
          {pills.length > 0 ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {pills.map((pill) => (
                <MetaPill key={pill} label={pill} board={board} />
              ))}
            </View>
          ) : null}
        </View>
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
        <View>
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
                  setRowTitle(rest[0], item.row, board.display),
                  item.titleLoad,
                  withBasis,
                )}
                subtitle={subtitle || null}
                board={board}
              />
            );
          })}
          {shared ? (
            <Text
              type="text-detail"
              color={muted}
              style={{ marginTop: board.display ? 12 : 8 }}
            >
              {basisSentence(shared)}
            </Text>
          ) : null}
        </View>
      );
    }
    case "note":
      return (
        <Text
          type="text-regular"
          color={muted}
          style={
            board.display
              ? {
                  fontSize: board.detailSize + 1,
                  lineHeight: board.detailLine + 6,
                }
              : { lineHeight: 22 }
          }
        >
          {annotateLoadText(block.text, [scope.sectionTitle], scope.maxes)}
        </Text>
      );
    case "alternative":
      return (
        <View style={{ gap: board.display ? 14 : 12 }}>
          <View style={{ gap: 4 }}>
            <Text
              type="text-semibold"
              style={{
                fontSize: board.blockTitleSize,
                lineHeight: board.blockTitleLine,
              }}
            >
              {block.label}
            </Text>
            {block.description ? (
              <Text
                type="text-detail"
                color={muted}
                style={{
                  fontSize: board.detailSize,
                  lineHeight: board.detailLine,
                }}
              >
                {block.description}
              </Text>
            ) : null}
          </View>
          <MovementRows
            movements={block.movements}
            board={board}
            scope={scope}
          />
        </View>
      );
    case "variants": {
      const selected =
        block.options.find((option) => option.id === selectedVariantId) ??
        block.options.find(
          (option) => option.id === defaultVariantId(block.options),
        );
      if (!selected) return null;
      return (
        <View style={{ gap: board.display ? 12 : 8 }}>
          {block.options.length > 1 && onSelectVariant ? (
            <VariantPicker
              options={block.options}
              selectedId={selected.id}
              onSelect={onSelectVariant}
              board={board}
            />
          ) : null}
          <MovementRows
            movements={selected.movements}
            board={board}
            scope={scope}
          />
        </View>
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
        <View
          style={{
            flexDirection: "row",
            alignItems: "flex-start",
            gap: board.display ? 12 : 10,
          }}
        >
          <Ionicons
            name={block.metric === "time" ? "time-outline" : "repeat-outline"}
            size={board.scoreIcon}
            color="#FFFFFF"
            style={{ marginTop: board.display ? 2 : 4 }}
          />
          <View style={{ flex: 1, gap: board.display ? 4 : 2 }}>
            <Text
              type="text-semibold"
              style={
                board.display
                  ? {
                      fontSize: board.movementSize,
                      lineHeight: board.movementLine,
                    }
                  : undefined
              }
            >
              {title}
            </Text>
            {cap ? (
              <Text
                type="text-detail"
                color={muted}
                style={
                  board.display
                    ? {
                        fontSize: board.detailSize,
                        lineHeight: board.detailLine,
                      }
                    : { lineHeight: 18 }
                }
              >
                {cap}
              </Text>
            ) : null}
          </View>
        </View>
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
  board,
  maxes,
}: {
  section: WodSection;
  index: number;
  selectedByKey: Record<string, string>;
  onSelectVariant: (key: string, id: string) => void;
  board: WodBoard;
  maxes: LoadScope["maxes"];
}) {
  const scope = sectionScope(section, maxes);
  const [open, setOpen] = useState(board.display);
  const [displayMode, setDisplayMode] = useState(board.display);
  if (board.display !== displayMode) {
    setDisplayMode(board.display);
    if (board.display) setOpen(true);
  }
  const indexLabel = `${String(index + 1).padStart(2, "0")} / ${sectionKindLabel(section.type)}`;

  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${section.title}, ${open ? "expanded" : "collapsed"}`}
        onPress={() => setOpen((current) => !current)}
        style={({ pressed }) => ({
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          paddingVertical: board.display ? 14 : 8,
          opacity: pressed ? 0.7 : 1,
        })}
      >
        <View style={{ flex: 1, gap: board.display ? 6 : 4 }}>
          <Text
            type="text-medium"
            color="#8A8A8A"
            style={{
              fontSize: board.sectionLabelSize,
              lineHeight: board.sectionLabelSize + 4,
              letterSpacing: board.display ? 1.6 : 1.2,
            }}
          >
            {indexLabel}
          </Text>
          <Text
            type="text-semibold"
            style={{
              fontSize: board.sectionTitleSize,
              lineHeight: board.sectionTitleLine,
            }}
          >
            {section.title}
          </Text>
        </View>
        <Ionicons
          name={open ? "chevron-up" : "chevron-down"}
          size={board.chevron}
          color="#A3A3A3"
        />
      </Pressable>
      <View
        style={{
          height: StyleSheet.hairlineWidth,
          backgroundColor: lineColor,
        }}
      />
      {open ? (
        <View style={{ paddingTop: board.blockGap, gap: board.blockGap }}>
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
                board={board}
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
        </View>
      ) : null}
    </View>
  );
}

export default function WodView({ wod }: { wod: Wod }) {
  const board = useWodBoard();
  const liftMaxes = useQuery(api.liftMaxes.listLiftMaxes.listLiftMaxes);
  const maxes = useMemo(
    () =>
      (liftMaxes ?? []).map((max) => ({
        name: max.name,
        pounds: max.pounds,
      })),
    [liftMaxes],
  );
  const [selectedByKey, setSelectedByKey] = useState<Record<string, string>>(
    {},
  );
  const onSelectVariant = (key: string, id: string) =>
    setSelectedByKey((current) => ({ ...current, [key]: id }));
  const split = board.columns === 2 && wod.sections.length > 1;

  function renderSection(section: WodSection, index: number) {
    return (
      <WodSectionView
        key={section.id}
        section={section}
        index={index}
        board={board}
        maxes={maxes}
        selectedByKey={selectedByKey}
        onSelectVariant={onSelectVariant}
      />
    );
  }

  return (
    <View>
      <View style={{ gap: board.headerGap }}>
        <Eyebrow
          style={
            board.display
              ? { fontSize: board.sectionLabelSize, letterSpacing: 2.8 }
              : undefined
          }
        >
          {wodCategoryLabels[wod.category].toUpperCase()}
        </Eyebrow>
        <Text
          accessibilityRole="header"
          type="heading-3"
          style={{
            fontSize: board.titleSize,
            lineHeight: board.titleLine,
            letterSpacing: board.display ? -0.8 : -0.4,
          }}
        >
          {wod.title}
        </Text>
      </View>
      {split ? (
        <View
          style={{
            marginTop: 36,
            flexDirection: "row",
            alignItems: "flex-start",
            gap: board.columnGap,
          }}
        >
          <View style={{ flex: 1 }}>{renderSection(wod.sections[0], 0)}</View>
          <View style={{ flex: 1, gap: board.sectionGap }}>
            {wod.sections
              .slice(1)
              .map((section, index) => renderSection(section, index + 1))}
          </View>
        </View>
      ) : (
        <View
          style={{
            marginTop: board.display ? 32 : 28,
            gap: board.sectionGap,
          }}
        >
          {wod.sections.map((section, index) => renderSection(section, index))}
        </View>
      )}
    </View>
  );
}
