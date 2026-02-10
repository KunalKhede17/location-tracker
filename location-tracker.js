// Global Variables
let map;
let marker;
let trackingHistory = [];
let totalTracksCount = 0;
let countriesSet = new Set();
let scene3DActive = false;
let globe = null;

// Three.js variables for 3D globe
let scene, camera, renderer, globeMesh, markerMesh;

// Initialize the application
document.addEventListener('DOMContentLoaded', function() {
    initializeMap();
    attachEventListeners();
    loadHistoryFromStorage();
});

// Initialize Leaflet Map
function initializeMap() {
    map = L.map('map').setView([20.5937, 78.9629], 4); // Default to India
    
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 18
    }).addTo(map);
    
    // Add custom styling
    setTimeout(() => {
        map.invalidateSize();
    }, 100);
}

// Attach Event Listeners
function attachEventListeners() {
    document.getElementById('trackBtn').addEventListener('click', handleTrackLocation);
    document.getElementById('demoBtn').addEventListener('click', handleDemoTracking);
    document.getElementById('satelliteView').addEventListener('click', () => switchMapView('satellite'));
    document.getElementById('streetView').addEventListener('click', () => switchMapView('street'));
    document.getElementById('toggle3D').addEventListener('click', toggle3DView);
    
    // Enter key support for phone input
    document.getElementById('phoneInput').addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            handleTrackLocation();
        }
    });
}

// Handle Track Location
async function handleTrackLocation() {
    const phoneNumber = document.getElementById('phoneInput').value.trim();
    const contactName = document.getElementById('nameInput').value.trim() || 'Unknown';
    
    if (!phoneNumber) {
        showToast('Please enter a phone number', 'error');
        return;
    }
    
    showLoading(true);
    showRadar(true);
    updateStatus('Tracking...');
    
    // Simulate tracking delay
    await delay(2000);
    
    // In a real application, you would call an API here
    // For demo purposes, we'll use IP-based geolocation
    try {
        const locationData = await fetchLocationData();
        displayLocationOnMap(locationData, contactName, phoneNumber);
        updateLocationInfo(locationData);
        addToHistory(contactName, phoneNumber, locationData);
        updateStats();
        
        showToast('Location tracked successfully!', 'success');
        updateStatus('Location Found');
    } catch (error) {
        showToast('Failed to track location. Please try again.', 'error');
        updateStatus('Error');
        console.error('Tracking error:', error);
    } finally {
        showLoading(false);
        showRadar(false);
    }
}

// Handle Demo Tracking
async function handleDemoTracking() {
    const demoLocations = [
        { name: 'New York Office', phone: '+1-555-0101', lat: 40.7128, lon: -74.0060, city: 'New York', country: 'USA', isp: 'Verizon', timezone: 'EST' },
        { name: 'London Branch', phone: '+44-20-7946-0958', lat: 51.5074, lon: -0.1278, city: 'London', country: 'UK', isp: 'BT Group', timezone: 'GMT' },
        { name: 'Tokyo HQ', phone: '+81-3-1234-5678', lat: 35.6762, lon: 139.6503, city: 'Tokyo', country: 'Japan', isp: 'NTT', timezone: 'JST' },
        { name: 'Mumbai Center', phone: '+91-22-1234-5678', lat: 19.0760, lon: 72.8777, city: 'Mumbai', country: 'India', isp: 'Reliance Jio', timezone: 'IST' },
        { name: 'Sydney Office', phone: '+61-2-1234-5678', lat: -33.8688, lon: 151.2093, city: 'Sydney', country: 'Australia', isp: 'Telstra', timezone: 'AEST' }
    ];
    
    showLoading(true);
    updateStatus('Running Demo...');
    
    for (let i = 0; i < demoLocations.length; i++) {
        showRadar(true);
        await delay(1500);
        
        const loc = demoLocations[i];
        const locationData = {
            lat: loc.lat,
            lon: loc.lon,
            city: loc.city,
            country: loc.country,
            isp: loc.isp,
            timezone: loc.timezone
        };
        
        displayLocationOnMap(locationData, loc.name, loc.phone);
        updateLocationInfo(locationData);
        addToHistory(loc.name, loc.phone, locationData);
        
        showRadar(false);
        await delay(500);
    }
    
    updateStats();
    showLoading(false);
    showToast('Demo completed! 5 locations tracked.', 'success');
    updateStatus('Demo Complete');
}

