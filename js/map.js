import { CONFIG } from './config.js';

export class MapView {
  constructor({ container, onClick, onMarkerClick }) {
    this.is3D = true;
    this.markers = new Map();
    this.onClick = onClick;
    this.onMarkerClick = onMarkerClick;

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

    this.map.on('click', (event) => {
      this.onClick?.({ lng: event.lngLat.lng, lat: event.lngLat.lat });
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

  setMarkers(points, labels = new Map()) {
    const visibleIds = new Set(points.map((point) => point.id));

    for (const [id, marker] of this.markers) {
      if (!visibleIds.has(id)) {
        marker.remove();
        this.markers.delete(id);
      }
    }

    for (const point of points) {
      const kind = point.type === 'start' ? 'start' : 'dest';
      const label = labels.get(point.id) ?? '';
      let marker = this.markers.get(point.id);

      if (!marker) {
        const element = document.createElement('button');
        element.type = 'button';
        element.className = `marker marker--${kind}`;
        element.innerHTML = '<span class="marker__label"></span>';
        element.addEventListener('click', (event) => {
          event.stopPropagation();
          this.onMarkerClick?.(point.id);
        });
        marker = new maplibregl.Marker({ element, anchor: 'bottom', offset: [0, 4] })
          .setLngLat([point.lng, point.lat])
          .addTo(this.map);
        this.markers.set(point.id, marker);
      } else {
        marker.setLngLat([point.lng, point.lat]);
      }

      const element = marker.getElement();
      element.className = `marker marker--${kind}`;
      element.title = point.name || label;
      const labelEl = element.querySelector('.marker__label');
      if (labelEl) labelEl.textContent = label;
    }
  }

  clearMarkers() {
    for (const marker of this.markers.values()) marker.remove();
    this.markers.clear();
  }
}

/*tes*/