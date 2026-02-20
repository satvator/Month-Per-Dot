document.addEventListener('DOMContentLoaded', () => {
    // --- DOM Elements ---
    const grid = document.getElementById('life-grid');
    const settingsPanel = document.getElementById('settings-panel');
    const settingsBtn = document.getElementById('settings-btn');
    const closeSettingsBtn = document.getElementById('close-settings');
    const saveBtn = document.getElementById('save-btn');
    const validationMsg = document.getElementById('validation-msg');
    
    const dobInput = document.getElementById('dob-input');
    const lifespanInput = document.getElementById('lifespan-input');
    const activityListContainer = document.getElementById('activity-list');
    
    const newActName = document.getElementById('new-act-name');
    const newActHours = document.getElementById('new-act-hours');
    const addBtn = document.getElementById('add-btn');

    // --- Data Model ---
    // We now use an array for ordered rendering of blocks
    let config = {
        dob: "2000-01-01",
        lifespan: 90,
        // Initial set matching the reference image's vibe
        activities: [
            { id: 1, name: 'Sleep', hours: 8, color: 'var(--c-sleep)' },
            { id: 2, name: 'Work/School', hours: 8, color: 'var(--c-work)' },
            { id: 3, name: 'Eating', hours: 1.5, color: 'var(--c-eating)' },
            { id: 4, name: 'Hygiene', hours: 1, color: 'var(--c-hygiene)' },
            { id: 5, name: 'Commute/Chores', hours: 2, color: 'var(--c-commute)' }
        ]
    };

    const colorPalette = [
        'var(--c-sleep)', 'var(--c-work)', 'var(--c-eating)', 
        'var(--c-hygiene)', 'var(--c-commute)', 'var(--c-chores)', 'var(--c-misc)'
    ];

    // --- Initialization ---
    loadData();

    // --- Event Listeners ---
    settingsBtn.addEventListener('click', () => {
        renderSettingsUI(); // Refresh UI with current data
        settingsPanel.classList.remove('hidden');
    });
    closeSettingsBtn.addEventListener('click', () => settingsPanel.classList.add('hidden'));

    addBtn.addEventListener('click', addNewActivity);
    saveBtn.addEventListener('click', saveAndRender);


    // --- Core Functions ---

    function loadData() {
        chrome.storage.sync.get(['userConfigV2'], (result) => {
            if (result.userConfigV2) {
                config = result.userConfigV2;
            }
            // Set static inputs
            dobInput.value = config.dob;
            lifespanInput.value = config.lifespan;
            
            // Initial Render
            renderGrid();
        });
    }

    // Renders the dynamic list in the settings panel
    function renderSettingsUI() {
        activityListContainer.innerHTML = ''; // Clear list
        
        config.activities.forEach((act, index) => {
            const row = document.createElement('div');
            row.className = 'activity-row';
            row.innerHTML = `
                <div class="color-preview" style="background: ${act.color}"></div>
                <input type="text" value="${act.name}" data-idx="${index}" class="act-name-input">
                <input type="number" value="${act.hours}" step="0.5" min="0" max="24" data-idx="${index}" class="act-hours-input">
                <button class="icon-btn delete" data-idx="${index}">-</button>
            `;
            activityListContainer.appendChild(row);
        });

        // Add listeners to new delete buttons
        document.querySelectorAll('.icon-btn.delete').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const idx = e.target.dataset.idx;
                config.activities.splice(idx, 1);
                renderSettingsUI(); // Re-render list
            });
        });
    }

    function addNewActivity() {
        const name = newActName.value.trim();
        const hours = parseFloat(newActHours.value);

        if (name && hours > 0) {
            // Pick a color based on index
            const color = colorPalette[config.activities.length % colorPalette.length];
            config.activities.push({
                id: Date.now(), // unique ID
                name: name,
                hours: hours,
                color: color
            });
            // Reset inputs
            newActName.value = '';
            newActHours.value = '';
            renderSettingsUI();
        }
    }

    function saveAndRender() {
        // 1. Update config object from inputs
        config.dob = dobInput.value;
        config.lifespan = parseInt(lifespanInput.value) || 90;
        
        // Update activity data from the rendered list inputs
        const nameInputs = document.querySelectorAll('.act-name-input');
        const hoursInputs = document.querySelectorAll('.act-hours-input');
        
        let totalDailyHours = 0;
        config.activities.forEach((act, idx) => {
            act.name = nameInputs[idx].value;
            act.hours = parseFloat(hoursInputs[idx].value) || 0;
            totalDailyHours += act.hours;
        });

        // 2. Validation
        if (totalDailyHours > 24) {
            validationMsg.textContent = `Total hours (${totalDailyHours}) exceeds 24!`;
            return;
        }
        validationMsg.textContent = '';

        // 3. Save to storage
        chrome.storage.sync.set({ userConfigV2: config }, () => {
            settingsPanel.classList.add('hidden');
            renderGrid();
        });
    }


    // --- The Main Rendering Logic ---
    function renderGrid() {
        grid.innerHTML = '';
        if (!config.dob) return;

        const dob = new Date(config.dob);
        const today = new Date();
        const totalMonths = config.lifespan * 12;
        
        // Calculate Age in Months (Dots spent)
        let ageInMonths = (today.getFullYear() - dob.getFullYear()) * 12 + (today.getMonth() - dob.getMonth());
        ageInMonths = Math.max(0, ageInMonths); // Safety

        const futureMonthsTotal = totalMonths - ageInMonths;

        // --- Calculate Allocation Blocks ---
        // We allocate the FUTURE dots based on the daily ratios.
        let cumulativeDots = ageInMonths; // Start allocating after past dots
        const allocationCheckpoints = [];

        config.activities.forEach(act => {
            const ratio = act.hours / 24;
            // How many total future dots belong to this category?
            const dotsForCategory = Math.round(futureMonthsTotal * ratio);
            cumulativeDots += dotsForCategory;
            
            allocationCheckpoints.push({
                endIndex: cumulativeDots,
                color: act.color,
                name: act.name
            });
        });

        // --- Draw the Dots ---
        for (let i = 0; i < totalMonths; i++) {
            const dot = document.createElement('div');
            dot.classList.add('dot');

            // 1. Calculate Exact Age (Time Lapsed)
            const yearsOld = Math.floor(i / 12);
            const monthsOld = i % 12;
            
            // 2. Calculate Calendar Date
            const dotDate = new Date(dob.getFullYear(), dob.getMonth() + i);
            const monthName = dotDate.toLocaleString('default', { month: 'short' });
            const yearNum = dotDate.getFullYear();

            // 3. Build the Tooltip Header
            // Format: "Age: 38 yrs 4 mos" (Cleaner than "Time Lapsed" for small UI)
            let tooltipText = `⏳ Age: ${yearsOld}y ${monthsOld}m\n📅 Date: ${monthName} ${yearNum}`;

            if (i < ageInMonths) {
                // --- PAST ---
                dot.classList.add('past');
                tooltipText += "\n⚫ Status: Spent";
            } else {
                // --- FUTURE (Determine Block) ---
                let allocated = false;
                
                // Check which activity block owns this dot
                for (const checkpoint of allocationCheckpoints) {
                    if (i < checkpoint.endIndex) {
                        dot.style.backgroundColor = checkpoint.color;
                        dot.classList.add('category-block');
                        
                        // Add Activity Name to Tooltip
                        tooltipText += `\n🎨 Activity: ${checkpoint.name}`;
                        allocated = true;
                        break; 
                    }
                }
                
                // If not allocated, it's Free Will
                if (!allocated) {
                    tooltipText += "\n✨ Activity: Free Will";
                }
            }

            dot.dataset.tooltip = tooltipText;
            grid.appendChild(dot);
        }
    }
});