// Fetch Location Data (using IP geolocation API)
async function fetchLocationData() {
    try {
        const response = await fetch('https://ipapi.co/json/');
        const data = await response.json();
        
        return {
            lat: data.latitude || 28.6139,
            lon: data.longitude || 77.2090,
            city: data.city || 'Delhi',
            country: data.country_name || 'India',
            isp: data.org || 'Unknown ISP',
            timezone: data.timezone || 'UTC'
        };
    } catch (error) {
        // Fallback to default location
        return {
            lat: 28.6139,
            lon: 77.2090,
            city: 'Delhi',
            country: 'India',
            isp: 'Unknown ISP',
            timezone: 'IST'
        };
    }
}

// Display Location on Map
function displayLocationOnMap(locationData, name, phone) {
    const { lat, lon, city, country } = locationData;
    
    // Remove existing marker
    if (marker) {
        map.removeLayer(marker);
    }
    
    // Create custom icon
    const customIcon = L.divIcon({
        className: 'custom-marker',
        html: '<i class="fas fa-map-marker-alt"></i>',
        iconSize: [40, 40]
    });
    
    // Add new marker with animation
    marker = L.marker([lat, lon], { icon: customIcon })
        .addTo(map)
        .bindPopup(`
            <div style="text-align: center; padding: 10px;">
                <h3 style="margin: 0 0 8px 0; color: #6366f1;">${name}</h3>
                <p style="margin: 4px 0;"><strong>Phone:</strong> ${phone}</p>
                <p style="margin: 4px 0;"><strong>Location:</strong> ${city}, ${country}</p>
                <p style="margin: 4px 0;"><strong>Coordinates:</strong><br>${lat.toFixed(4)}, ${lon.toFixed(4)}</p>
            </div>
        `)
        .openPopup();
    
    // Animate map to location
    map.flyTo([lat, lon], 12, {
        duration: 2,
        easeLinearity: 0.5
    });
    
    // Update 3D globe if active
    if (scene3DActive && globeMesh) {
        updateGlobeMarker(lat, lon);
    }
}

// Update Location Info Panel
function updateLocationInfo(locationData) {
    document.getElementById('country').textContent = locationData.country;
    document.getElementById('city').textContent = locationData.city;
    document.getElementById('latitude').textContent = locationData.lat.toFixed(4);
    document.getElementById('longitude').textContent = locationData.lon.toFixed(4);
    document.getElementById('isp').textContent = locationData.isp;
    document.getElementById('timezone').textContent = locationData.timezone;
}

// Add to History
function addToHistory(name, phone, locationData) {
    const timestamp = new Date().toLocaleString();
    const historyItem = {
        name,
        phone,
        timestamp,
        lat: locationData.lat,
        lon: locationData.lon,
        city: locationData.city,
        country: locationData.country
    };
    
    trackingHistory.unshift(historyItem);
    
    // Keep only last 10 items
    if (trackingHistory.length > 10) {
        trackingHistory.pop();
    }
    
    saveHistoryToStorage();
    renderHistory();
}

// Render History List
function renderHistory() {
    const historyList = document.getElementById('historyList');
    
    if (trackingHistory.length === 0) {
        historyList.innerHTML = '<p class="empty-state">No tracking history yet</p>';
        return;
    }
    
    historyList.innerHTML = trackingHistory.map((item, index) => `
        <div class="history-item" onclick="focusOnLocation(${index})">
            <strong>${item.name}</strong>
            <small>${item.city}, ${item.country}</small>
            <small style="display: block; margin-top: 4px;">${item.timestamp}</small>
        </div>
    `).join('');
}

// Focus on Location from History
function focusOnLocation(index) {
    const item = trackingHistory[index];
    if (item) {
        displayLocationOnMap(
            { lat: item.lat, lon: item.lon, city: item.city, country: item.country, isp: 'N/A', timezone: 'N/A' },
            item.name,
            item.phone
        );
        updateLocationInfo({ 
            lat: item.lat, 
            lon: item.lon, 
            city: item.city, 
            country: item.country, 
            isp: 'N/A', 
            timezone: 'N/A' 
        });
    }
}

// Update Statistics
function updateStats() {
    totalTracksCount = trackingHistory.length;
    countriesSet = new Set(trackingHistory.map(item => item.country));
    
    document.getElementById('totalTracks').textContent = totalTracksCount;
    document.getElementById('countriesCount').textContent = countriesSet.size;
    document.getElementById('lastUpdate').textContent = trackingHistory.length > 0 
        ? new Date(trackingHistory[0].timestamp).toLocaleTimeString() 
        : '--';
}

