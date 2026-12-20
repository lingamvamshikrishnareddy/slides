import { describe, it, expect } from 'vitest';
import JSZip from 'jszip';
import {
  importFilesToLibraryDocument,
  importPastedTextToLibraryDocument,
  importPptxToDeck
} from '../index.js';

const TINY_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

describe('@deckforge/importers', () => {
  it('parses slides, text, bullets, shapes, images, tables, notes, theme colors, 4:3 scaling, groups, and warnings', async () => {
    const zip = new JSZip();

    zip.file(
      'ppt/presentation.xml',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
      <p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
        <p:sldIdLst>
          <p:sldId id="256" r:id="rId1"/>
        </p:sldIdLst>
        <p:sldSz cx="9144000" cy="6858000" type="screen4x3"/>
      </p:presentation>`
    );

    zip.file(
      'ppt/_rels/presentation.xml.rels',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
      <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
        <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide1.xml"/>
        <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="theme/theme1.xml"/>
      </Relationships>`
    );

    zip.file(
      'ppt/theme/theme1.xml',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
      <a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Corporate Blue">
        <a:themeElements>
          <a:clrScheme name="Corp">
            <a:dk1><a:srgbClr val="112233"/></a:dk1>
            <a:lt1><a:srgbClr val="FAFAFA"/></a:lt1>
            <a:dk2><a:srgbClr val="334455"/></a:dk2>
            <a:lt2><a:srgbClr val="EEEEEE"/></a:lt2>
            <a:accent1><a:srgbClr val="0066CC"/></a:accent1>
          </a:clrScheme>
          <a:fontScheme name="CorpFonts">
            <a:majorFont><a:latin typeface="Montserrat"/></a:majorFont>
            <a:minorFont><a:latin typeface="Roboto"/></a:minorFont>
          </a:fontScheme>
        </a:themeElements>
      </a:theme>`
    );

    zip.file(
      'ppt/slides/_rels/slide1.xml.rels',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
      <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
        <Relationship Id="rId10" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/img1.png"/>
        <Relationship Id="rId11" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/notesSlide" Target="../notesSlides/notesSlide1.xml"/>
      </Relationships>`
    );

    zip.file('ppt/media/img1.png', Uint8Array.from(atob(TINY_PNG_BASE64), (c) => c.charCodeAt(0)));

    zip.file(
      'ppt/notesSlides/notesSlide1.xml',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
      <p:notes xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
        <p:cSld><p:spTree>
          <p:sp>
            <p:nvSpPr><p:cNvPr id="2" name="Notes"/><p:cNvSpPr/><p:nvPr><p:ph type="body"/></p:nvPr></p:nvSpPr>
            <p:txBody><a:bodyPr/><a:p><a:r><a:t>Presenter talking point</a:t></a:r></a:p></p:txBody>
          </p:sp>
        </p:spTree></p:cSld>
      </p:notes>`
    );

    zip.file(
      'ppt/slides/slide1.xml',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
      <p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
        <p:cSld>
          <p:bg><p:bgPr><a:solidFill><a:schemeClr val="bg1"/></a:solidFill></p:bgPr></p:bg>
          <p:spTree>
            <p:sp>
              <p:nvSpPr><p:cNvPr id="1" name="Title"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr>
              <p:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="3810000" cy="635000"/></a:xfrm></p:spPr>
              <p:txBody>
                <a:bodyPr anchor="ctr"/>
                <a:p><a:pPr algn="ctr"><a:buChar char="•"/></a:pPr><a:r><a:rPr sz="2400" b="1"/><a:t>Bullet One</a:t></a:r></a:p>
              </p:txBody>
            </p:sp>
            <p:grpSp>
              <p:grpSpPr>
                <a:xfrm>
                  <a:off x="0" y="0"/>
                  <a:ext cx="9144000" cy="6858000"/>
                  <a:chOff x="0" y="0"/>
                  <a:chExt cx="9144000" cy="6858000"/>
                </a:xfrm>
              </p:grpSpPr>
              <p:sp>
                <p:nvSpPr><p:cNvPr id="2" name="Box"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>
                <p:spPr>
                  <a:xfrm><a:off x="1270000" y="1270000"/><a:ext cx="2540000" cy="1270000"/></a:xfrm>
                  <a:prstGeom prst="roundRect"><a:avLst/></a:prstGeom>
                  <a:solidFill><a:schemeClr val="accent1"/></a:solidFill>
                </p:spPr>
              </p:sp>
            </p:grpSp>
            <p:pic>
              <p:nvPicPr><p:cNvPr id="4" name="Pic"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr>
              <p:blipFill><a:blip r:embed="rId10"/></p:blipFill>
              <p:spPr><a:xfrm><a:off x="1270000" y="2540000"/><a:ext cx="1270000" cy="1270000"/></a:xfrm></p:spPr>
            </p:pic>
            <p:graphicFrame>
              <p:nvGraphicFramePr><p:cNvPr id="3" name="Chart 1"/><p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr>
              <p:xfrm><a:off x="0" y="0"/><a:ext cx="1270000" cy="1270000"/></p:xfrm>
              <a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart"/></a:graphic>
            </p:graphicFrame>
          </p:spTree>
        </p:cSld>
      </p:sld>`
    );

    const bytes = await zip.generateAsync({ type: 'uint8array' });
    const { deck, warnings } = await importPptxToDeck(bytes);

    expect(deck.theme.name).toBe('Corporate Blue');
    expect(deck.theme.fonts.heading).toBe('Montserrat');
    expect(deck.theme.fonts.body).toBe('Roboto');

    const slide = deck.slides[deck.slideOrder[0]!]!;
    expect(slide.background.toLowerCase()).toBe('#fafafa');
    expect(slide.notes).toBe('Presenter talking point');

    const textEl = Object.values(slide.elements).find((el) => el.type === 'text');
    expect(textEl?.type).toBe('text');
    if (textEl?.type === 'text') {
      expect(textEl.content).toContain('• Bullet One');
      expect(textEl.bold).toBe(true);
      expect(textEl.align).toBe('center');
    }

    const shape = Object.values(slide.elements).find((el) => el.type === 'shape');
    expect(shape?.type).toBe('shape');
    if (shape?.type === 'shape') {
      expect(shape.fill.toLowerCase()).toBe('#0066cc');
      // 4:3 centered horizontally on 960x540 (offsetX = (960 - 720) / 2 = 120)
      expect(shape.x).toBe(220);
    }

    const pic = Object.values(slide.elements).find((el) => el.type === 'image');
    expect(pic?.type).toBe('image');
    if (pic?.type === 'image') {
      expect(pic.src.startsWith('data:image/png;base64,')).toBe(true);
    }

    expect(warnings.some((w) => w.code === 'UNSUPPORTED_ELEMENT')).toBe(true);
  });

  it('throws a clear error for invalid .pptx data', async () => {
    const badZip = new JSZip();
    badZip.file('hello.txt', 'not a pptx');
    const bytes = await badZip.generateAsync({ type: 'uint8array' });

    await expect(importPptxToDeck(bytes)).rejects.toThrow('Invalid .pptx file');
  });

  it('ingests DOCX, Markdown, pasted text, and image batches into LibraryDocuments', async () => {
    // 1. DOCX
    const docxZip = new JSZip();
    docxZip.file(
      'word/document.xml',
      `<?xml version="1.0" encoding="UTF-8"?>
      <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
        <w:body>
          <w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Physics Motion</w:t></w:r></w:p>
          <w:p><w:r><w:t>What is Newtons second law?</w:t></w:r></w:p>
          <w:p><w:r><w:t>Force equals mass times acceleration.</w:t></w:r></w:p>
        </w:body>
      </w:document>`
    );
    const docxBytes = await docxZip.generateAsync({ type: 'uint8array' });
    const docxDoc = await importFilesToLibraryDocument(
      [{ name: 'chapter-3.docx', data: docxBytes }],
      { customTitle: 'Physics - Chapter 3: Motion' }
    );
    expect(docxDoc.title).toBe('Physics - Chapter 3: Motion');
    expect(docxDoc.sourceType).toBe('docx');
    expect(docxDoc.topics.length).toBeGreaterThanOrEqual(1);
    expect(docxDoc.questions.some((q) => q.question.includes('Newtons second law'))).toBe(true);

    // 2. Markdown
    const mdBytes = new TextEncoder().encode('# Topic One\n- Point A\n\n# Topic Two\n- Point B');
    const mdDoc = await importFilesToLibraryDocument([{ name: 'notes.md', data: mdBytes }]);
    expect(mdDoc.sourceType).toBe('md');
    expect(mdDoc.pageCount).toBe(2);

    // 3. Pasted text
    const pasted = importPastedTextToLibraryDocument('Executive Summary\nRevenue grew 40%.', 'Q4 Notes');
    expect(pasted.title).toBe('Q4 Notes');
    expect(pasted.sourceType).toBe('paste');

    // 4. Images batch
    const imgBytes = Uint8Array.from(atob(TINY_PNG_BASE64), (c) => c.charCodeAt(0));
    const imgDoc = await importFilesToLibraryDocument([
      { name: 'page1.png', data: imgBytes },
      { name: 'page2.png', data: imgBytes }
    ]);
    expect(imgDoc.sourceType).toBe('image');
    expect(imgDoc.pageCount).toBe(2);
    expect(imgDoc.pages[0]!.imageDataUrl?.startsWith('data:image/png;base64,')).toBe(true);
  });
});
