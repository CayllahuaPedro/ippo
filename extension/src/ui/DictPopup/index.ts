import type { MineState, PopupMiner } from '../../core/cards';
import { renderMineButton, renderPopupHtml, POPUP_CSS, type PopupData } from './html';

export type { PopupData };

export class DictPopup {
  private host: HTMLElement;
  private root: ShadowRoot;
  private shown = 0;

  constructor(parent: HTMLElement = document.body) {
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
    const left = Math.max(8, Math.min(anchor.left, window.innerWidth - popup.offsetWidth - 8));
    const top =
      placement === 'above'
        ? Math.max(8, anchor.top - popup.offsetHeight - 8)
        : anchor.bottom + 8;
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
