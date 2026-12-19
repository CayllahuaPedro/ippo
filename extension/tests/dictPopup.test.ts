import { describe, it, expect, vi } from 'vitest';
import { renderPopupHtml } from '../src/ui/DictPopup/html';
import { DictPopup } from '../src/ui/DictPopup';

const data = {
  word: '猫',
  reading: 'ねこ',
  accentPos: 1,
  entries: [
    {
      id: '1',
      kanji: ['猫'],
      kana: ['ねこ'],
      forms: ['猫', 'ねこ'],
      common: false,
      senses: [{ pos: ['n'], gloss: ['cat'] }],
    },
  ],
};

describe('renderPopupHtml', () => {
  it("renders a Partes section with each part's word, reading and first gloss", () => {
    const entry = {
      id: '2',
      kanji: ['食肉'],
      kana: ['しょくにく'],
      forms: ['食肉'],
      common: false,
      senses: [{ pos: ['n'], gloss: ['meat', 'flesh'] }],
    };
    const html = renderPopupHtml({
      ...data,
      parts: [
        { word: '食肉', reading: 'しょくにく', entries: [entry], accentPos: null },
        { word: '目', reading: 'め', entries: [], accentPos: null },
        { word: '<b>', entries: [], accentPos: null },
      ],
    });
    for (const text of ['Partes', '食肉', 'しょくにく', 'meat', '目']) expect(html).toContain(text);
    expect(html).not.toContain('flesh');
    expect(html).toContain('&lt;b&gt;');
    expect(html).not.toContain('<b>');
  });
  it('omits the Partes section without parts', () => {
    expect(renderPopupHtml(data)).not.toContain('Partes');
    expect(renderPopupHtml({ ...data, parts: [] })).not.toContain('Partes');
  });
  it('shows word, reading, pattern and glosses', () => {
    const html = renderPopupHtml(data);
    expect(html).toContain('猫');
    expect(html).toContain('ねこ');
    expect(html).toContain('atamadaka');
    expect(html).toContain('cat');
  });
  it('shows the pitch pattern as a labelled pill with the accent position', () => {
    const html = renderPopupHtml(data);
    expect(html).toMatch(/class="mjp-pill mjp-atamadaka"[^>]*>[\s\S]*Atamadaka[\s\S]*1/);
    expect(html).toContain('<span class="mjp-pill-label">Atamadaka</span>');
    expect(html).not.toContain('mjp-pill-dot');
  });
  it('shows an unknown pill when there is no pitch data', () => {
    const html = renderPopupHtml({ ...data, accentPos: null });
    expect(html).toContain('mjp-pill mjp-unknown');
    expect(html).toContain('Sin datos de acento');
  });
  it('renders senses as a numbered list with one chip per part of speech', () => {
    const html = renderPopupHtml({
      ...data,
      entries: [{ ...data.entries[0], senses: [{ pos: ['n', 'adj-no'], gloss: ['cat'] }] }],
    });
    expect(html).toContain('<ol class="mjp-senses">');
    expect(html.match(/class="mjp-chip"/g)).toHaveLength(2);
  });
  it('shows the pos description as a tooltip on its chip, escaped', () => {
    const html = renderPopupHtml({
      ...data,
      entries: [{ ...data.entries[0], senses: [{ pos: ['n', 'adj-no'], gloss: ['cat'] }] }],
      posTags: { 'adj-no': `nouns which may take the "no" particle <x>` },
    });
    expect(html).toContain(
      '<span class="mjp-chip" title="nouns which may take the &quot;no&quot; particle &lt;x&gt;">adj-no</span>',
    );
    expect(html).toContain('<span class="mjp-chip">n</span>');
  });
  it('shows up to five senses of the first entry and counts the hidden ones', () => {
    const sense = (g: string) => ({ pos: ['n'], gloss: [g] });
    const html = renderPopupHtml({
      ...data,
      entries: [
        { ...data.entries[0], senses: ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map(sense) },
        { ...data.entries[0], id: '2', senses: [sense('other')] },
      ],
    });
    expect(html.match(/<li>/g)).toHaveLength(5);
    expect(html).not.toContain('>f<');
    expect(html).not.toContain('other');
    expect(html).toContain('3 acepciones más');
    expect(html).not.toContain('+3');
  });
  it('uses the singular when only one sense is hidden', () => {
    const sense = (g: string) => ({ pos: ['n'], gloss: [g] });
    const html = renderPopupHtml({
      ...data,
      entries: [{ ...data.entries[0], senses: ['a', 'b', 'c', 'd', 'e', 'f'].map(sense) }],
    });
    expect(html).toContain('1 acepción más');
  });
  it('omits the hidden count when every sense is shown', () => {
    expect(renderPopupHtml(data)).not.toContain('más</p>');
  });
  it('shows fallback when there are no entries', () => {
    const html = renderPopupHtml({ ...data, entries: [] });
    expect(html).toContain('No está en el diccionario');
  });
  it('escapes html in glosses', () => {
    const evil = {
      ...data,
      entries: [{ ...data.entries[0], senses: [{ pos: ['n'], gloss: ['<img src=x>'] }] }],
    };
    expect(renderPopupHtml(evil)).not.toContain('<img');
  });
});

