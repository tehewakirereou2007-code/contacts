// State
let appState = {
  user: null,
  currentHouse: null,
  currentImages: [],
  currentImageIndex: 0,
  is3DMode: true,
  scene: null,
  camera: null,
  renderer: null,
  mesh: null,
  textureLoader: null,
  animationId: null,
  controls: null
};

// Utils
const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);

// Init
document.addEventListener('DOMContentLoaded', async () => {
  await checkAuth();
  initMainMap(); // Init Map if on home/search
  await loadNeighborhoods();

  // Only search houses if the grid exists (Home or Apartments page)
  if ($('#houses')) {
    await searchHouses();
  }

  // Event Listeners
  if ($('#searchBtn')) $('#searchBtn').addEventListener('click', () => searchHouses($('#searchInput').value));
  if ($('#searchInput')) $('#searchInput').addEventListener('keypress', (e) => { if (e.key === 'Enter') searchHouses(e.target.value); });

  // Modal
  if ($('.close')) $$('.close').forEach(b => b.addEventListener('click', closeModal));
  window.addEventListener('click', (e) => { if (e.target.classList.contains('modal')) closeModal(); });

  // Viewer Controls
  if ($('#prevImg')) $('#prevImg').addEventListener('click', () => changeImage(-1));
  if ($('#nextImg')) $('#nextImg').addEventListener('click', () => changeImage(1));
  if ($('#toggle3D')) $('#toggle3D').addEventListener('click', toggle3D);

  // Reservation
  if ($('#reserveBtn')) $('#reserveBtn').addEventListener('click', makeReservation);

  // Comments
  if ($('#submitComment')) $('#submitComment').addEventListener('click', submitComment);

  // Reservation Form
  if ($('#reservationForm')) $('#reservationForm').addEventListener('submit', handleReservationSubmit);
  if ($('#closeResModal')) $('#closeResModal').addEventListener('click', () => $('#reservationModal').style.display = 'none');

  // Welcome Modal Handlers
  if ($('#closeWelcome')) $('#closeWelcome').addEventListener('click', closeWelcome);
  if ($('#skipWelcome')) $('#skipWelcome').addEventListener('click', closeWelcome);

  // Auth Logout
  if ($('#logoutBtn')) $('#logoutBtn').addEventListener('click', async () => {
    await fetch('/api/logout');
    location.href = '/';
  });

  // Admin: Add House
  if ($('#addHouseForm')) $('#addHouseForm').addEventListener('submit', handleAddHouse);
});

async function handleAddHouse(e) {
  e.preventDefault();

  const formData = new FormData();
  formData.append('title', $('#hTitle').value);
  formData.append('description', $('#hDesc').value);
  formData.append('price', $('#hPrice').value);
  formData.append('neighborhood', $('#hNeighborhood').value);
  formData.append('type', $('#hType').value);
  formData.append('lat', $('#hLat').value);
  formData.append('lng', $('#hLng').value);

  const fileInput = $('#hImage');
  if (fileInput.files.length > 0) {
    formData.append('images', fileInput.files[0]);
  }

  try {
    // Show loading state
    const btn = e.target.querySelector('button[type="submit"]');
    const originalText = btn.innerHTML;
    btn.innerHTML = 'Publication en cours...';
    btn.disabled = true;

    const res = await fetch('/api/houses', {
      method: 'POST',
      body: formData
    });
    const data = await res.json();

    if (data.id) {
      alert('Annonce publiée avec succès !');
      e.target.reset();
      window.loadVendorHouses();
    } else {
      alert('Erreur: ' + (data.error || 'Inconnue'));
    }

    btn.innerHTML = originalText;
    btn.disabled = false;
  } catch (err) {
    console.error(err);
    alert('Erreur lors de la publication.');
  }
}

function closeWelcome() {
  $('#welcomeModal').style.display = 'none';
  sessionStorage.setItem('welcomeSeen', 'true');
}

function initMainMap() {
  if (!document.getElementById('mainMap')) return;
  // Initialize Leaflet Map
  window.mainMap = L.map('mainMap').setView([6.1375, 1.2125], 13);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© OpenStreetMap'
  }).addTo(window.mainMap);
}

