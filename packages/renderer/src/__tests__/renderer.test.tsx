import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { SlideRenderer } from '../SlideRenderer.js';
import type { Slide } from '@deckforge/doc-model';

describe('SlideRenderer', () => {
  const dummySlide: Slide = {
    id: 'slide-1',
    name: 'Slide 1',
    background: '#ffffff',
    notes: '',
    hidden: false,
    transition: 'none',
    transitionDuration: 0.5,
    elements: {
      'el-1': {
        id: 'el-1',
        type: 'text',
        name: 'Header',
        x: 10,
        y: 20,
        w: 300,
        h: 50,
        rotation: 0,
        flipX: false,
        flipY: false,
        opacity: 1,
        locked: false,
        hidden: false,
        z: 'a0',
        content: 'Hello Deckforge',
        fontSize: 24,
        fontFamily: 'Inter',
        color: '#000000',
        bold: false,
        italic: false,
        underline: false,
        strikethrough: false,
        align: 'left',
        verticalAlign: 'top'
      }
    }
  };

  it('renders fixed 960x540 stage with elements', () => {
    render(<SlideRenderer slide={dummySlide} mode="thumb" scale={0.2} />);
    const stage = screen.getByTestId('slide-stage');
    expect(stage).toBeDefined();
    expect(stage.style.width).toBe('960px');
    expect(stage.style.height).toBe('540px');
    expect(screen.getByText('Hello Deckforge')).toBeDefined();
  });
});
