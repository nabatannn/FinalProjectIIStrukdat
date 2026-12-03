import { MapView } from './map.js';
import { UI } from './ui.js';
import { Graph } from './graph.js';

let idCounter = 0;

const state = {
  start: null,
  destinations: [],
  addKind: 'start',
  graphVisible: false,
};

const mapView = new MapView({
  container: 'map',
  onClick: (lngLat) => addPoint(state.addKind, lngLat),
  onMarkerClick: (id) => removePoint(id),
});

const ui = new UI({
  onAddKind: setAddKind,
  onReset: resetAll,
  onRemovePoint: removePoint,
  onMovePoint: moveDestination,
  onRoute: () => ui.showToast('Perhitungan rute ditambahkan pada tahap berikutnya.'),
  onSearch: searchPlaces,
  onPickSearch: (place) => {
    addPoint(state.addKind, place);
    ui.showToast(`Ditambahkan: ${place.name.split(',')[0]}`);
  },
  onToggleGraph: (visible) => {
    state.graphVisible = visible;
    mapView.setGraphVisible(visible);
  },
});

function nextId() {
  idCounter += 1;
  return `dest-${idCounter}`;
}

function addPoint(kind, { lng, lat, name }) {
  if (kind === 'start') {
    state.start = {
      id: 'start',
      type: 'start',
      lng,
      lat,
      name: name || 'Titik Awal',
    };
    state.addKind = 'dest';
  } else {
    state.destinations.push({
      id: nextId(),
      type: 'dest',
      lng,
      lat,
      name: name || `Tujuan ${state.destinations.length + 1}`,
    });
    state.addKind = 'dest';
  }
  refresh();
}

function removePoint(id) {
  if (state.start?.id === id) {
    state.start = null;
    state.addKind = 'start';
  } else {
    state.destinations = state.destinations.filter((point) => point.id !== id);
  }
  refresh();
}

function moveDestination(id, direction) {
  const index = state.destinations.findIndex((point) => point.id === id);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= state.destinations.length) return;
  [state.destinations[index], state.destinations[target]] = [
    state.destinations[target],
    state.destinations[index],
  ];
  refresh();
}

function setAddKind(kind) {
  state.addKind = kind;
  ui.setAddKind(kind);
}

function resetAll() {
  state.start = null;
  state.destinations = [];
  state.addKind = 'start';
  refresh();
}

function refresh() {
  const points = state.start ? [state.start, ...state.destinations] : [...state.destinations];
  const labels = new Map();
  if (state.start) labels.set(state.start.id, 'S');
  state.destinations.forEach((point, index) => labels.set(point.id, String(index + 1)));

  mapView.setMarkers(points, labels);
  ui.renderPoints(state.start, state.destinations);
  ui.setAddKind(state.addKind);
  updateGraph();
}

function formatDistance(meters) {
  if (!Number.isFinite(meters)) return '—';
  return meters >= 1000 ? `${(meters / 1000).toFixed(2)} km` : `${Math.round(meters)} m`;
}

function updateGraph() {
  if (!state.start) {
    state.graphVisible = false;
    mapView.setGraph([], []);
    mapView.setGraphVisible(false);
    ui.renderAnalysis({ hasStart: false });
    return;
  }

  const points = [state.start, ...state.destinations];
  const graph = Graph.fromPoints(points);
  const labels = points.map((_, index) => (index === 0 ? 'S' : String(index)));

  const bfs = graph.bfs(0).map((index) => labels[index]);
  const dfs = graph.dfs(0).map((index) => labels[index]);
  const { dist } = graph.dijkstra(0);
  const dijkstra = state.destinations.map((_, offset) => {
    const index = offset + 1;
    return { label: labels[index], distance: formatDistance(dist[index]) };
  });

  const edges = [];
  for (let i = 0; i < points.length; i += 1) {
    for (let j = i + 1; j < points.length; j += 1) {
      edges.push([i, j]);
    }
  }

  mapView.setGraph(points, edges);
  mapView.setGraphVisible(state.graphVisible);
  ui.renderAnalysis({ hasStart: true, bfs, dfs, dijkstra });
}

async function searchPlaces(query) {
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&q=${encodeURIComponent(
    query,
  )}`;
  const response = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(`Nominatim HTTP ${response.status}`);
  const data = await response.json();
  return data.map((item) => ({
    name: item.display_name,
    lng: Number(item.lon),
    lat: Number(item.lat),
  }));
}

const threeDBtn = document.getElementById('btn-3d');
threeDBtn?.addEventListener('click', () => {
  const enabled = !mapView.is3D;
  mapView.set3D(enabled);
  threeDBtn.textContent = enabled ? 'Mode 2D' : 'Mode 3D';
});

refresh();

/*tes*/
