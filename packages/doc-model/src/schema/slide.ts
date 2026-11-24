import { z } from 'zod';
import { ElementSchema } from './element.js';

export const SlideSchema = z.object({
  id: z.string(),
  name: z.string().default('Slide'),
  background: z.string().default('#ffffff'),
  layoutId: z.string().optional(),
  elements: z.record(z.string(), ElementSchema).default({}),
  notes: z.string().default(''),
  hidden: z.boolean().default(false),
  transition: z.enum(['none', 'fade', 'push', 'wipe']).default('none'),
  transitionDuration: z.number().default(0.5)
});

export type Slide = z.infer<typeof SlideSchema>;
