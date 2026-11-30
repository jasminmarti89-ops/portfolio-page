/* =========================================================
   "Meine Stationen" – world map with Leaflet
   All data comes from stationen.json:
   - groups:    colour and label of each group (world trips, work & education, language stays)
   - countries: country names in German and English
   - stations:  one object per place, in travel order
   Texts come from translations.js; the language follows the DE | EN switch ("langchange" event).
   ========================================================= */

document.addEventListener('DOMContentLoaded', () => {
  const mapEl = document.getElementById('map');
  const statsEl = document.getElementById('map_stats');
  if (!mapEl) return;

  const lang = () => (i18n.lang === 'en' ? 'en' : 'de');
  const escapeHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  let map = null;
  let groups = {};
  let countries = {};
  let stations = [];
  let markers = [];               // [{ marker, station }]
  const layer = { markers: null, routes: null };
  let filter = 'all';

  // language stays are shown in their own colour and with their own label
  const groupOf = (s) => groups[s.language ? 'language' : s.group];

  function placeName(s) {
    if (lang() === 'en' && s.name_en) return s.name_en;
    return s.name || countries[s.country][lang()];   // places without a name stand for the whole country
  }

  function popupHtml(s) {
    const note = lang() === 'en' ? s.note_en : s.note;
    return '<div class="map_pop">'
      + `<strong>${escapeHtml(placeName(s))}</strong>`
      + (s.name ? `<span>${escapeHtml(countries[s.country][lang()])}</span>` : '')
      + `<em>${escapeHtml(groupOf(s)[lang()])}</em>`
      + (note ? `<p>${escapeHtml(note)}</p>` : '')
      + '</div>';
  }

  function matches(s) {
    if (filter === 'all') return true;
    if (filter === 'language') return !!s.language;
    if (filter === 'home') return s.group === 'home' && !s.language;
    return s.group === filter;
  }

  // Route of one trip as polyline pieces. A jump of more than 180° in longitude (e.g. Australia -> South America
  // across the Pacific) would be drawn the wrong way round the globe, so the line is split there.
  function routePieces(points) {
    const pieces = [[]];
    points.forEach((p, i) => {
      if (i > 0 && Math.abs(p.lng - points[i - 1].lng) > 180) pieces.push([]);
      pieces[pieces.length - 1].push([p.lat, p.lng]);
    });
    return pieces.filter((piece) => piece.length > 1);
  }

  function render() {
    layer.markers.clearLayers();
    layer.routes.clearLayers();
    markers = [];

    // dashed travel routes (only when a whole trip is shown)
    ['trip2014', 'trip2018'].forEach((trip) => {
      if (filter !== 'all' && filter !== trip) return;
      routePieces(stations.filter((s) => s.group === trip)).forEach((piece) => {
        L.polyline(piece, { color: groups[trip].color, weight: 1.5, opacity: 0.55, dashArray: '4 6', interactive: false }).addTo(layer.routes);
      });
    });

    const visible = stations.filter(matches);
    visible.forEach((s) => {
      const color = groupOf(s).color;
      const marker = L.circleMarker([s.lat, s.lng], {
        radius: s.language ? 8 : 5,
        color: s.language ? '#292929' : '#fff',
        weight: s.language ? 2 : 1,
        fillColor: color,
        fillOpacity: 0.95
      }).bindPopup(popupHtml(s));
      marker.addTo(layer.markers);
      markers.push({ marker, station: s });
    });

    if (visible.length) {
      map.fitBounds(L.latLngBounds(visible.map((s) => [s.lat, s.lng])), { padding: [30, 30], maxZoom: 7 });
    }
  }

  function updateTexts() {
    const countryCount = new Set(stations.map((s) => s.country)).size;
    statsEl.textContent = i18n.t('map.stats', { places: stations.length, countries: countryCount });
    markers.forEach(({ marker, station }) => marker.setPopupContent(popupHtml(station)));
  }

  function showError() {
    mapEl.classList.add('map_error');
    mapEl.textContent = i18n.t('map.error');
  }

  // ---------- Filter buttons ----------
  document.querySelectorAll('.map_filter').forEach((btn) => {
    btn.addEventListener('click', () => {
      filter = btn.dataset.filter;
      document.querySelectorAll('.map_filter').forEach((b) => {
        b.classList.toggle('active', b === btn);
        b.setAttribute('aria-pressed', b === btn);
      });
      if (map) render();
    });
  });

  document.addEventListener('langchange', () => {
    if (map) updateTexts();
    else if (mapEl.classList.contains('map_error')) mapEl.textContent = i18n.t('map.error');
  });

  // ---------- Load data and build the map ----------
  if (typeof L === 'undefined') { showError(); return; }   // Leaflet itself could not be loaded

  fetch('stationen.json')
    .then((response) => {
      if (!response.ok) throw new Error(response.status);
      return response.json();
    })
    .then((data) => {
      ({ groups, countries, stations } = data);
      // filter buttons show a dot in the colour of their markers (colour comes from the data, not the CSS)
      document.querySelectorAll('.map_filter').forEach((btn) => {
        const group = groups[btn.dataset.filter];
        if (group) btn.style.setProperty('--dot', group.color);
      });
      // scroll-wheel zoom only after a click into the map, so scrolling the page is not caught by the map
      map = L.map(mapEl, { scrollWheelZoom: false, worldCopyJump: true, minZoom: 1 });
      map.on('click focus', () => map.scrollWheelZoom.enable());
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        maxZoom: 18
      }).addTo(map);
      layer.routes = L.layerGroup().addTo(map);
      layer.markers = L.layerGroup().addTo(map);
      render();
      updateTexts();
    })
    .catch(showError);
});