async function checkAuth() {
  try {
    const res = await fetch('/api/profile');
    const data = await res.json();
    if (data.logged) {
      appState.user = data.user;
      if ($('#welcomeMsg')) {
        $('#welcomeMsg').style.display = 'inline-block';
        $('#userName').textContent = data.user.name;
      }
      if ($('#authLinks')) $('#authLinks').style.display = 'none';
      if ($('#myProfileLink')) $('#myProfileLink').style.display = 'block';
      if ($('#logoutBtn')) $('#logoutBtn').style.display = 'block';
      if ($('.auth-split-actions')) $('.auth-split-actions').style.display = 'none'; // Hide hero auth buttons

      const isVendor = (data.user.role === 'seller' || data.user.role === 'vendeur' || data.user.role === 'admin');
      if (isVendor && $('#adminLink')) {
        $('#adminLink').style.display = 'block';
      }
      if ($('#addCommentForm')) $('#addCommentForm').style.display = 'block';
      if ($('#loginToComment')) $('#loginToComment').style.display = 'none';
      if ($('#lockedContent')) $('#lockedContent').style.display = 'block'; // Show content if logged in
    } else {
      if ($('#lockedContent')) $('#lockedContent').style.display = 'none';

      // Welcome Modal Logic: Show if home page, not logged, and not seen yet
      if (location.pathname === '/' && !sessionStorage.getItem('welcomeSeen')) {
        setTimeout(() => {
          if ($('#welcomeModal')) $('#welcomeModal').style.display = 'flex';
        }, 1500);
      }
    }
  } catch (e) {
    console.error(e);
    if ($('#lockedContent')) $('#lockedContent').style.display = 'none';
  }
}

// Data Loading
async function loadNeighborhoods() {
  try {
    const res = await fetch('/api/neighborhoods');
    const data = await res.json();
    const container = $('#neighborhoods');
    if (!container) return;
    container.innerHTML = '';

    data.forEach(n => {
      const el = document.createElement('div');
      el.className = 'chip';
      el.textContent = n.name;
      el.onclick = () => {
        $$('#neighborhoods .chip').forEach(c => c.classList.remove('active'));
        el.classList.add('active');
        loadTypes(n.id);
        searchHouses(n.name);
      };
      container.appendChild(el);
    });
  } catch (e) { console.error(e); }
}

async function loadTypes(nid) {
  try {
    const res = await fetch(`/api/neighborhoods/${nid}/types`);
    const data = await res.json();
    const container = $('#types');
    if (!container) return;
    container.innerHTML = '';

    if (data.length === 0) {
      container.innerHTML = '<span style="color:var(--text-muted)">Aucun type trouvé.</span>';
      return;
    }

    data.forEach(t => {
      const el = document.createElement('div');
      el.className = 'chip';
      el.textContent = t.name;
      el.onclick = () => {
        $$('#types .chip').forEach(c => c.classList.remove('active'));
        el.classList.add('active');
        loadHousesByType(t.id);
      };
      container.appendChild(el);
    });
  } catch (e) { console.error(e); }
}

async function searchHouses(query = '') {
  try {
    const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
    const data = await res.json();
    renderHouses(data);
    updateMapMarkers(data);
  } catch (e) { console.error(e); }
}

async function loadHousesByType(tid) {
  try {
    const res = await fetch(`/api/types/${tid}/houses`);
    const data = await res.json();
    renderHouses(data);
    updateMapMarkers(data);
  } catch (e) { console.error(e); }
}

function updateMapMarkers(houses) {
  if (!window.mainMap) return;
  // Clear existing markers if any (simple way: search for markers)
  window.mainMap.eachLayer(layer => {
    if (layer instanceof L.Marker) window.mainMap.removeLayer(layer);
  });

  houses.forEach(h => {
    if (h.lat && h.lng) {
      const m = L.marker([h.lat, h.lng]).addTo(window.mainMap);
      m.bindPopup(`
                <b>${h.title}</b><br>
                ${h.price.toLocaleString()} FCFA<br>
                <button onclick="openModal(${h.id})" class="btn small primary" style="margin-top:5px; font-size:10px;">Voir</button>
            `);
    }
  });
}

