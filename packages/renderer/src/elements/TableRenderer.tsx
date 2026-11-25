import React from 'react';
import type { TableElement } from '@deckforge/doc-model';

export interface TableRendererProps {
  element: TableElement;
}

export const TableRenderer: React.FC<TableRendererProps> = ({ element }) => {
  const { rows, cols, data, headerRow, striped, borderColor, headerBg, headerColor } = element;

  return (
    <table
      style={{
        width: '100%',
        height: '100%',
        borderCollapse: 'collapse',
        fontSize: '14px',
        tableLayout: 'fixed',
        border: `1px solid ${borderColor}`
      }}
    >
      <tbody>
        {Array.from({ length: rows }).map((_, r) => {
          const isHeader = headerRow && r === 0;
          const isStripe = striped && r % 2 === 1;

          return (
            <tr
              key={r}
              style={{
                backgroundColor: isHeader ? headerBg : isStripe ? '#f8fafc' : '#ffffff',
                color: isHeader ? headerColor : '#0f172a'
              }}
            >
              {Array.from({ length: cols }).map((_, c) => {
                const val = data?.[r]?.[c] ?? '';
                const CellTag = isHeader ? 'th' : 'td';
                return (
                  <CellTag
                    key={c}
                    style={{
                      border: `1px solid ${borderColor}`,
                      padding: '6px 10px',
                      fontWeight: isHeader ? 600 : 400,
                      textAlign: 'left',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    {val || (isHeader ? `Col ${c + 1}` : '-')}
                  </CellTag>
                );
              })}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
};
