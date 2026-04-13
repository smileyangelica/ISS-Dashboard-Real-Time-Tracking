/**
 * ISS Mission Operations Dashboard
 * Data sources: WhereTheISS.at and corquaid.github.io
 */

// 1. Map Initialization
const map = L.map('iss-map', {
    // Starting slightly zoomed out, coordinates will be updated instantly
    center: [0, 0],
    zoom: 3,
    minZoom: 2,
    worldCopyJump: true // Seamless wrapping around map edges
});

// Use a sleek, darker tileset from CartoDB to match the theme
L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
    subdomains: 'abcd',
    maxZoom: 10
}).addTo(map);

// Create a custom icon for the ISS
const issDivIcon = L.divIcon({
    html: '<div style="font-size: 30px; line-height: 1; filter: drop-shadow(0 0 5px rgba(96, 165, 250, 0.8));">🛸</div>',
    className: '',
    iconSize: [30, 30],
    iconAnchor: [15, 15]
});

// Marker placeholder
let issMarker = null;
let firstLoad = true;

// 2. Fetch and Update ISS Telemetry Data
async function updateISSTelemetry() {
    try {
        const response = await fetch('https://api.wheretheiss.at/v1/satellites/25544');
        if (!response.ok) throw new Error("Networking response from WhereTheISS API was not OK");
        
        const data = await response.json();
        const { latitude, longitude, altitude, velocity } = data;
        
        // Update DOM elements
        document.getElementById('alt-val').textContent = `${altitude.toFixed(2)} km`;
        document.getElementById('vel-val').textContent = `${(velocity).toLocaleString(undefined, {maximumFractionDigits: 0})} km/h`;
        
        // Update Leaflet Map
        const latLng = [latitude, longitude];
        if (!issMarker) {
            issMarker = L.marker(latLng, {icon: issDivIcon}).addTo(map);
            issMarker.bindPopup("<b>ISS Real-Time Position</b><br>Latitude: " + latitude.toFixed(4) + "<br>Longitude: " + longitude.toFixed(4));
        } else {
            issMarker.setLatLng(latLng);
            const popup = issMarker.getPopup();
            popup.setContent("<b>ISS Real-Time Position</b><br>Latitude: " + latitude.toFixed(4) + "<br>Longitude: " + longitude.toFixed(4));
        }
        
        if (firstLoad) {
            // Keep zoom level but pan to ISS
            map.panTo(latLng);
            firstLoad = false;
        }

    } catch (error) {
        console.error("Failed to fetch ISS telemetry:", error);
    }
}

// 3. Helper Function: Get Emoji Flag from Country Code
// The API provides `flag_code` as 2 letter codes e.g., 'us', 'ru'
function getFlagEmoji(countryCode) {
    if (!countryCode) return '🏳️';
    const code = countryCode.toUpperCase();
    const codePoints = [...code].map(c => c.charCodeAt(0) + 127397);
    return String.fromCodePoint(...codePoints);
}

// 4. Data for Past Crew (Hall of Fame)
const HISTORICAL_CREW = [
    {
        name: "Peggy Whitson",
        country: "United States",
        flag_code: "us",
        agency: "NASA",
        position: "Commander",
        days_in_space: 675,
        image: "https://upload.wikimedia.org/wikipedia/commons/thumb/d/d3/Peggy_Whitson_official_NASA_portrait_in_blue_suit.jpg/500px-Peggy_Whitson_official_NASA_portrait_in_blue_suit.jpg",
        url: "https://en.wikipedia.org/wiki/Peggy_Whitson"
    },
    {
        name: "Scott Kelly",
        country: "United States",
        flag_code: "us",
        agency: "NASA",
        position: "Commander",
        days_in_space: 520,
        image: "https://upload.wikimedia.org/wikipedia/commons/thumb/0/03/Scott_Kelly%2C_NASA_Astronaut.jpg/500px-Scott_Kelly%2C_NASA_Astronaut.jpg",
        url: "https://en.wikipedia.org/wiki/Scott_Kelly_(astronaut)"
    },
    {
        name: "Christina Koch",
        country: "United States",
        flag_code: "us",
        agency: "NASA",
        position: "Flight Engineer",
        days_in_space: 328,
        image: "https://upload.wikimedia.org/wikipedia/commons/4/4c/Astronaut_Christina_Koch_official_portrait_in_blue_suit.jpg",
        url: "https://en.wikipedia.org/wiki/Christina_Koch"
    },
    {
        name: "Valery Polyakov",
        country: "Russia",
        flag_code: "ru",
        agency: "Roscosmos",
        position: "Flight Engineer",
        days_in_space: 437,
        image: "https://upload.wikimedia.org/wikipedia/commons/8/89/Portrait_Placeholder.png",
        url: "https://en.wikipedia.org/wiki/Valery_Polyakov"
    },
    {
        name: "Sunita Williams",
        country: "United States",
        flag_code: "us",
        agency: "NASA",
        position: "Commander",
        days_in_space: 322,
        image: "https://upload.wikimedia.org/wikipedia/commons/thumb/b/be/Sunita_Williams_Official_NASA_Portrait.jpg/500px-Sunita_Williams_Official_NASA_Portrait.jpg",
        url: "https://en.wikipedia.org/wiki/Sunita_Williams"
    }
];