function renderHouses(houses) {
  const container = $('#houses');
  if (!container) return;
  container.innerHTML = '';

  if (houses.length === 0) {
    container.innerHTML = '<div style="text-align:center; width:100%; grid-column:1/-1; padding:50px; opacity:0.6;">Aucune maison trouvée.</div>';
    return;
  }

  houses.forEach((h, index) => {
    const card = document.createElement('div');
    card.className = 'card animate-fade';
    card.style.animationDelay = `${index * 0.1}s`;

    const imgUrl = (h.images && h.images.length > 0) ? h.images[0] : 'https://via.placeholder.com/400x300?text=No+Image';
    const isRented = h.status === 'loué';

    card.innerHTML = `
            <div class="badge ${isRented ? 'rented' : 'available'}">${h.status}</div>
            <img src="${imgUrl}" class="card-img" alt="${h.title}" style="${isRented ? 'filter: grayscale(0.8); opacity:0.7;' : ''}">
            <div class="card-body">
                <div class="card-price" style="display:none;">${h.price.toLocaleString()} FCFA</div>
                <h3 class="card-title">${h.title}</h3>
                <div class="card-meta">
                    <span>📍 ${h.neighborhood || ''}</span>
                    <span>🏠 ${h.type || 'Maison'}</span>
                </div>
                <div class="card-footer-actions" style="display:flex; gap:10px; margin-top:15px; border-top:1px solid var(--border); padding-top:10px;">
                  <button class="btn primary small btn-visit" style="flex:1">Visiter</button>
                  <button class="btn outline small" style="flex:1; cursor:default; font-weight:700; color:var(--primary)">${h.price.toLocaleString()} FCFA</button>
                </div>
            </div>
        `;

    // Safer Event Handling
    const visitBtn = card.querySelector('.btn-visit');
    if (visitBtn) {
      visitBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        openModal(h.id);
      });
    }

    card.onclick = () => openModal(h.id);
    container.appendChild(card);
  });
}

