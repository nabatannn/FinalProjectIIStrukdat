import { CONFIG } from './config.js';

export class MapView {
  constructor({ container, onClick, onMarkerClick }) {
    this.is3D = true;
    this.markers = new Map();
    this.graphVisible = false;
    this.graphPoints = [];
    this.graphEdges = [];
    this.routeGeoJSON = null;
    this.animation = null;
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
      this._prepareGraph();
      this._prepareRoute();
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

  _graphGeoJSON() {
    const features = this.graphEdges
      .map(([from, to]) => {
        const a = this.graphPoints[from];
        const b = this.graphPoints[to];
        if (!a || !b) return null;
        return {
          type: 'Feature',
          geometry: {
            type: 'LineString',
            coordinates: [
              [a.lng, a.lat],
              [b.lng, b.lat],
            ],
          },
          properties: {},
        };
      })
      .filter(Boolean);

    return { type: 'FeatureCollection', features };
  }

  _prepareGraph() {
    if (!this.map.getSource('graph')) {
      this.map.addSource('graph', { type: 'geojson', data: this._graphGeoJSON() });
    }
    if (!this.map.getLayer('graph-lines')) {
      this.map.addLayer({
        id: 'graph-lines',
        type: 'line',
        source: 'graph',
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
          visibility: this.graphVisible ? 'visible' : 'none',
        },
        paint: {
          'line-color': '#38bdf8',
          'line-width': 1.5,
          'line-opacity': 0.7,
          'line-dasharray': [2, 2],
        },
      });
    }
  }

  setGraph(points, edges) {
    this.graphPoints = points;
    this.graphEdges = edges;
    const source = this.map.getSource('graph');
    if (source) source.setData(this._graphGeoJSON());
  }

  setGraphVisible(visible) {
    this.graphVisible = visible;
    if (this.map.getLayer('graph-lines')) {
      this.map.setLayoutProperty('graph-lines', 'visibility', visible ? 'visible' : 'none');
    }
  }

  _prepareRoute() {
    if (!this.map.getSource('route')) {
      this.map.addSource('route', {
        type: 'geojson',
        data: this.routeGeoJSON || { type: 'FeatureCollection', features: [] },
      });
    }
    if (!this.map.getLayer('route-casing')) {
      this.map.addLayer({
        id: 'route-casing',
        type: 'line',
        source: 'route',
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
        },
        paint: {
          'line-color': '#ffffff',
          'line-width': 9,
          'line-opacity': 0.9,
        },
      });
    }
    if (!this.map.getLayer('route-line')) {
      this.map.addLayer({
        id: 'route-line',
        type: 'line',
        source: 'route',
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
        },
        paint: {
          'line-color': '#2f80ed',
          'line-width': 5,
          'line-opacity': 1,
        },
      });
    }
  }

  setRoute(geometry) {
    if (!geometry?.coordinates?.length) {
      this.clearRoute();
      return;
    }

    this.routeGeoJSON = {
      type: 'Feature',
      geometry,
      properties: {},
    };
    const source = this.map.getSource('route');
    if (source) source.setData(this.routeGeoJSON);
  }

  clearRoute() {
    this.stopRouteAnimation();
    this.routeGeoJSON = null;
    const source = this.map.getSource('route');
    if (source) source.setData({ type: 'FeatureCollection', features: [] });
  }

  fitRoute(geometry) {
    const coordinates = geometry?.coordinates;
    if (!Array.isArray(coordinates) || !coordinates.length) return;

    const bounds = new maplibregl.LngLatBounds();
    for (const coordinate of coordinates) bounds.extend(coordinate);

    const collapsed = document.getElementById('panel')?.classList.contains('is-collapsed');
    const left = window.innerWidth > 720 ? (collapsed ? 80 : 420) : 40;
    this.map.fitBounds(bounds, {
      padding: { top: 90, bottom: 90, left, right: 80 },
      maxZoom: 16,
      duration: 900,
    });
  }

  startRouteAnimation(geometry, { duration = 8000, onEnd } = {}) {
    this.stopRouteAnimation();
    const coordinates = geometry?.coordinates;
    if (!Array.isArray(coordinates) || coordinates.length < 2) {
      onEnd?.();
      return;
    }

    const element = document.createElement('div');
    element.className = 'route-runner';
    const marker = new maplibregl.Marker({ element, anchor: 'center' })
      .setLngLat(coordinates[0])
      .addTo(this.map);

    const lengths = [];
    let total = 0;
    for (let index = 1; index < coordinates.length; index += 1) {
      const [x1, y1] = coordinates[index - 1];
      const [x2, y2] = coordinates[index];
      const length = Math.hypot(x2 - x1, y2 - y1);
      lengths.push(length);
      total += length;
    }

    if (!total) {
      marker.remove();
      onEnd?.();
      return;
    }

    const started = performance.now();
    const step = (now) => {
      const progress = Math.min((now - started) / duration, 1);
      const target = total * progress;
      let accumulated = 0;
      let segment = lengths.length - 1;

      for (let index = 0; index < lengths.length; index += 1) {
        if (target <= accumulated + lengths[index] || index === lengths.length - 1) {
          segment = index;
          break;
        }
        accumulated += lengths[index];
      }

      const segmentLength = lengths[segment] || 1;
      const ratio = Math.min(Math.max((target - accumulated) / segmentLength, 0), 1);
      const [fromLng, fromLat] = coordinates[segment];
      const [toLng, toLat] = coordinates[segment + 1] || coordinates[segment];
      const lng = fromLng + (toLng - fromLng) * ratio;
      const lat = fromLat + (toLat - fromLat) * ratio;

      marker.setLngLat([lng, lat]);
      this.map.setCenter([lng, lat]);

      if (progress < 1) {
        this.animation.raf = requestAnimationFrame(step);
      } else {
        this.animation = null;
        marker.remove();
        onEnd?.();
      }
    };

    this.animation = { marker, raf: requestAnimationFrame(step) };
  }

  stopRouteAnimation() {
    if (!this.animation) return;
    cancelAnimationFrame(this.animation.raf);
    this.animation.marker.remove();
    this.animation = null;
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