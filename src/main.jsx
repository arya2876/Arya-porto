import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css'; // sebelum App: CSS komponen boleh menimpa token & utilitas
import App from './App.jsx';

// Initialize AOS (Animate On Scroll)
import AOS from 'aos';
import 'aos/dist/aos.css';

// Initialize AOS
AOS.init({
  duration: 800,
  easing: 'ease-in-out',
  once: true,
  mirror: false,
});

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
