document.addEventListener('DOMContentLoaded', () => {
    // Elements
    const grid = document.getElementById('life-grid');
    const settingsPanel = document.getElementById('settings-panel');
    const settingsBtn = document.getElementById('settings-btn');
    const saveBtn = document.getElementById('save-btn');
    const dobInput = document.getElementById('dob-input');
    const lifespanInput = document.getElementById('lifespan-input');
    const sleepInput = document.getElementById('sleep-input');
    const statPercent = document.getElementById('progress-percent');
    const statAwake = document.getElementById('awake-left');

    // Defaults
    const DEFAULT_LIFESPAN = 90;
    const DEFAULT_SLEEP = 8;
    
    // Toggle Settings
    settingsBtn.addEventListener('click', () => {
        settingsPanel.classList.remove('hidden');
    });

    saveBtn.addEventListener('click', () => {
        const config = {
            dob: dobInput.value,
            lifespan: parseInt(lifespanInput.value),
            sleep: parseFloat(sleepInput.value)
        };
        localStorage.setItem('userConfig', JSON.stringify(config));
        settingsPanel.classList.add('hidden');
        renderGrid(config);
    });

    // Initialize
    loadAndRender();

    function loadAndRender() {
        const stored = localStorage.getItem('userConfig');
        if (stored) {
            const config = JSON.parse(stored);
            // Populate inputs
            dobInput.value = config.dob;
            lifespanInput.value = config.lifespan;
            sleepInput.value = config.sleep;
            renderGrid(config);
        } else {
            // First time user: show settings
            settingsPanel.classList.remove('hidden');
        }
    }

    function renderGrid(config) {
        grid.innerHTML = ''; // Clear existing
        if (!config.dob) return;

        const dob = new Date(config.dob);
        const today = new Date();
        const totalYears = config.lifespan;
        const totalMonths = totalYears * 12;

        // Calculate Age Components
        let ageInMonths = (today.getFullYear() - dob.getFullYear()) * 12 + (today.getMonth() - dob.getMonth());
        
        // Exact stats calculation
        const hoursInDay = 24;
        const awakeRatio = (hoursInDay - config.sleep) / hoursInDay;
        
        // Stats: Awake Hours Remaining
        // Total life hours - Hours lived so far
        // Simplified estimate for the stats counter
        const totalLifeHours = totalYears * 365.25 * 24;
        const livedHours = (today - dob) / (1000 * 60 * 60);
        const remainingHours = totalLifeHours - livedHours;
        const remainingAwakeHours = Math.floor(remainingHours * awakeRatio);
        
        // Stats: % Elapsed
        const percentLived = ((livedHours / totalLifeHours) * 100).toFixed(2);
        
        // Update Stats UI
        statPercent.textContent = `${percentLived}%`;
        statAwake.textContent = remainingAwakeHours.toLocaleString();

        // Render Dots
        for (let i = 0; i < totalMonths; i++) {
            const dot = document.createElement('div');
            dot.classList.add('dot');

            // Calculate Dot's exact date (approximate to 1st of that month)
            const dotYear = dob.getFullYear() + Math.floor(i / 12);
            const dotMonth = (dob.getMonth() + i) % 12;
            const dotAge = Math.floor(i / 12);
            
            // Tooltip Text
            const monthName = new Date(0, dotMonth).toLocaleString('default', { month: 'short' });
            dot.dataset.tooltip = `Age ${dotAge}, ${monthName} ${dotYear}`;

            if (i < ageInMonths) {
                // Past
                dot.classList.add('past');
            } else if (i === ageInMonths) {
                // Current Month
                dot.classList.add('current');
                
                // Calculate precise fill for current month
                // We need days passed in CURRENT month vs Total days in CURRENT month
                const currentMonthDate = new Date(today.getFullYear(), today.getMonth(), 1);
                const nextMonthDate = new Date(today.getFullYear(), today.getMonth() + 1, 1);
                const daysInMonth = (nextMonthDate - currentMonthDate) / (1000 * 60 * 60 * 24);
                const daysPassed = today.getDate();
                
                // The prompt asks to factor in awake time. 
                // As discussed, the ratio is the same, but we conceptually respect the logic.
                const pct = daysPassed / daysInMonth;
                
                // Create SVG Pie Chart for partial fill
                const svg = createPieIcon(pct);
                dot.appendChild(svg);
                
            } else {
                // Future
                dot.classList.add('future');
            }

            grid.appendChild(dot);
        }
    }

    // Helper: Create an SVG pie chart for the dot
    function createPieIcon(percentage) {
        const svgNS = "http://www.w3.org/2000/svg";
        const svg = document.createElementNS(svgNS, "svg");
        svg.setAttribute("width", "100%");
        svg.setAttribute("height", "100%");
        svg.setAttribute("viewBox", "0 0 32 32");
        svg.style.transform = "rotate(-90deg)"; // Start from top

        // If percentage is 0 or close to 0
        if (percentage <= 0.01) return svg;

        // If percentage is 100%
        if (percentage >= 0.99) {
            const circle = document.createElementNS(svgNS, "circle");
            circle.setAttribute("cx", "16");
            circle.setAttribute("cy", "16");
            circle.setAttribute("r", "16");
            circle.setAttribute("fill", "#e0e0e0"); // Past color
            svg.appendChild(circle);
            return svg;
        }

        // Calculate slice
        // x = r + r * cos(theta)
        // y = r + r * sin(theta)
        // theta = 2 * PI * percentage
        const r = 16;
        const x = r + r * Math.cos(2 * Math.PI * percentage);
        const y = r + r * Math.sin(2 * Math.PI * percentage);
        
        // SVG Path command for a sector
        // M 16 16 (Move to center)
        // L 32 16 (Line to right edge - start point because of rotation)
        // A 16 16 0 (large-arc-flag) 1 (sweep-flag) x y
        // Z (Close path)
        
        const largeArc = percentage > 0.5 ? 1 : 0;
        
        const path = document.createElementNS(svgNS, "path");
        const d = `M 16 16 L 32 16 A 16 16 0 ${largeArc} 1 ${x} ${y} Z`;
        
        path.setAttribute("d", d);
        path.setAttribute("fill", "#e0e0e0"); // Fill color
        
        svg.appendChild(path);
        return svg;
    }
});