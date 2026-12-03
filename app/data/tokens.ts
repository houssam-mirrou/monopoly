import type { CharacterId, TokenId } from '~/types/game'

export type TokenMovementStyle =
  | 'spin_hop'
  | 'bounce'
  | 'walk_hop'
  | 'charge'
  | 'compass_glide'
  | 'rise'
  | 'drive'
  | 'float_glow'
  | 'sail_glide'
  | 'sparkle_hop'
  | 'wobble_hop'
  | 'liftoff'

export interface TokenDefinition {
  id: TokenId
  name: string
  description: string
  materialSummary: string
  defaultCharacterId: CharacterId
  modelPath: string
  scale: number
  rotationY: number
  baseHeight: number
  accentColor: string
  movementStyle: TokenMovementStyle
}

export const TOKENS: Record<TokenId, TokenDefinition> = {
  top_hat: {
    id: 'top_hat',
    name: 'Tarbouch Class',
    description: 'Tarbouch k7al lamm3 b cherita dheb.',
    materialSummary: 'K7al lamm3 & dheb',
    defaultCharacterId: 'businessman',
    modelPath: '/models/tokens/top_hat.glb',
    scale: 1,
    rotationY: 0,
    baseHeight: 0,
    accentColor: '#3B82F6',
    movementStyle: 'spin_hop',
  },
  wrench: {
    id: 'wrench',
    name: 'Sarout Dheb',
    description: 'Sarout dheb s7i7 dyal l-bina2 o l-islahat.',
    materialSummary: 'Ma3dan dheb',
    defaultCharacterId: 'engineer',
    modelPath: '/models/tokens/wrench.glb',
    scale: 0.95,
    rotationY: 0.3,
    baseHeight: 0,
    accentColor: '#F5C451',
    movementStyle: 'bounce',
  },
  robot: {
    id: 'robot',
    name: 'Cyber Robot',
    description: 'Robot sghir b 3aynin cyan o antenna dyal l-signal.',
    materialSummary: 'Violet & LEDs cyan',
    defaultCharacterId: 'hacker',
    modelPath: '/models/tokens/robot.glb',
    scale: 0.95,
    rotationY: 0,
    baseHeight: 0,
    accentColor: '#8B5CF6',
    movementStyle: 'walk_hop',
  },
  bull: {
    id: 'bull',
    name: 'Tor Dheb',
    description: 'Tor mn dheb kayrmez l l-flouss o l-arba7.',
    materialSummary: 'Dheb safi 3la 9a3ida k7la',
    defaultCharacterId: 'investor',
    modelPath: '/models/tokens/bull.glb',
    scale: 1,
    rotationY: -0.4,
    baseHeight: 0,
    accentColor: '#16A34A',
    movementStyle: 'charge',
  },
  compass: {
    id: 'compass',
    name: 'Boussola 9dima',
    description: 'Boussola dyal sfar o l-ibra l-7amra dima mwejha l l-rba7.',
    materialSummary: 'N7ass & 3aj',
    defaultCharacterId: 'explorer',
    modelPath: '/models/tokens/compass.glb',
    scale: 0.95,
    rotationY: 0,
    baseHeight: 0,
    accentColor: '#F97316',
    movementStyle: 'compass_glide',
  },
  skyscraper: {
    id: 'skyscraper',
    name: 'Borj l-Mdina',
    description: 'Borj 3ali mdawwi f lil o 9imma dhbiya.',
    materialSummary: 'Zra9 & dheb & zaj',
    defaultCharacterId: 'architect',
    modelPath: '/models/tokens/skyscraper.glb',
    scale: 0.92,
    rotationY: 0.4,
    baseHeight: 0,
    accentColor: '#38BDF8',
    movementStyle: 'rise',
  },
  sports_car: {
    id: 'sports_car',
    name: 'Tonobila Sport',
    description: 'Tonobila 7amra sari3a b rwida kaydoro.',
    materialSummary: '7mer lamm3 & chrome',
    defaultCharacterId: 'racer',
    modelPath: '/models/tokens/sports_car.glb',
    scale: 1,
    rotationY: 0.4,
    baseHeight: 0,
    accentColor: '#EF4444',
    movementStyle: 'drive',
  },
  crown: {
    id: 'crown',
    name: 'Taj Dheb',
    description: 'Taj malaki b ya9out 7mer o dheb.',
    materialSummary: 'Dheb 24k & ya9out',
    defaultCharacterId: 'royal',
    modelPath: '/models/tokens/crown.glb',
    scale: 1,
    rotationY: 0,
    baseHeight: 0,
    accentColor: '#A855F7',
    movementStyle: 'float_glow',
  },
  ship: {
    id: 'ship',
    name: 'Babor Lba7r',
    description: 'Safina b chra3 byed o khcheb s7i7.',
    materialSummary: 'Khcheb & chra3',
    defaultCharacterId: 'captain',
    modelPath: '/models/tokens/ship.glb',
    scale: 0.96,
    rotationY: 0.35,
    baseHeight: 0,
    accentColor: '#0EA5E9',
    movementStyle: 'sail_glide',
  },
  wand: {
    id: 'wand',
    name: '3assa S7riya',
    description: '3assa k7la f rasha nejma dhbiya katlme3.',
    materialSummary: 'K7al & nejma dhbiya',
    defaultCharacterId: 'magician',
    modelPath: '/models/tokens/wand.glb',
    scale: 0.96,
    rotationY: 0.2,
    baseHeight: 0,
    accentColor: '#C084FC',
    movementStyle: 'sparkle_hop',
  },
  chef_hat: {
    id: 'chef_hat',
    name: 'Chapeau Chef',
    description: 'Chapeau byed dyal chef m3a foulard 7mer.',
    materialSummary: 'Byed & 7mer',
    defaultCharacterId: 'chef',
    modelPath: '/models/tokens/chef_hat.glb',
    scale: 0.96,
    rotationY: 0,
    baseHeight: 0,
    accentColor: '#FB7185',
    movementStyle: 'wobble_hop',
  },
  rocket: {
    id: 'rocket',
    name: 'Saroukh 3D',
    description: 'Saroukh fiddi b nar zar9a o sar3a khayaliya.',
    materialSummary: 'Titanium & nar zar9a',
    defaultCharacterId: 'astronaut',
    modelPath: '/models/tokens/rocket.glb',
    scale: 0.96,
    rotationY: 0,
    baseHeight: 0,
    accentColor: '#22D3EE',
    movementStyle: 'liftoff',
  },
}

export const TOKEN_LIST: TokenDefinition[] = Object.values(TOKENS)
