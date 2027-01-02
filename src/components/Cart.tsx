import React, { useEffect, useRef } from 'react';
import { FINISHES, bikeById, rupees } from '../lib/data';
import { asset, cart, cartTotal, goTo, openBike, useCart } from '../lib/app';
import { Button, Odometer } from './Text';
import { HoldButton, Img, tilt } from './Fx';

export default function Cart() {
  const { items, open } = useCart();
  const dlg = useRef<HTMLDialogElement>(null);
  useEffect(() => { cart.load(); }, []);
  useEffect(() => {
    const d = dlg.current!;
    if (open && !d.open) { d.showModal(); document.documentElement.classList.add('locked'); }
    if (!open) { if (d.open) d.close(); document.documentElement.classList.remove('locked'); }
  }, [open]);
  const then = (f: () => void) => () => { cart.open(false); setTimeout(f, 30); };
  return (
    <dialog ref={dlg} className="cart" aria-label="Cart" onClose={() => cart.open(false)} onClick={(e) => { if (e.target === dlg.current) cart.open(false); }}>
      <div>
        <header><h2>Your cart</h2><button aria-label="Close cart" onClick={() => cart.open(false)}>✕</button></header>
        {!items.length ? (
          <div className="emptycart">
            <p>Nothing here yet. Pick a bike, choose its finish and add it.</p>
            <Button onClick={then(() => goTo('bikes'))}>See the bikes</Button>
          </div>
        ) : (
          <>
            <ul>
              {items.map((i) => {
                const b = bikeById(i.bike), f = FINISHES.find((x) => x.id === i.finish)!;
                return (
                  <li key={i.bike + i.finish} {...tilt}>
                    <Img src={asset(`bikes/${b.id}-${i.finish}.webp`)} alt={`${b.name} in ${f.name}`} />
                    <div>
                      <strong>{b.name}</strong><small>{f.name}</small><span>{rupees(b.price)}</span>
                      <div className="qty">
                        <button aria-label={`One less ${b.name}`} disabled={i.qty <= 1} onClick={() => cart.qty(i.bike, i.finish, -1)}>−</button>
                        <output aria-label="Quantity">{i.qty}</output>
                        <button aria-label={`One more ${b.name}`} disabled={i.qty >= 9} onClick={() => cart.qty(i.bike, i.finish, 1)}>+</button>
                        <button className="text" onClick={then(() => openBike(i.bike, i.finish))}>Edit</button>
                        <HoldButton label={`Remove ${b.name}, ${f.name}`} onConfirm={() => cart.remove(i.bike, i.finish)}>Remove</HoldButton>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
            <footer>
              <p><span>Subtotal</span><strong><Odometer value={rupees(cartTotal(items))} /></strong></p>
              <small>This is a frontend demonstration. There is no checkout or payment.</small>
            </footer>
          </>
        )}
      </div>
    </dialog>
  );
}
