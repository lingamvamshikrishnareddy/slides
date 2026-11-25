import { z } from 'zod';

export const ElementBaseSchema = z.object({
  id: z.string(),
  name: z.string(),
  x: z.number(),
  y: z.number(),
  w: z.number().min(1),
  h: z.number().min(1),
  rotation: z.number().default(0),
  flipX: z.boolean().default(false),
  flipY: z.boolean().default(false),
  opacity: z.number().min(0).max(1).default(1),
  locked: z.boolean().default(false),
  hidden: z.boolean().default(false),
  altText: z.string().optional(),
  z: z.string()
});

export const TextElementSchema = ElementBaseSchema.extend({
  type: z.literal('text'),
  content: z.string().default('Click to add text'),
  fontSize: z.number().default(24),
  fontFamily: z.string().default('Inter'),
  color: z.string().default('#0f172a'),
  bold: z.boolean().default(false),
  italic: z.boolean().default(false),
  underline: z.boolean().default(false),
  strikethrough: z.boolean().optional().default(false),
  align: z.enum(['left', 'center', 'right', 'justify']).default('left'),
  verticalAlign: z.enum(['top', 'middle', 'bottom']).default('top'),
  backgroundColor: z.string().optional()
});

export const ShapeElementSchema = ElementBaseSchema.extend({
  type: z.literal('shape'),
  shapeType: z.enum(['rect', 'ellipse', 'triangle', 'star', 'arrow', 'diamond', 'hexagon', 'callout']).default('rect'),
  fill: z.string().default('#3b82f6'),
  stroke: z.string().default('#1d4ed8'),
  strokeWidth: z.number().min(0).default(1),
  cornerRadius: z.number().min(0).default(0)
});

export const ImageElementSchema = ElementBaseSchema.extend({
  type: z.literal('image'),
  src: z.string(),
  aspectRatio: z.number().optional(),
  fit: z.enum(['contain', 'cover', 'fill']).default('contain'),
  borderRadius: z.number().default(0),
  borderColor: z.string().default('transparent'),
  borderWidth: z.number().default(0)
});

export const VideoElementSchema = ElementBaseSchema.extend({
  type: z.literal('video'),
  src: z.string(),
  autoplay: z.boolean().default(false),
  loop: z.boolean().default(false),
  controls: z.boolean().default(true)
});

export const TableElementSchema = ElementBaseSchema.extend({
  type: z.literal('table'),
  rows: z.number().default(3),
  cols: z.number().default(3),
  data: z.array(z.array(z.string())).default([['Header 1', 'Header 2', 'Header 3'], ['Data 1', 'Data 2', 'Data 3'], ['Data 4', 'Data 5', 'Data 6']]),
  headerRow: z.boolean().default(true),
  striped: z.boolean().default(false),
  borderColor: z.string().default('#cbd5e1'),
  headerBg: z.string().default('#2563eb'),
  headerColor: z.string().default('#ffffff')
});

export const AudioElementSchema = ElementBaseSchema.extend({
  type: z.literal('audio'),
  src: z.string(),
  autoplay: z.boolean().default(false),
  loop: z.boolean().default(false),
  controls: z.boolean().default(true)
});

export const PathElementSchema = ElementBaseSchema.extend({
  type: z.literal('path'),
  d: z.string(),
  stroke: z.string().default('#0f172a'),
  strokeWidth: z.number().default(3),
  strokeLinecap: z.enum(['round', 'butt', 'square']).default('round'),
  strokeLinejoin: z.enum(['round', 'bevel', 'miter']).default('round')
});

export const ElementSchema = z.discriminatedUnion('type', [
  TextElementSchema,
  ShapeElementSchema,
  ImageElementSchema,
  VideoElementSchema,
  TableElementSchema,
  AudioElementSchema,
  PathElementSchema
]);

export type ElementBase = z.infer<typeof ElementBaseSchema>;
export type TextElement = z.infer<typeof TextElementSchema>;
export type ShapeElement = z.infer<typeof ShapeElementSchema>;
export type ImageElement = z.infer<typeof ImageElementSchema>;
export type VideoElement = z.infer<typeof VideoElementSchema>;
export type TableElement = z.infer<typeof TableElementSchema>;
export type AudioElement = z.infer<typeof AudioElementSchema>;
export type PathElement = z.infer<typeof PathElementSchema>;
export type SlideElement = z.infer<typeof ElementSchema>;
