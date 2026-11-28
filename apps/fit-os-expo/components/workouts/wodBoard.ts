import { Platform, useWindowDimensions } from "react-native";

export type WodBoard = {
  /** Large type and open sections, for a tablet propped up during a workout. */
  display: boolean;
  /** Warm-up on the left, the rest of the workout stacked on the right. */
  columns: 1 | 2;
  contentMaxWidth: number;
  screenPadH: number;
  titleSize: number;
  titleLine: number;
  sectionLabelSize: number;
  sectionTitleSize: number;
  sectionTitleLine: number;
  blockTitleSize: number;
  blockTitleLine: number;
  movementSize: number;
  movementLine: number;
  quantitySize: number;
  quantityLine: number;
  quantityWideSize: number;
  quantityWideLine: number;
  quantityWidth: number;
  detailSize: number;
  detailLine: number;
  metaSize: number;
  metaLine: number;
  rowPadV: number;
  rowGap: number;
  blockGap: number;
  sectionGap: number;
  columnGap: number;
  headerGap: number;
  chevron: number;
  scoreIcon: number;
  variantSize: number;
  chromeTitle: number;
  chromeDate: number;
  chromeIcon: number;
};

const phone: WodBoard = {
  display: false,
  columns: 1,
  contentMaxWidth: 640,
  screenPadH: 24,
  titleSize: 24,
  titleLine: 32,
  sectionLabelSize: 12,
  sectionTitleSize: 22,
  sectionTitleLine: 28,
  blockTitleSize: 20,
  blockTitleLine: 26,
  movementSize: 17,
  movementLine: 22,
  quantitySize: 28,
  quantityLine: 34,
  quantityWideSize: 22,
  quantityWideLine: 28,
  quantityWidth: 44,
  detailSize: 14,
  detailLine: 18,
  metaSize: 13,
  metaLine: 16,
  rowPadV: 16,
  rowGap: 14,
  blockGap: 22,
  sectionGap: 28,
  columnGap: 0,
  headerGap: 10,
  chevron: 18,
  scoreIcon: 16,
  variantSize: 15,
  chromeTitle: 18,
  chromeDate: 16,
  chromeIcon: 18,
};

const tablet: WodBoard = {
  ...phone,
  display: true,
  contentMaxWidth: 1400,
  screenPadH: 32,
  titleSize: 40,
  titleLine: 48,
  sectionLabelSize: 13,
  sectionTitleSize: 28,
  sectionTitleLine: 34,
  blockTitleSize: 26,
  blockTitleLine: 32,
  movementSize: 22,
  movementLine: 28,
  quantitySize: 36,
  quantityLine: 42,
  quantityWideSize: 26,
  quantityWideLine: 32,
  quantityWidth: 56,
  detailSize: 17,
  detailLine: 22,
  metaSize: 16,
  metaLine: 20,
  rowPadV: 18,
  rowGap: 16,
  blockGap: 24,
  sectionGap: 28,
  headerGap: 12,
  chevron: 22,
  scoreIcon: 22,
  variantSize: 18,
  chromeTitle: 20,
  chromeDate: 18,
  chromeIcon: 22,
};

const landscape: WodBoard = {
  ...tablet,
  columns: 2,
  contentMaxWidth: 1600,
  screenPadH: 40,
  titleSize: 48,
  titleLine: 56,
  sectionTitleSize: 30,
  sectionTitleLine: 36,
  blockTitleSize: 28,
  blockTitleLine: 34,
  movementSize: 24,
  movementLine: 30,
  quantitySize: 40,
  quantityLine: 46,
  quantityWideSize: 28,
  quantityWideLine: 34,
  quantityWidth: 64,
  detailSize: 18,
  detailLine: 24,
  metaSize: 17,
  metaLine: 22,
  rowPadV: 20,
  sectionGap: 24,
  columnGap: 36,
  scoreIcon: 24,
  variantSize: 18,
  chromeDate: 20,
};

export function useWodBoard(): WodBoard {
  const { width, height } = useWindowDimensions();
  const shortest = Math.min(width, height);
  const tabletDevice =
    (Platform.OS === "ios" && Platform.isPad) || shortest >= 600;
  // A narrow iPad split view should keep the phone layout.
  if (!tabletDevice || width < 700) return phone;
  // iPad portrait stays one large column. Landscape (mini and up) splits
  // the warm-up from the work so both are on screen at once.
  if (width >= 1080) return landscape;
  return tablet;
}
