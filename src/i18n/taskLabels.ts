import type { Priority } from '../taskModel.js';
import type { Key } from './core.js';

export const priorityKeys = {
  high: 'priorityHigh',
  medium: 'priorityMedium',
  low: 'priorityLow',
} as const satisfies Record<Priority, Key>;