let allCrewData = []; // Store it locally for filtering
let currentTab = 'active'; // 'active' or 'past'

async function fetchCrewListing() {
    const loader = document.getElementById('crew-loader');
    try {
        const response = await fetch('https://corquaid.github.io/international-space-station-APIs/JSON/people-in-space.json');
        if (!response.ok) throw new Error("Could not fetch crew API");
        
        const data = await response.json();
        
        // corquaid API marks them with 'iss': true
        allCrewData = data.people.filter(astronaut => astronaut.iss === true);
        
        loader.style.display = 'none';
        
        populateCountryFilter(allCrewData);
        updateUI(); // Initial render

    } catch (error) {
        console.error("Failed to populate crew:", error);
        loader.textContent = "Unable to load crew data. Check console for details.";
    }
}

// Populate the <select> element with unique countries currently active
function populateCountryFilter(crewArray) {
    const selectEl = document.getElementById('country-filter');
    const uniqueCountries = new Set();
    const countryMap = new Map(); // map country string to flag emoji
    
    crewArray.forEach(person => {
        uniqueCountries.add(person.country);
        countryMap.set(person.country, getFlagEmoji(person.flag_code));
    });

    uniqueCountries.forEach(countryName => {
        const option = document.createElement('option');
        option.value = countryName;
        // Include emoji flag inside option dropdown
        option.textContent = `${countryMap.get(countryName)} ${countryName}`;
        selectEl.appendChild(option);
    });

    // Add Event Listener for Dropdown
    selectEl.addEventListener('change', () => {
        updateUI();
    });
}

function updateUI() {
    const filterVal = document.getElementById('country-filter').value;
    let dataToRender = (currentTab === 'active') ? allCrewData : HISTORICAL_CREW;

    if (filterVal !== 'all' && currentTab === 'active') {
        dataToRender = dataToRender.filter(p => p.country === filterVal);
    }
    
    renderCrewList(dataToRender);
}

// Render the crew members into the DOM
function renderCrewList(crewArray) {
    const container = document.getElementById('crew-list');
    container.innerHTML = ''; // Clear existing
    
    if (crewArray.length === 0) {
        container.innerHTML = '<p style="text-align: center; color: var(--text-muted); padding: 1rem;">No crew found.</p>';
        return;
    }

    crewArray.forEach(person => {
        const card = document.createElement('div');
        card.className = 'crew-card';
        
        // Calculate dynamic days in space if currently launched
        let totalDays = person.days_in_space || 0;
        if (person.launched && currentTab === 'active') {
            const now = Date.now() / 1000;
            const elapsed = (now - person.launched) / 86400; // seconds to days
            totalDays += elapsed;
        }

        const imgUrl = person.image || 'https://upload.wikimedia.org/wikipedia/commons/8/89/Portrait_Placeholder.png';
        const flag = getFlagEmoji(person.flag_code);
        
        card.innerHTML = `
            <img src="${imgUrl}" alt="${person.name}" class="crew-avatar" onerror="this.src='https://upload.wikimedia.org/wikipedia/commons/8/89/Portrait_Placeholder.png'" />
            <div class="crew-info">
                <div class="crew-name">
                    ${person.name} 
                    <span title="${person.country}" style="font-size:1.1rem; margin-left: 0.25rem;">${flag}</span>
                </div>
                <span class="crew-role">${person.position || 'Astronaut'}</span>
                <span class="crew-agency">${person.agency || 'Various'} - ${totalDays.toFixed(1)} Days in Space</span>
            </div>
        `;
        
        if (person.url) {
            card.style.cursor = 'pointer';
            card.onclick = () => window.open(person.url, '_blank');
        }
        
        container.appendChild(card);
    });
}

// 6. Tab Logic
function setupTabs() {
    const btnActive = document.getElementById('tab-active');
    const btnPast = document.getElementById('tab-past');
    const filterBox = document.getElementById('filter-box');

    btnActive.onclick = () => {
        currentTab = 'active';
        btnActive.classList.add('active');
        btnPast.classList.remove('active');
        filterBox.style.opacity = '1';
        filterBox.style.pointerEvents = 'auto';
        updateUI();
    };

    btnPast.onclick = () => {
        currentTab = 'past';
        btnPast.classList.add('active');
        btnActive.classList.remove('active');
        // Disable country filter for Hall of Fame as it is a small curated list
        filterBox.style.opacity = '0.5';
        filterBox.style.pointerEvents = 'none';
        updateUI();
    };
}

// 7. App Initialization
function initApp() {
    updateISSTelemetry();
    setInterval(updateISSTelemetry, 3000);
    
    fetchCrewListing();
    setupTabs();
}

// Start
initApp();