// Switch Map View
function switchMapView(view) {
    // Remove existing layers
    map.eachLayer((layer) => {
        if (layer instanceof L.TileLayer) {
            map.removeLayer(layer);
        }
    });
    
    if (view === 'satellite') {
        L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
            attribution: 'Tiles &copy; Esri'
        }).addTo(map);
        
        document.getElementById('satelliteView').classList.add('active');
        document.getElementById('streetView').classList.remove('active');
    } else {
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '&copy; OpenStreetMap contributors'
        }).addTo(map);
        
        document.getElementById('streetView').classList.add('active');
        document.getElementById('satelliteView').classList.remove('active');
    }
    
    // Re-add marker if exists
    if (marker) {
        marker.addTo(map);
    }
}

// Toggle 3D View
function toggle3DView() {
    scene3DActive = !scene3DActive;
    const mapContainer = document.getElementById('map');
    const scene3D = document.getElementById('scene3D');
    const toggle3DBtn = document.getElementById('toggle3D');
    
    if (scene3DActive) {
        mapContainer.style.display = 'none';
        scene3D.classList.remove('hidden');
        toggle3DBtn.classList.add('active');
        initialize3DGlobe();
    } else {
        mapContainer.style.display = 'block';
        scene3D.classList.add('hidden');
        toggle3DBtn.classList.remove('active');
        cleanup3DGlobe();
    }
}

// Initialize 3D Globe with Three.js
function initialize3DGlobe() {
    const canvas = document.getElementById('canvas3D');
    const container = document.getElementById('scene3D');
    
    // Scene setup
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a0e1a);
    
    // Camera setup
    camera = new THREE.PerspectiveCamera(
        60,
        container.clientWidth / container.clientHeight,
        0.1,
        1000
    );
    camera.position.z = 3;
    
    // Renderer setup
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    
    // Create Earth globe
    const geometry = new THREE.SphereGeometry(1, 64, 64);
    const textureLoader = new THREE.TextureLoader();
    
    // Using a simple gradient material (in production, use Earth texture)
    const material = new THREE.MeshPhongMaterial({
        color: 0x2563eb,
        emissive: 0x112244,
        wireframe: false,
        shininess: 20
    });
    
    globeMesh = new THREE.Mesh(geometry, material);
    scene.add(globeMesh);
    
    // Add wireframe overlay
    const wireframeGeometry = new THREE.SphereGeometry(1.01, 32, 32);
    const wireframeMaterial = new THREE.MeshBasicMaterial({
        color: 0x6366f1,
        wireframe: true,
        transparent: true,
        opacity: 0.3
    });
    const wireframeMesh = new THREE.Mesh(wireframeGeometry, wireframeMaterial);
    scene.add(wireframeMesh);
    
    // Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
    scene.add(ambientLight);
    
    const pointLight = new THREE.PointLight(0xffffff, 1);
    pointLight.position.set(5, 3, 5);
    scene.add(pointLight);
    
    // Add stars background
    addStars();
    
    // Mouse controls
    let isDragging = false;
    let previousMousePosition = { x: 0, y: 0 };
    
    canvas.addEventListener('mousedown', () => isDragging = true);
    canvas.addEventListener('mouseup', () => isDragging = false);
    canvas.addEventListener('mousemove', (e) => {
        if (isDragging) {
            const deltaX = e.offsetX - previousMousePosition.x;
            const deltaY = e.offsetY - previousMousePosition.y;
            
            globeMesh.rotation.y += deltaX * 0.01;
            globeMesh.rotation.x += deltaY * 0.01;
        }
        previousMousePosition = { x: e.offsetX, y: e.offsetY };
    });
    
    // Zoom controls
    canvas.addEventListener('wheel', (e) => {
        e.preventDefault();
        camera.position.z += e.deltaY * 0.01;
        camera.position.z = Math.max(1.5, Math.min(5, camera.position.z));
    });
    
    // Animation loop
    animate3DGlobe();
    
    // Handle window resize
    window.addEventListener('resize', onWindowResize);
}

