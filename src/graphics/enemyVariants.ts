// The first 32 enemy sprites and 20 bosses are original art. The subsequent
// regular foes are palette variants. Small bosses also reuse the palette map.
// Both arena and journal consume this one recipe rather than styling by index twice.
const variants = Array.from({ length: 52 }, (_, index) => {
  const id = index + 52
  const hue = 65 + ((id * 47) % 242)
  return {
    filter: 'hue-rotate(' + hue + 'deg) saturate(1.6)',
    badge: id < 84 ? 'hsl(' + hue + ' 82% 73%)' : undefined,
  }
})

export function enemyVariant(id: number) {
  return variants[id - 52]
}
