import type { RunMode } from '../data/biomes20'

const fifthsPerShard = 5
const baseShardFifths = 10

function shardBonusFifths(boneKingPieces: number) {
  return boneKingPieces >= 2 ? 2 : 0
}

export function shardMultiplier(boneKingPieces: number) {
  return (baseShardFifths + shardBonusFifths(boneKingPieces)) / baseShardFifths
}

/** A run carries whole fifths, not an imprecise balance or any persisted save state. */
export function roomVictoryReward(mode: RunMode, boneKingPieces = 0, carriedFifths = 0) {
  if (mode === 'endless') return { gems: 0, shards: 0, carriedFifths }
  const total = carriedFifths + baseShardFifths + shardBonusFifths(boneKingPieces)
  return {
    gems: mode === 'daily' ? 2 : 1,
    shards: Math.floor(total / fifthsPerShard),
    carriedFifths: total % fifthsPerShard,
  }
}
