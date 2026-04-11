import { hakoiriRule } from '../rules/hakoiri'
import type { HakoiriPuzzleDefinition } from '../hakoiri/types'
import type { PuzzleCatalogEntry } from '../../shared/catalog/types'

type PieceSeed = Omit<HakoiriPuzzleDefinition['pieces'][number], 'position'> & {
  position: [number, number]
}

function createHakoiriPuzzle(
  id: string,
  title: string,
  seeds: PieceSeed[],
): HakoiriPuzzleDefinition {
  return {
    id,
    title,
    board: {
      width: 4,
      height: 5,
    },
    goalPosition: { x: 1, y: 3 },
    pieces: seeds.map((seed) => ({
      ...seed,
      position: { x: seed.position[0], y: seed.position[1] },
    })),
    rule: hakoiriRule,
  }
}

const commonSeeds: Omit<PieceSeed, 'position'>[] = [
  { id: 'goal', label: '曹操', width: 2, height: 2, color: '#d97706', isGoal: true },
  { id: 'ma-chao', label: '馬超', width: 1, height: 2, color: '#a16207' },
  { id: 'zhao-yun', label: '趙雲', width: 1, height: 2, color: '#a16207' },
  { id: 'zhang-fei', label: '張飛', width: 1, height: 2, color: '#a16207' },
  { id: 'huang-zhong', label: '黄忠', width: 1, height: 2, color: '#a16207' },
  { id: 'guan-yu', label: '関羽', width: 2, height: 1, color: '#92400e' },
  { id: 'soldier-1', label: '兵', width: 1, height: 1, color: '#d69e2e' },
  { id: 'soldier-2', label: '兵', width: 1, height: 1, color: '#d69e2e' },
  { id: 'soldier-3', label: '兵', width: 1, height: 1, color: '#d69e2e' },
  { id: 'soldier-4', label: '兵', width: 1, height: 1, color: '#d69e2e' },
]

function buildSeeds(positions: Array<[number, number]>): PieceSeed[] {
  return commonSeeds.map((seed, index) => ({
    ...seed,
    position: positions[index],
  }))
}

export const hakoiriCatalog: Array<PuzzleCatalogEntry<HakoiriPuzzleDefinition>> = [
  {
    id: 'hakoiri-81',
    title: '81手',
    difficulty: 'normal',
    puzzle: createHakoiriPuzzle(
      'hakoiri-81',
      '箱入り娘',
      buildSeeds([
        [1, 0],
        [0, 0],
        [3, 0],
        [0, 2],
        [3, 2],
        [1, 2],
        [1, 3],
        [2, 3],
        [0, 4],
        [3, 4],
      ]),
    ),
  },
  {
    id: 'hakoiri-72',
    title: '72手',
    difficulty: 'normal',
    puzzle: createHakoiriPuzzle(
      'hakoiri-72',
      '箱入り娘',
      buildSeeds([
        [1, 0],
        [0, 1],
        [3, 1],
        [1, 2],
        [2, 2],
        [1, 4],
        [0, 3],
        [3, 3],
        [0, 4],
        [3, 4],
      ]),
    ),
  },
  {
    id: 'hakoiri-79',
    title: '79手',
    difficulty: 'normal',
    puzzle: createHakoiriPuzzle(
      'hakoiri-79',
      '箱入り娘',
      buildSeeds([
        [1, 0],
        [0, 0],
        [0, 2],
        [2, 3],
        [3, 2],
        [1, 2],
        [3, 0],
        [3, 1],
        [0, 4],
        [3, 4],
      ]),
    ),
  },
  {
    id: 'hakoiri-138',
    title: '138手',
    difficulty: 'hard',
    puzzle: createHakoiriPuzzle(
      'hakoiri-138',
      '箱入り娘',
      buildSeeds([
        [0, 1],
        [3, 0],
        [2, 1],
        [0, 3],
        [3, 2],
        [1, 3],
        [0, 0],
        [1, 0],
        [2, 0],
        [1, 4],
      ]),
    ),
  },
  {
    id: 'hakoiri-58',
    title: '58手',
    difficulty: 'easy',
    puzzle: createHakoiriPuzzle(
      'hakoiri-58',
      '箱入り娘',
      buildSeeds([
        [1, 0],
        [0, 0],
        [3, 0],
        [0, 2],
        [3, 2],
        [1, 4],
        [1, 2],
        [2, 2],
        [0, 3],
        [3, 3],
      ]),
    ),
  },
  {
    id: 'hakoiri-34',
    title: '34手',
    difficulty: 'easy',
    puzzle: createHakoiriPuzzle(
      'hakoiri-34',
      '箱入り娘',
      buildSeeds([
        [1, 1],
        [0, 0],
        [3, 0],
        [0, 2],
        [3, 2],
        [1, 4],
        [1, 0],
        [2, 0],
        [1, 3],
        [2, 3],
      ]),
    ),
  },
  {
    id: 'hakoiri-68',
    title: '68手',
    difficulty: 'normal',
    puzzle: createHakoiriPuzzle(
      'hakoiri-68',
      '箱入り娘',
      buildSeeds([
        [1, 1],
        [0, 1],
        [3, 1],
        [0, 3],
        [3, 3],
        [1, 3],
        [0, 0],
        [1, 0],
        [3, 0],
        [2, 4],
      ]),
    ),
  },
  {
    id: 'hakoiri-75',
    title: '75手',
    difficulty: 'normal',
    puzzle: createHakoiriPuzzle(
      'hakoiri-75',
      '箱入り娘',
      buildSeeds([
        [1, 1],
        [0, 0],
        [3, 0],
        [0, 2],
        [3, 2],
        [1, 3],
        [1, 0],
        [2, 0],
        [1, 4],
        [2, 4],
      ]),
    ),
  },
]

export const hakoiriPuzzle = hakoiriCatalog[0].puzzle
