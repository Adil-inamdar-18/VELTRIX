import React from 'react';
import Preloader from './components/Preloader';
import Header from './components/Header';
import Hero from './components/Hero';
import Bikes from './components/Bikes';
import Riders from './components/Riders';
import Types, { OffersBand } from './components/Types';
import Engineering from './components/Engineering';
import Blogs from './components/Blogs';
import Trade from './components/Trade';
import Footer from './components/Footer';
import Cart from './components/Cart';

export default function App() {
  return (
    <>
      <Preloader />
      <Header />
      <main>
        <Hero />
        <Bikes />
        <Riders />
        <OffersBand />
        <Types />
        <Engineering />
        <Blogs />
        <Trade />
      </main>
      <Footer />
      <Cart />
    </>
  );
}
