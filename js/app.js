import { MapView } from './map.js';

const mapView = new MapView({ container: 'map' });

const panel = document.getElementById('panel');
document.getElementById('btn-collapse')?.addEventListener('click', () => {
  panel.classList.toggle('is-collapsed');
});

const threeDBtn = document.getElementById('btn-3d');
threeDBtn?.addEventListener('click', () => {
  const enabled = !mapView.is3D;
  mapView.set3D(enabled);
  threeDBtn.textContent = enabled ? 'Mode 2D' : 'Mode 3D';
});

/*tes*/