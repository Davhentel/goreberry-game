// The first room offers six upgrades. Admin grants use the same test effects.
export const upgrades = [
  { id: 0, description: '+10 támadás', icon: 1 },
  { id: 1, description: '+25% támadási sebesség', icon: 2 },
  { id: 2, description: '+30 maximális ÉP és gyógyulás', icon: 3 },
  { id: 3, description: '+20% mozgási sebesség', icon: 4 },
  { id: 4, description: '+15% kritikus esély', icon: 6 },
  { id: 30, description: '+1 lövedék lövésenként', icon: 0 },
]
export const effect = (id: number) => (id === 30 ? 5 : id % upgrades.length)
export function roll() {
  const ids = upgrades.map((u) => u.id)
  return Array.from({ length: 3 }, () => ids.splice(Math.floor(Math.random() * ids.length), 1)[0])
}
