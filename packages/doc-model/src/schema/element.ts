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
  align: z.enum(['left', 'center', 'right', 'justify']).default('left'),
  verticalAlign: z.enum(['top', 'middle', 'bottom']).default('top')
});

export const ShapeElementSchema = ElementBaseSchema.extend({
  type: z.literal('shape'),
  shapeType: z.enum(['rect', 'ellipse', 'triangle', 'star', 'arrow']).default('rect'),
  fill: z.string().default('#3b82f6'),
  stroke: z.string().default('#1d4ed8'),
  strokeWidth: z.number().min(0).default(1),
  cornerRadius: z.number().min(0).default(0)
});

export const ImageElementSchema = ElementBaseSchema.extend({
  type: z.literal('image'),
  src: z.string(),
  aspectRatio: z.number().optional(),
  fit: z.enum(['contain', 'cover', 'fill']).default('contain')
});

export const VideoElementSchema = ElementBaseSchema.extend({
  type: z.literal('video'),
  src: z.string(),
  autoplay: z.boolean().default(false),
  loop: z.boolean().default(false),
  controls: z.boolean().default(true)
});

export const ElementSchema = z.discriminatedUnion('type', [
  TextElementSchema,
  ShapeElementSchema,
  ImageElementSchema,
  VideoElementSchema
]);

export type ElementBase = z.infer<typeof ElementBaseSchema>;
export type TextElement = z.infer<typeof TextElementSchema>;
export type ShapeElement = z.infer<typeof ShapeElementSchema>;
export type ImageElement = z.infer<typeof ImageElementSchema>;
export type VideoElement = z.infer<typeof VideoElementSchema>;
export type SlideElement = z.infer<typeof ElementSchema>;
