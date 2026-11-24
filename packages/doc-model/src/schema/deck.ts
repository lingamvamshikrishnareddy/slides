import { z } from 'zod';
import { SlideSchema } from './slide.js';

export const ThemeSchema = z.object({
  id: z.string(),
  name: z.string(),
  colors: z.object({
    background: z.string().default('#ffffff'),
    text: z.string().default('#0f172a'),
    primary: z.string().default('#2563eb'),
    secondary: z.string().default('#64748b'),
    accent: z.string().default('#38bdf8')
  }),
  fonts: z.object({
    heading: z.string().default('Inter'),
    body: z.string().default('Inter')
  })
});

export const DeckSchema = z.object({
  schemaVersion: z.number().default(1),
  id: z.string(),
  title: z.string().default('Untitled presentation'),
  width: z.number().default(960),
  height: z.number().default(540),
  slideOrder: z.array(z.string()).default([]),
  slides: z.record(z.string(), SlideSchema).default({}),
  theme: ThemeSchema
});

export type Theme = z.infer<typeof ThemeSchema>;
export type Deck = z.infer<typeof DeckSchema>;