// Modal & 3D
// Modal & 3D
window.openModal = async function (hid) {
  const modal = $('#viewerModal');
  if (!modal) return;
  modal.style.display = 'flex';
  document.body.style.overflow = 'hidden';

  try {
    const res = await fetch(`/api/houses/${hid}`);
    const data = await res.json();

    if (data.error) return alert(data.error);

    const h = data.house;
    appState.currentHouse = h;
    appState.currentImages = h.images.length ? h.images : ['https://via.placeholder.com/800x600?text=No+Image'];
    appState.currentImageIndex = 0;

    // Reset 3D mode for new house
    appState.is3DMode = true;
    if ($('#toggle3D')) $('#toggle3D').innerHTML = "🔄";

    // Populate info
    const isRented = h.status === 'loué';
    $('#houseInfo').innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:flex-start;">
              <h2 style="font-family:'Playfair Display', serif; margin-bottom:10px; flex:1;">${h.title}</h2>
              <div class="badge ${isRented ? 'rented' : 'available'}" style="position:static; margin-left:10px;">${h.status}</div>
            </div>
            <div style="font-size:1.8rem; color:var(--primary); font-weight:700; margin-bottom:15px;">${h.price.toLocaleString()} FCFA <span style="font-size:0.9rem; color:var(--text-muted); font-weight:400;">/ mois</span></div>
            <div style="display:flex; gap:15px; margin-bottom:20px; font-size:1rem; color:var(--text-muted)">
                <span>📍 <strong>Quartier:</strong> ${h.neighborhood}</span>
                <span>•</span>
                <span>🏠 <strong>Type:</strong> ${h.type}</span>
            </div>
            <div style="background:var(--bg-main); padding:20px; border-radius:15px; border:1px solid var(--border); margin-bottom:20px;">
              <p style="white-space: pre-wrap; line-height:1.8">${h.description}</p>
            </div>
        `;

    renderComments(data.comments);
    renderComments(data.comments);

    // Slight delay to ensure modal is rendered and dimensions are calc'd
    setTimeout(() => {
      init3DViewer();
    }, 100);

  } catch (e) { console.error(e); }
}

window.closeModal = function () {
  const modal = $('#viewerModal');
  if (modal) modal.style.display = 'none';

  if ($('#welcomeModal') && $('#welcomeModal').style.display === 'flex') {
    // Close welcome modal logic separaterly
  }

  document.body.style.overflow = 'auto';
  if (appState.animationId) cancelAnimationFrame(appState.animationId);
  if (appState.renderer) {
    const v = $('#viewer');
    const canvases = v.querySelectorAll('canvas');
    canvases.forEach(c => c.remove());
    appState.renderer = null;
    appState.scene = null;
  }
}

function init3DViewer() {
  const container = $('#viewer');
  if (!container) return;

  const width = container.clientWidth;
  const height = container.clientHeight;

  // Cleanup if exists
  if (appState.renderer) {
    const canvases = container.querySelectorAll('canvas');
    canvases.forEach(c => c.remove());
  }

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0a0a0a);
  const camera = new THREE.PerspectiveCamera(75, width / height, 0.1, 1000);
  camera.position.set(0, 0, 0.1);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setSize(width, height);
  container.appendChild(renderer.domElement);

  const controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableZoom = true;
  controls.enablePan = false;
  controls.rotateSpeed = -0.3;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 0.5;
  controls.enableDamping = true;
  controls.dampingFactor = 0.05;

  appState.scene = scene;
  appState.camera = camera;
  appState.renderer = renderer;
  appState.controls = controls;
  appState.textureLoader = new THREE.TextureLoader();
  updateGeometry();
  loadImageTo3D(appState.currentImages[0]);

  function animate() {
    appState.animationId = requestAnimationFrame(animate);

    // Custom Animation logic
    if (appState.is3DMode) {
      controls.autoRotate = true;
      controls.autoRotateSpeed = 0.5;
    } else {
      // "Sophisticated" 2D mode: Subtle panning/breathing
      controls.autoRotate = false;
      const time = Date.now() * 0.0005;
      camera.position.x = Math.sin(time) * 50;
      camera.position.y = Math.cos(time * 0.8) * 30;
      camera.lookAt(0, 0, 0);
    }

    controls.update();
    renderer.render(scene, camera);
  }
  animate();
}

function loadImageTo3D(url) {
  if (!appState.textureLoader) return;
  appState.textureLoader.load(url, (texture) => {
    if (appState.mesh) {
      appState.mesh.material.map = texture;
      appState.mesh.material.needsUpdate = true;
    }
  });
}

window.changeImage = function (dir) {
  appState.currentImageIndex += dir;
  if (appState.currentImageIndex < 0) appState.currentImageIndex = appState.currentImages.length - 1;
  if (appState.currentImageIndex >= appState.currentImages.length) appState.currentImageIndex = 0;

  loadImageTo3D(appState.currentImages[appState.currentImageIndex]);
}

function updateGeometry() {
  if (!appState.scene) return;

  // Remove old mesh
  if (appState.mesh) {
    appState.scene.remove(appState.mesh);
    if (appState.mesh.geometry) appState.mesh.geometry.dispose();
    if (appState.mesh.material) appState.mesh.material.dispose();
  }

  let geometry;
  if (appState.is3DMode) {
    // 360 Sphere
    geometry = new THREE.SphereGeometry(500, 60, 40);
    geometry.scale(-1, 1, 1);
  } else {
    // Flat Plane
    geometry = new THREE.PlaneGeometry(800, 600);
  }

  const material = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geometry, material);

  if (!appState.is3DMode) {
    mesh.rotation.y = Math.PI; // Face the camera
    mesh.scale.x = -1; // Fix mirroring if any
  }

  appState.scene.add(mesh);
  appState.mesh = mesh;

  if (appState.currentImages && appState.currentImages.length > 0) {
    loadImageTo3D(appState.currentImages[appState.currentImageIndex]);
  }
}

window.toggle3D = function () {
  appState.is3DMode = !appState.is3DMode;

  updateGeometry();

  if (appState.controls) {
    appState.controls.autoRotate = appState.is3DMode;
    appState.controls.reset();
  }

  $('#toggle3D').innerHTML = appState.is3DMode ? "Photo (2D)" : "360° (3D)";
  $('#toggle3D').title = appState.is3DMode ? "Passer en mode Photo standard" : "Passer en mode 360°";
}

async function makeReservation() {
  if (!appState.user) {
    if (confirm("Veuillez vous connecter pour réserver. Voulez-vous être redirigé vers la page de connexion ?")) {
      location.href = '/login.html';
    }
    return;
  }

  if ($('#resName')) $('#resName').value = appState.user.name || '';
  if ($('#resPhone')) $('#resPhone').value = appState.user.phone || '';

  $('#reservationModal').style.display = 'flex';
}

async function handleReservationSubmit(e) {
  e.preventDefault();
  const name = $('#resName').value;
  const phone = $('#resPhone').value;
  const message = $('#resMessage').value;

  try {
    const res = await fetch(`/api/houses/${appState.currentHouse.id}/reserve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: appState.user.id, name, phone, message })
    });
    const data = await res.json();
    if (data.whatsapp) {
      $('#reservationModal').style.display = 'none';
      window.open(data.whatsapp, '_blank');
    }
    else { alert('Erreur lors de la réservation'); }
  } catch (e) { console.error(e); }
}

