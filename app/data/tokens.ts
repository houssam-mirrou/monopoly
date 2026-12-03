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
    name: 'Elegant Top Hat',
    description: 'Polished obsidian top hat wrapped with a brushed gold silk ribbon.',
    materialSummary: 'Glossy lacquer & 24k gold trim',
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
    name: 'Golden Wrench',
    description: 'Precision-forged golden mechanical wrench built for rapid district assembly.',
    materialSummary: 'Brushed metallic gold alloy',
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
    name: 'Cyber Bot',
    description: 'Compact autonomous droid with glowing cyan optics and signal antenna.',
    materialSummary: 'Anodized violet alloy & cyan LEDs',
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
    name: 'Golden Bull',
    description: 'Solid golden market bull symbolizing relentless upward momentum.',
    materialSummary: 'Cast polished gold on obsidian plinth',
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
    name: 'Antique Compass',
    description: 'Engraved brass expedition compass with a magnetized crimson needle.',
    materialSummary: 'Aged brass, ivory dial & enamel',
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
    name: 'Empire Spire',
    description: 'Art-deco miniature skyscraper with illuminated amber penthouse windows.',
    materialSummary: 'Cobalt steel, gold spire & warm glass',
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
    name: 'Vintage Sports Car',
    description: 'Classic crimson roadster with dual ivory racing stripes and spinning wheels.',
    materialSummary: 'Crimson enamel & chrome rims',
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
    name: 'Royal Crown',
    description: 'Regal gold crown inset with glowing rubies over royal purple velvet.',
    materialSummary: '24k gold filigree & faceted rubies',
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
    name: 'Sailing Ship',
    description: 'Carved hardwood galleon with crisp billowing sails and gilded mast.',
    materialSummary: 'Teak hull, linen sails & brass rigging',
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
    name: 'Magical Wand',
    description: 'Ebony illusionist wand crowned with a radiant golden crystal star.',
    materialSummary: 'Midnight ebony & luminous gold star',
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
    name: 'Chef’s Toque',
    description: 'Tall pleated white chef’s hat accented with a crimson bistro scarf.',
    materialSummary: 'Porcelain matte white & satin red',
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
    name: 'Miniature Rocket',
    description: 'Silver & cobalt retro starship with glowing thruster plume and fins.',
    materialSummary: 'Brushed titanium & plasma thruster',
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
