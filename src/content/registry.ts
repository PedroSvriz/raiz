import type { SkillId } from '../engine/skills';
import { B1 } from './b01';
import { B2 } from './b02';
import { B3 } from './b03';
import { B4 } from './b04';
import type { SkillContent } from './types';

export const REGISTRY: Partial<Record<SkillId, SkillContent>> = { B1, B2, B3, B4 };
