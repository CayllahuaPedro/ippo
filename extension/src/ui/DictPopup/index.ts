import type { MineState, PopupMiner } from '../../core/cards';
import { renderMineButton, renderPopupHtml, POPUP_CSS, type PopupData } from './html';

export type { PopupData };

type Bounds = Pick<DOMRect, 'top' | 'bottom' | 'left' | 'right'>;

export type DictPopupOptions = {
  bounds?: () => Bounds;
};

const viewportBounds = (): Bounds => ({
  top: 0,
  left: 0,
  bottom: window.innerHeight,
  right: window.innerWidth,
});

export class DictPopup {
  private host: HTMLElement;
  private root: ShadowRoot;
  private shown = 0;
  private readonly bounds: () => Bounds;

  constructor(parent: HTMLElement = document.body, options: DictPopupOptions = {}) {
    this.bounds = options.bounds ?? viewportBounds;
    this.host = document.createElement('div');
    this.host.className = 'mjp-popup-host';
    this.root = this.host.attachShadow({ mode: 'open' });
    parent.append(this.host);
  }

  show(
    anchor: DOMRect,
    data: PopupData,
    placement: 'below' | 'above' = 'below',
    miner?: PopupMiner,
  ): void {
    const id = ++this.shown;
    const mine: MineState | undefined = miner ? 'checking' : undefined;
    this.root.innerHTML = `<style>${POPUP_CSS}</style>${renderPopupHtml({ ...data, mine })}`;
    const popup = this.root.querySelector('.mjp-popup') as HTMLElement;
    const bounds = this.bounds();
    const left = Math.max(
      bounds.left + 8,
      Math.min(anchor.left, bounds.right - popup.offsetWidth - 8),
    );
    const room =
      placement === 'above' ? anchor.top - bounds.top - 16 : bounds.bottom - anchor.bottom - 16;
    const height = Math.min(popup.offsetHeight, room);
    if (height < popup.offsetHeight) popup.style.maxHeight = `${Math.max(0, room)}px`;
    const top = placement === 'above' ? anchor.top - height - 8 : anchor.bottom + 8;
    popup.style.top = `${top}px`;
    popup.style.left = `${left}px`;
    if (miner) this.connectMiner(id, miner);
  }

  hide(): void {
    this.shown++;
    this.root.innerHTML = '';
  }

  private connectMiner(id: number, miner: PopupMiner): void {
    let current: MineState = 'checking';
    const setState = (state: MineState) => {
      if (id !== this.shown) return;
      current = state;
      this.root.querySelector('.mjp-mine')?.replaceWith(this.mineButton(state));
    };
    this.root.querySelector('.mjp-actions')?.addEventListener('click', (event) => {
      if (!(event.target as Element).closest('.mjp-mine:not(:disabled)')) return;
      setState('saving');
      void miner.mine().then(setState);
    });
    void miner.status().then((state) => {
      if (current === 'checking') setState(state);
    });
  }

  private mineButton(state: MineState): Element {
    const template = document.createElement('template');
    template.innerHTML = renderMineButton(state);
    return template.content.firstElementChild!;
  }
}