// Add stars to 3D scene
function addStars() {
    const starsGeometry = new THREE.BufferGeometry();
    const starsMaterial = new THREE.PointsMaterial({
        color: 0xffffff,
        size: 0.02
    });
    
    const starsVertices = [];
    for (let i = 0; i < 1000; i++) {
        const x = (Math.random() - 0.5) * 20;
        const y = (Math.random() - 0.5) * 20;
        const z = (Math.random() - 0.5) * 20;
        starsVertices.push(x, y, z);
    }
    
    starsGeometry.setAttribute('position', new THREE.Float32BufferAttribute(starsVertices, 3));
    const stars = new THREE.Points(starsGeometry, starsMaterial);
    scene.add(stars);
}

// Update globe marker
function updateGlobeMarker(lat, lon) {
    // Remove existing marker
    if (markerMesh) {
        scene.remove(markerMesh);
    }
    
    // Convert lat/lon to 3D coordinates
    const phi = (90 - lat) * (Math.PI / 180);
    const theta = (lon + 180) * (Math.PI / 180);
    
    const x = -(1.05 * Math.sin(phi) * Math.cos(theta));
    const y = 1.05 * Math.cos(phi);
    const z = 1.05 * Math.sin(phi) * Math.sin(theta);
    
    // Create marker
    const markerGeometry = new THREE.SphereGeometry(0.05, 16, 16);
    const markerMaterial = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    markerMesh = new THREE.Mesh(markerGeometry, markerMaterial);
    markerMesh.position.set(x, y, z);
    scene.add(markerMesh);
    
    // Animate globe to show marker
    animateGlobeToMarker(lat, lon);
}

// Animate globe to marker position
function animateGlobeToMarker(lat, lon) {
    const targetRotationY = -(lon * Math.PI / 180);
    const targetRotationX = (lat * Math.PI / 180);
    
    const animate = () => {
        globeMesh.rotation.y += (targetRotationY - globeMesh.rotation.y) * 0.05;
        globeMesh.rotation.x += (targetRotationX - globeMesh.rotation.x) * 0.05;
        
        if (Math.abs(targetRotationY - globeMesh.rotation.y) > 0.001) {
            requestAnimationFrame(animate);
        }
    };
    animate();
}

// Animate 3D Globe
function animate3DGlobe() {
    if (!scene3DActive) return;
    
    requestAnimationFrame(animate3DGlobe);
    
    // Auto-rotate slowly
    globeMesh.rotation.y += 0.001;
    
    renderer.render(scene, camera);
}

// Handle window resize
function onWindowResize() {
    if (!scene3DActive) return;
    
    const container = document.getElementById('scene3D');
    camera.aspect = container.clientWidth / container.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(container.clientWidth, container.clientHeight);
}

// Cleanup 3D Globe
function cleanup3DGlobe() {
    window.removeEventListener('resize', onWindowResize);
    if (renderer) {
        renderer.dispose();
    }
}

// Show/Hide Loading Overlay
function showLoading(show) {
    const overlay = document.getElementById('loadingOverlay');
    if (show) {
        overlay.classList.remove('hidden');
    } else {
        overlay.classList.add('hidden');
    }
}

// Show/Hide Radar
function showRadar(show) {
    const radar = document.getElementById('radarOverlay');
    if (show) {
        radar.classList.remove('hidden');
    } else {
        radar.classList.add('hidden');
    }
}

// Update Status
function updateStatus(text) {
    document.getElementById('statusText').textContent = text;
}

// Show Toast Notification
function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    const toastMessage = document.getElementById('toastMessage');
    const icon = toast.querySelector('i');
    
    toastMessage.textContent = message;
    
    if (type === 'error') {
        toast.style.borderColor = 'var(--danger-color)';
        icon.className = 'fas fa-exclamation-circle';
        icon.style.color = 'var(--danger-color)';
    } else {
        toast.style.borderColor = 'var(--success-color)';
        icon.className = 'fas fa-check-circle';
        icon.style.color = 'var(--success-color)';
    }
    
    toast.classList.remove('hidden');
    
    setTimeout(() => {
        toast.classList.add('hidden');
    }, 3000);
}

// Storage Functions
function saveHistoryToStorage() {
    localStorage.setItem('trackingHistory', JSON.stringify(trackingHistory));
}

function loadHistoryFromStorage() {
    const saved = localStorage.getItem('trackingHistory');
    if (saved) {
        trackingHistory = JSON.parse(saved);
        renderHistory();
        updateStats();
    }
}

// Utility delay function
function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}
