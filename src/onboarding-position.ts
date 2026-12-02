export interface OnboardingRect { left: number; right: number; top: number; bottom: number }
export type OnboardingSide = 'left' | 'right' | 'top' | 'bottom';
/** Adjacent card placement derived from Sliceform's guide, without product dependencies. */
export function positionOnboarding(target: OnboardingRect, viewport: { width: number; height: number }, height: number) {
  const margin = 12, gap = 10, clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
  if (![target.left, target.right, target.top, target.bottom, viewport.width, viewport.height, height].every(Number.isFinite) || target.right <= target.left || target.bottom <= target.top || viewport.width < 80 || viewport.height < 80 || height <= 0) return null;
  if (target.right <= 0 || target.bottom <= 0 || target.left >= viewport.width || target.top >= viewport.height) return null;
  const width = Math.min(280, viewport.width - 2 * margin), safeHeight = Math.min(height, viewport.height - 2 * margin);
  const cx = (target.left + target.right) / 2, cy = (target.top + target.bottom) / 2;
  // Reserve the largest beacon (44px on touch screens) and clearance for the arrow and focus outline.
  const beaconRadius = 22;
  const clearance = beaconRadius + 8;
  const edgeX = clamp(target.right - 4, beaconRadius, viewport.width - beaconRadius);
  const edgeY = clamp(target.top - 4, beaconRadius, viewport.height - beaconRadius);
  const beaconGap = beaconRadius + 4;
  const beaconPositions = [
    { left: edgeX, top: target.top - beaconGap },
    { left: target.right + beaconGap, top: edgeY },
    { left: target.left - beaconGap, top: edgeY },
    { left: edgeX, top: target.bottom + beaconGap },
  ];
  // Keep the entire highlighted control usable while the guide is open or collapsed.
  const beacon = beaconPositions.find(({ left, top }) =>
    left >= beaconRadius && left <= viewport.width - beaconRadius &&
    top >= beaconRadius && top <= viewport.height - beaconRadius);
  const { left: beaconLeft, top: beaconTop } = beacon ?? { left: edgeX, top: edgeY };
  const rightEdge = Math.max(target.right + gap, beaconLeft + clearance);
  const leftEdge = Math.min(target.left - gap, beaconLeft - clearance);
  const bottomEdge = Math.max(target.bottom + gap, beaconTop + clearance);
  const topEdge = Math.min(target.top - gap, beaconTop - clearance);
  const preference: OnboardingSide[] = cx < viewport.width / 3 ? ['right', 'bottom', 'top', 'left'] : cx > viewport.width * 2 / 3 ? ['left', 'bottom', 'top', 'right'] : cy < viewport.height / 2 ? ['bottom', 'top', 'right', 'left'] : ['top', 'bottom', 'right', 'left'];
  const positions = {
    right: { left: rightEdge, top: cy - safeHeight / 2, free: viewport.width - margin - rightEdge },
    left: { left: leftEdge - width, top: cy - safeHeight / 2, free: leftEdge - margin },
    bottom: { left: cx - width / 2, top: bottomEdge, free: viewport.height - margin - bottomEdge },
    top: { left: cx - width / 2, top: topEdge - safeHeight, free: topEdge - margin },
  };
  const adjacent = preference.find(side => positions[side].free >= (side === 'left' || side === 'right' ? width : safeHeight));
  const vertical = positions.top.free > positions.bottom.free ? 'top' : 'bottom';
  // Give a long card its own scrolling area in short windows before allowing it to cover the target.
  const maxHeight = !adjacent && positions[vertical].free >= 96 ? positions[vertical].free : undefined;
  const side = adjacent ?? (maxHeight ? vertical : [...preference].sort((a, b) => positions[b].free - positions[a].free)[0]);
  const cardHeight = maxHeight ?? safeHeight;
  const preferredTop = side === 'top' ? topEdge - cardHeight : positions[side].top;
  const left = clamp(positions[side].left, margin, viewport.width - width - margin), top = clamp(preferredTop, margin, viewport.height - cardHeight - margin);
  const facing = { left: 'right', right: 'left', top: 'bottom', bottom: 'top' } as const;
  return { left, top, width, maxHeight, arrow: facing[side], arrowOffset: side === 'left' || side === 'right' ? clamp(cy - top, 16, cardHeight - 16) : clamp(cx - left, 16, width - 16), beaconLeft, beaconTop };
}
