import { CONFIG } from './config.js';

export class MapView {
  constructor({ container }) {
    this.is3D = true;
    this.markers = new Map();

    this.map = new maplibregl.Map({
      container,
      style: CONFIG.mapStyle,
      center: CONFIG.center,
      zoom: CONFIG.zoom,
      pitch: CONFIG.pitch,
      bearing: CONFIG.bearing,
      attributionControl: { compact: true },
    });

    this.map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');
    this.map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-right');
    this.map.addControl(new maplibregl.GeolocateControl({ trackUserLocation: true }), 'top-right');

    this.map.on('load', () => {
      this._prepare3D();
    });
  }

  _prepare3D() {
    if (this.map.getLayer('building-3d')) {
      try {
        this.map.setLayerZoomRange('building-3d', 13, 24);
      } catch (err) {
        console.warn('Tidak dapat mengatur layer 3D:', err);
      }
    }
  }

  set3D(enabled) {
    this.is3D = enabled;
    this.map.easeTo({
      pitch: enabled ? 55 : 0,
      bearing: enabled ? -20 : 0,
      duration: 900,
    });
    if (this.map.getLayer('building-3d')) {
      this.map.setLayoutProperty('building-3d', 'visibility', enabled ? 'visible' : 'none');
    }
  }
}

/*tes*/