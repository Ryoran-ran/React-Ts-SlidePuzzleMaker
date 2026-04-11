import type { PuzzleCatalogEntry } from '../../shared/catalog/types'
import type { TruckPuzzleDefinition } from '../truck/types'
import { truckPuzzleRule } from '../rules/truck'

type PieceSeed = Omit<TruckPuzzleDefinition['pieces'][number], 'position'> & {
  position: [number, number]
}

function createTruckPuzzle(
  id: string,
  title: string,
  goalRow: number,
  seeds: PieceSeed[],
): TruckPuzzleDefinition {
  return {
    id,
    title,
    board: {
      width: 6,
      height: 6,
    },
    goalRow,
    pieces: seeds.map((seed) => ({
      ...seed,
      position: { x: seed.position[0], y: seed.position[1] },
    })),
    rule: truckPuzzleRule,
  }
}

export const truckCatalog: Array<PuzzleCatalogEntry<TruckPuzzleDefinition>> = [
  {
    id: 'truck-easy-01',
    title: '入門コース',
    difficulty: 'easy',
    puzzle: createTruckPuzzle('truck-easy-01', 'トラックパズル', 2, [
      { id: 'goal', label: 'Track', length: 2, orientation: 'horizontal', color: '#dc2626', isGoal: true, position: [1, 2] },
      { id: 'car-a', label: 'A', length: 2, orientation: 'vertical', color: '#2563eb', position: [3, 1] },
      { id: 'car-b', label: 'B', length: 2, orientation: 'horizontal', color: '#0891b2', position: [0, 0] },
      { id: 'car-c', label: 'C', length: 3, orientation: 'vertical', color: '#7c3aed', position: [5, 0] },
      { id: 'car-d', label: 'D', length: 2, orientation: 'vertical', color: '#16a34a', position: [0, 3] },
      { id: 'car-e', label: 'E', length: 3, orientation: 'horizontal', color: '#d97706', position: [1, 5] },
      { id: 'car-f', label: 'F', length: 2, orientation: 'horizontal', color: '#be185d', position: [2, 4] },
    ]),
  },
  {
    id: 'truck-normal-01',
    title: '標準コース',
    difficulty: 'normal',
    puzzle: createTruckPuzzle('truck-normal-01', 'トラックパズル', 2, [
      { id: 'goal', label: 'Track', length: 2, orientation: 'horizontal', color: '#dc2626', isGoal: true, position: [0, 2] },
      { id: 'car-a', label: 'A', length: 3, orientation: 'vertical', color: '#2563eb', position: [2, 1] },
      { id: 'car-b', label: 'B', length: 2, orientation: 'vertical', color: '#0891b2', position: [3, 1] },
      { id: 'car-c', label: 'C', length: 2, orientation: 'horizontal', color: '#7c3aed', position: [1, 0] },
      { id: 'car-d', label: 'D', length: 3, orientation: 'vertical', color: '#16a34a', position: [5, 2] },
      { id: 'car-e', label: 'E', length: 2, orientation: 'horizontal', color: '#d97706', position: [0, 3] },
      { id: 'car-f', label: 'F', length: 2, orientation: 'vertical', color: '#be185d', position: [4, 2] },
      { id: 'car-g', label: 'G', length: 3, orientation: 'horizontal', color: '#0f766e', position: [3, 5] },
      { id: 'car-h', label: 'H', length: 2, orientation: 'horizontal', color: '#6b7280', position: [2, 4] },
    ]),
  },
  {
    id: 'truck-hard-01',
    title: '上級コース',
    difficulty: 'hard',
    puzzle: createTruckPuzzle('truck-hard-01', 'トラックパズル', 2, [
      { id: 'goal', label: 'Track', length: 2, orientation: 'horizontal', color: '#dc2626', isGoal: true, position: [0, 2] },
      { id: 'car-a', label: 'A', length: 3, orientation: 'vertical', color: '#2563eb', position: [0, 3] },
      { id: 'car-b', label: 'B', length: 2, orientation: 'horizontal', color: '#0891b2', position: [4, 0] },
      { id: 'car-c', label: 'C', length: 3, orientation: 'vertical', color: '#7c3aed', position: [3, 0] },
      { id: 'car-d', label: 'D', length: 2, orientation: 'vertical', color: '#16a34a', position: [4, 2] },
      { id: 'car-e', label: 'E', length: 2, orientation: 'horizontal', color: '#d97706', position: [2, 4] },
      { id: 'car-f', label: 'F', length: 3, orientation: 'vertical', color: '#be185d', position: [5, 3] },
      { id: 'car-g', label: 'G', length: 2, orientation: 'horizontal', color: '#0f766e', position: [2, 5] },
      { id: 'car-h', label: 'H', length: 2, orientation: 'vertical', color: '#6b7280', position: [4, 4] },
      { id: 'car-i', label: 'I', length: 2, orientation: 'horizontal', color: '#0369a1', position: [2, 3] },
    ]),
  },
]

export const truckPuzzle = truckCatalog[0].puzzle
