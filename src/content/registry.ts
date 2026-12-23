import type { SkillId } from '../engine/skills';
import { B1 } from './b01';
import { B2 } from './b02';
import { B3 } from './b03';
import { B4 } from './b04';
import { B5 } from './b05';
import { B6 } from './b06';
import { B7 } from './b07';
import { B8 } from './b08';
import { B9 } from './b09';
import { B10 } from './b10';
import { B11 } from './b11';
import { B12 } from './b12';
import { B13 } from './b13';
import { B14 } from './b14';
import type { SkillContent } from './types';

export const REGISTRY: Partial<Record<SkillId, SkillContent>> = { B1, B2, B3, B4, B5, B6, B7, B8, B9, B10, B11, B12, B13, B14 };