function renderComments(comments) {
  const list = $('#commentsList');
  if (!list) return;
  list.innerHTML = '';
  if (!comments || comments.length === 0) {
    list.innerHTML = '<div style="opacity:0.6; font-size:0.9rem;">Aucun avis pour le moment.</div>';
    return;
  }
  comments.forEach(c => {
    const el = document.createElement('div');
    el.className = 'comment-card';
    el.innerHTML = `
            <div style="display:flex; justify-content:space-between; font-size:0.8rem; margin-bottom:5px;">
                <span style="font-weight:600;">${c.user_name || 'Utilisateur'}</span>
                <span style="opacity:0.6;">${new Date(c.created_at).toLocaleDateString()}</span>
            </div>
            <div style="color:#d4af37; margin-bottom:5px;">${'★'.repeat(c.rating)}${'☆'.repeat(5 - c.rating)}</div>
            <div style="font-size:0.9rem;">${c.comment}</div>
        `;
    list.appendChild(el);
  });
}

async function submitComment() {
  if (!appState.user) return;
  const txt = $('#commentText').value;
  const rating = $('#commentRating').value;
  if (!txt) return alert('Ecrivez un commentaire.');

  try {
    const res = await fetch(`/api/houses/${appState.currentHouse.id}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rating, comment: txt })
    });
    const data = await res.json();
    if (data.id) {
      $('#commentText').value = '';
      const refresh = await fetch(`/api/houses/${appState.currentHouse.id}`);
      const freshData = await refresh.json();
      renderComments(freshData.comments);
    }
  } catch (e) { console.error(e); }
}

// Global functions for Admin/Profile
window.loadVendorHouses = async function () {
  const container = $('#myHousesList');
  if (!container) return;
  try {
    const res = await fetch('/api/my-houses');
    const houses = await res.json();
    container.innerHTML = '';
    if (houses.length === 0) {
      container.innerHTML = '<p style="opacity:0.6; padding:20px; text-align:center;">Aucune annonce publiée.</p>';
      return;
    }
    houses.forEach(h => {
      const div = document.createElement('div');
      div.className = 'card';
      div.style.marginBottom = '20px';
      div.style.cursor = 'default';
      const img = h.images[0] || 'https://via.placeholder.com/100';
      const isRented = h.status === 'loué';
      div.innerHTML = `
                <div style="padding:20px; display:flex; gap:20px; align-items:center;">
                    <img src="${img}" style="width:100px; height:80px; object-fit:cover; border-radius:15px; box-shadow:0 5px 15px rgba(0,0,0,0.1);">
                    <div style="flex:1">
                        <div style="font-weight:700; font-size:1.1rem; margin-bottom:5px;">${h.title}</div>
                        <div style="color:var(--primary); font-weight:600;">${h.price.toLocaleString()} FCFA</div>
                        <div class="badge ${isRented ? 'rented' : 'available'}" style="position:static; display:inline-block; margin-top:10px; font-size:0.7rem;">${h.status}</div>
                    </div>
                    <div style="display:flex; flex-direction:column; gap:10px;">
                      <button onclick="toggleHouseStatus(${h.id})" class="btn small ${isRented ? 'primary' : 'outline'}" style="width:120px; justify-content:center;">
                        ${isRented ? '✔️ Libérer' : '🔒 Loué'}
                      </button>
                      <button onclick="deleteHouse(${h.id})" class="btn small" style="background:#ff47571a; color:#ff4757; width:120px; justify-content:center; border:1px solid #ff475733;">Supprimer</button>
                    </div>
                </div>
            `;
      container.appendChild(div);
    });
  } catch (e) { console.error(e); }
};

window.toggleHouseStatus = async function (id) {
  try {
    const res = await fetch(`/api/houses/${id}/toggle-status`, { method: 'POST' });
    if (res.ok) { window.loadVendorHouses(); }
    else { alert('Erreur'); }
  } catch (e) { alert(e); }
};

window.deleteHouse = async function (id) {
  if (!confirm('Voulez-vous vraiment supprimer cette annonce ?')) return;
  try {
    const res = await fetch(`/api/houses/${id}`, { method: 'DELETE' });
    if (res.ok) { window.loadVendorHouses(); }
  } catch (e) { alert(e); }
};

window.handleVisitClick = function () {
  location.href = '/apartments.html';
};

window.loadVendorReservations = async function () {
  const container = $('#vendorReservationsList');
  if (!container) return;
  try {
    const res = await fetch('/api/seller/reservations');
    const revs = await res.json();
    container.innerHTML = '';
    if (revs.length === 0) {
      container.innerHTML = '<p style="opacity:0.6">Aucune réservation reçue.</p>';
      return;
    }
    revs.forEach(r => {
      const div = document.createElement('div');
      div.className = 'card';
      div.style.marginBottom = '15px';
      let actions = '';
      if (r.status === 'pending') {
        actions = `
            <div style="margin-top:10px; display:flex; gap:10px;">
                <button onclick="updateReservation(${r.id}, 'accept')" class="btn small primary">Accepter</button>
                <button onclick="updateReservation(${r.id}, 'reject')" class="btn small outline" style="border-color:#ff4757; color:#ff4757">Rejeter</button>
            </div>
          `;
      } else {
        const color = r.status === 'accepted' ? '#2ed573' : '#ff4757';
        actions = `<div style="margin-top:10px; font-weight:bold; color:${color}">${r.status.toUpperCase()}</div>`;
      }
      div.innerHTML = `
                <div style="padding:15px;">
                    <div style="font-weight:bold; font-size:1.1rem;">${r.house_title}</div>
                    <div style="color:var(--primary); font-size:0.9rem; margin:5px 0;">Client: ${r.user_name || 'Inconnu'} (${r.phone})</div>
                    <div style="font-style:italic; font-size:0.95rem; margin-bottom:10px;">"${r.message}"</div>
                    <div style="font-size:0.75rem; opacity:0.6;">${new Date(r.created_at).toLocaleString()}</div>
                    ${actions}
                </div>
            `;
      container.appendChild(div);
    });
  } catch (e) { console.error(e); }
};

window.updateReservation = async function (id, action) {
  if (!confirm(`${action === 'accept' ? 'Accepter' : 'Rejeter'} cette réservation ?`)) return;
  try {
    const res = await fetch(`/api/reservations/${id}/${action}`, { method: 'POST' });
    if (res.ok) {
      window.loadVendorReservations();
      if (window.loadDashboardStats) window.loadDashboardStats();
    }
  } catch (e) { alert(e); }
};