describe('DictPopup', () => {
  it('shows and hides in shadow dom', () => {
    const popup = new DictPopup(document.body);
    popup.show({ top: 20, bottom: 36, left: 10, right: 40 } as DOMRect, data);
    const host = document.querySelector('.mjp-popup-host') as HTMLElement;
    expect(host.shadowRoot!.querySelector('.mjp-popup')).not.toBeNull();
    popup.hide();
    expect(host.shadowRoot!.querySelector('.mjp-popup')).toBeNull();
  });
  it('places the popup above the anchor when asked', () => {
    const popup = new DictPopup(document.body);
    const anchor = { top: 500, bottom: 516, left: 10, right: 40 } as DOMRect;
    const spy = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(100);
    popup.show(anchor, data, 'above');
    const host = [...document.querySelectorAll('.mjp-popup-host')].at(-1) as HTMLElement;
    expect((host.shadowRoot!.querySelector('.mjp-popup') as HTMLElement).style.top).toBe('392px');
    popup.show(anchor, data);
    expect((host.shadowRoot!.querySelector('.mjp-popup') as HTMLElement).style.top).toBe('524px');
    spy.mockRestore();
  });
  it('stays inside its bounds and shrinks when the space above is short', () => {
    const bounds = { top: 100, bottom: 700, left: 0, right: 1000 } as DOMRect;
    const popup = new DictPopup(document.body, { bounds: () => bounds });
    const anchor = { top: 300, bottom: 316, left: 10, right: 40 } as DOMRect;
    const spy = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(320);
    popup.show(anchor, data, 'above');
    const host = [...document.querySelectorAll('.mjp-popup-host')].at(-1) as HTMLElement;
    const shown = host.shadowRoot!.querySelector('.mjp-popup') as HTMLElement;
    expect(shown.style.maxHeight).toBe('184px');
    expect(shown.style.top).toBe('108px');
    spy.mockRestore();
  });
});

describe('mining from the popup', () => {
  const anchor = { top: 20, bottom: 36, left: 10, right: 40 } as DOMRect;
  const button = () =>
    [...document.querySelectorAll('.mjp-popup-host')]
      .at(-1)!
      .shadowRoot!.querySelector('.mjp-mine') as HTMLButtonElement | null;
  const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

  it('renders no mine button without a miner or without a definition', () => {
    expect(renderPopupHtml(data)).not.toContain('mjp-mine');
    expect(renderPopupHtml({ ...data, entries: [], mine: 'idle' })).not.toContain('mjp-mine');
  });

  it.each([
    ['idle', 'Añadir al mazo', false],
    ['checking', 'Añadir al mazo', true],
    ['saving', 'Añadiendo…', true],
    ['mined', 'En tu mazo', true],
    ['signed-out', 'Inicia sesión en Ippo para guardar', true],
    ['failed', 'No se pudo guardar. Reintentar', false],
  ] as const)('labels the %s state', (mine, label, disabled) => {
    const html = renderPopupHtml({ ...data, mine });
    expect(html).toContain(label);
    expect(html.includes('disabled')).toBe(disabled);
    expect(html).toContain(`data-state="${mine}"`);
  });

  it('shows a word already in the deck as mined', async () => {
    const miner = { status: vi.fn(async () => 'mined' as const), mine: vi.fn() };
    new DictPopup(document.body).show(anchor, data, 'below', miner);
    expect(button()!.dataset.state).toBe('checking');
    await settle();
    expect(button()!.dataset.state).toBe('mined');
    expect(button()!.textContent).toContain('En tu mazo');
  });

  it('mines the word on click and shows it as mined', async () => {
    let finish: (state: 'mined') => void = () => {};
    const miner = {
      status: vi.fn(async () => 'idle' as const),
      mine: vi.fn(() => new Promise<'mined'>((resolve) => (finish = resolve))),
    };
    new DictPopup(document.body).show(anchor, data, 'below', miner);
    await settle();
    button()!.click();
    expect(button()!.dataset.state).toBe('saving');
    finish('mined');
    await settle();
    expect(miner.mine).toHaveBeenCalledTimes(1);
    expect(button()!.dataset.state).toBe('mined');
  });

  it('ignores an answer that arrives after the popup moved on', async () => {
    let answer: (state: 'mined') => void = () => {};
    const slow = { status: () => new Promise<'mined'>((resolve) => (answer = resolve)), mine: vi.fn() };
    const popup = new DictPopup(document.body);
    popup.show(anchor, data, 'below', slow);
    popup.show(anchor, { ...data, word: '犬' });
    answer('mined');
    await settle();
    expect(button()).toBeNull();
  });
});

describe('renderPopupHtml for proper names', () => {
  const name = {
    word: '乃木',
    reading: 'のぎ',
    accentPos: null,
    entries: [],
    names: [{ id: '5585701', kanji: ['乃木'], kana: ['のぎ'], forms: ['乃木'], types: ['place', 'surname'], gloss: ['Nogi'] }],
  };

  it('shows a name with its reading, its kinds and its romanization, and no pitch pill or save button', () => {
    const html = renderPopupHtml({ ...name, mine: 'idle' });
    expect(html).toContain('のぎ');
    expect(html).toContain('Nombre propio · lugar, apellido');
    expect(html).toContain('Nogi');
    expect(html).not.toContain('mjp-pill');
    expect(html).not.toContain('mjp-mine');
    expect(html).not.toContain('No está en el diccionario');
  });

  it('says a word the tokenizer tagged as a name is a name even when no dictionary has it', () => {
    const html = renderPopupHtml({ word: '余接', reading: 'よせつ', accentPos: null, entries: [], name: true });
    expect(html).toContain('Nombre propio');
    expect(html).toContain('よせつ');
    expect(html).not.toContain('No está en el diccionario');
  });

  it('prefers a dictionary word over the name tag', () => {
    expect(renderPopupHtml({ ...data, name: true })).not.toContain('Nombre propio');
  });
});
