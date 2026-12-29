import type { Texture } from 'three';

export const R = Math.PI / 2;

export type GameMode = 'distance' | 'trick';
export type BiomeKey = 'summer' | 'winter';
export type SkyPalette = [string, string, string, string];

export interface CarSpec {
  file: string;
  name: string;
  rotationY: number;
  speed: number;
  acc: number;
  susp: number;
  weight: number;
  color: string;
}

export interface BiomeTextures {
  grass: Texture;
  soil: Texture;
  fringe: Texture;
}

export interface Biome {
  snow?: boolean;
  ridge: [string, string, string, string];
  rim: string;
  sky: [string, string];
  fog: string;
  grass: string;
  blades: string[];
  soil: string;
  bands: [string, string];
  stones: string[];
  lip: string;
  dust: string[];
  tree: [string, string, string];
  hills: [string, string, string];
  t?: BiomeTextures;
}

export const TUNE = {
  gravity: 22,
  spring: 75,
  damping: 13,
  boostLift: 1.3,
  boostRise: 32,
  distanceHill: 2,
  exposure: 1.08,
  fogDensity: .0052,
  blades: 600,
  dogYaw: 0,
  boostEveryTrick: 2,
  boostEveryDistance: 8,
  fuelEveryTrick: 5,
  fuelEveryDistance: 12,
  milestone: 200,
  drunkMin: 5,
  drunkMax: 8,
  steep: 2.4,
  hill: 1,
  boostSpeed: 48,
  boostAccel: 42,
  boostTime: 3,
  fuelDrain: 2.8,
  airControl: 5.2,
};

export const CARS: CarSpec[] = [
  // speed = top speed, acc = acceleration, susp = stiffness, weight = landing and air inertia
  { file: './car1.glb', name: 'Honda Civic', rotationY: R, speed: 24, acc: 17, susp: 1, weight: 1, color: '#d9472b' },
  { file: './car2.glb', name: 'Beetle 1968', rotationY: R, speed: 21, acc: 15, susp: .8, weight: .85, color: '#3a9bd9' },
  { file: './car3.glb', name: 'BMW Most Wanted', rotationY: R, speed: 27, acc: 18, susp: 1.15, weight: 1.05, color: '#8a5cd6' },
  { file: './car4.glb', name: 'Car 4 (placeholder)', rotationY: R, speed: 31, acc: 21, susp: 1.25, weight: 1.02, color: '#3fa36b' },
  { file: './car5.glb', name: 'Cayman S', rotationY: R, speed: 29, acc: 19, susp: 1.2, weight: .95, color: '#e0a020' },
  { file: './car6.glb', name: '911 Targa', rotationY: R, speed: 30, acc: 21, susp: 1.1, weight: 1, color: '#d94f8a' },
  { file: './car7.glb', name: 'Viper ACR', rotationY: R, speed: 33, acc: 23, susp: 1.3, weight: 1.1, color: '#c22' },
];

export const BIOMES: Record<BiomeKey, Biome> = {
  summer: {
    ridge: ['#4c7f45', '#5f9069', '#7ba394', '#93b0c4'],
    rim: '#ffc36a',
    sky: ['#6fb4e0', '#e4f2cc'],
    fog: '#c2dcc0',
    grass: '#6fb522',
    blades: ['#8fd62e', '#5a9a1c', '#b4ec4a', '#4f8a18'],
    soil: '#6b4225',
    bands: ['#7c5030', '#58331c'],
    stones: ['#a98a66', '#8d6a48', '#c2a57e'],
    lip: '#c4e090',
    dust: ['#8a5a30', '#9fc44a'],
    tree: ['#4f9a34', '#6cb040', '#37803a'],
    hills: ['#9fc4b0', '#7aa884', '#57885c'],
  },
  winter: {
    snow: true,
    ridge: ['#c4d6ea', '#a9c1da', '#8ba6c8', '#7c8fba'],
    rim: '#ffc3ae',
    sky: ['#6f9fce', '#e4f1fb'],
    fog: '#cfe0ee',
    grass: '#e6f1fb',
    blades: ['#ffffff', '#cfe2f5', '#f5fbff', '#bcd6ee'],
    soil: '#3f3b40',
    bands: ['#4a454b', '#302d33'],
    stones: ['#7d828e', '#5d5f69', '#aebccc'],
    lip: '#ffffff',
    dust: ['#ffffff', '#cfe4f7'],
    tree: ['#3c6e5c', '#4d7f6c', '#2f5c50'],
    hills: ['#b9cfe2', '#97b4cf', '#7698b8'],
  },
};

export const SKIES: Record<BiomeKey, SkyPalette[]> = {
  summer: [
    ['#3f8fdc', '#9fd2f2', '#e8f4d8', '#fff2b8'],
    ['#5b8fc9', '#f3cf9a', '#fdeac0', '#ffc96a'],
  ],
  winter: [
    ['#3f78bd', '#a3c9ee', '#eef7ff', '#ffffff'],
    ['#565ca8', '#bfa8dc', '#f9d9e3', '#ffd6e8'],
  ],
};
