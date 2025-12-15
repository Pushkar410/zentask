/**
 * ZenTask Solo - Main Script
 * Handles Tasks, Notes, File Uploads, and Mindspace AI.
 * Data is persisted in localStorage.
 */

// --- State & Constants ---
const STORAGE_KEYS = {
    TASKS: 'zentask_tasks',
    NOTES: 'zentask_notes'
};

let tasks = [];
let notes = [];
let aiConfig = {
    provider: 'gemini', // 'gemini' | 'openai'
    apiKey: 'AIzaSyAawupiyqX9ffvE422_vYzK-1DMEUY6pg0',
    endpoint: ''
};

// --- Initialization ---
document.addEventListener('DOMContentLoaded', () => {
    loadData();
    renderTasks();
    renderNotes();
    setupEventListeners();
    setupMindspace();
});

// --- Data Management ---

function loadData() {
    const storedTasks = localStorage.getItem(STORAGE_KEYS.TASKS);
    const storedNotes = localStorage.getItem(STORAGE_KEYS.NOTES);

    if (storedTasks) {
        try {
            tasks = JSON.parse(storedTasks);
        } catch (e) {
            console.error('Failed to parse tasks', e);
            tasks = [];
        }
    }

    if (storedNotes) {
        try {
            notes = JSON.parse(storedNotes);
        } catch (e) {
            console.error('Failed to parse notes', e);
            notes = [];
        }
    }
}

function saveTasks() {
    localStorage.setItem(STORAGE_KEYS.TASKS, JSON.stringify(tasks));
    renderTasks();
}

function saveNotes() {
    localStorage.setItem(STORAGE_KEYS.NOTES, JSON.stringify(notes));
    renderNotes();
}

// --- Task Logic ---

function addTask(title, notesText, dueDate, priority) {
    const newTask = {
        id: Date.now().toString(),
        title,
        notes: notesText,
        dueDate,
        priority, // 'low', 'med', 'high'
        completed: false,
        createdAt: new Date().toISOString()
    };
    tasks.unshift(newTask); // Add to top
    saveTasks();
}

function toggleTaskCompletion(id) {
    const task = tasks.find(t => t.id === id);
    if (task) {
        task.completed = !task.completed;
        saveTasks();
    }
}

function deleteTask(id) {
    tasks = tasks.filter(t => t.id !== id);
    saveTasks();
}

// --- Note Logic ---

function addNote(content, fileMeta = null) {
    const newNote = {
        id: Date.now().toString(),
        content,
        file: fileMeta, // { name, type, snippet }
        createdAt: new Date().toISOString()
    };
    notes.unshift(newNote);
    saveNotes();
}

function deleteNote(id) {
    notes = notes.filter(n => n.id !== id);
    saveNotes();
}

// --- File Handling ---

async function handleFileUpload(file) {
    return new Promise((resolve, reject) => {
        if (!file) {
            resolve(null);
            return;
        }

        const reader = new FileReader();
        const fileType = file.type;
        const fileName = file.name;

        // Images: Convert to Base64 for Gemini Multimodal
        if (fileType.startsWith('image/')) {
            reader.onload = (e) => {
                // Remove "data:image/png;base64," prefix for API
                const base64Data = e.target.result.split(',')[1];
                resolve({
                    name: fileName,
                    type: fileType,
                    isImage: true,
                    data: base64Data, // Store base64 for AI
                    snippet: '(Image attached)'
                });
            };
            reader.readAsDataURL(file);
        }
        // Text: Extract content
        else if (fileType === 'text/plain') {
            reader.onload = (e) => {
                resolve({
                    name: fileName,
                    type: 'text',
                    isImage: false,
                    snippet: e.target.result.substring(0, 2000)
                });
            };
            reader.readAsText(file);
        }
        // Fallback
        else {
            resolve({
                name: fileName,
                type: fileType,
                isImage: false,
                snippet: '(Binary file attached - content not extracted)'
            });
        }
    });
}

// --- UI Rendering ---

function renderTasks() {
    const listEl = document.getElementById('task-list');
    listEl.innerHTML = '';

    if (tasks.length === 0) {
        listEl.innerHTML = '<li class="empty-state">No tasks yet. Enjoy the void.</li>';
        return;
    }

    tasks.forEach(task => {
        const li = document.createElement('li');
        li.className = 'task-item';

        const priorityClass = `p-${task.priority}`;
        const isDone = task.completed ? 'checked' : '';
        const textStyle = task.completed ? 'text-decoration: line-through; opacity: 0.6;' : '';

        li.innerHTML = `
            <input type="checkbox" ${isDone} onchange="toggleTaskCompletion('${task.id}')">
            
            <div class="task-content">
                <div class="task-header">
                    <span class="task-title" style="${textStyle}">${escapeHtml(task.title)}</span>
                    <span class="priority-dot ${priorityClass}" title="Priority: ${task.priority}"></span>
                </div>
                
                ${(task.dueDate || task.notes) ? `
                    <div class="task-meta">
                         ${task.dueDate ? `<span>📅 ${task.dueDate}</span>` : ''}
                         ${(task.dueDate && task.notes) ? '•' : ''}
                         ${task.notes ? `<span>${escapeHtml(task.notes).substring(0, 30)}${task.notes.length > 30 ? '...' : ''}</span>` : ''}
                    </div>
                ` : ''}
            </div>

            <div class="task-actions">
                <button class="btn btn-icon" onclick="deleteTask('${task.id}')" title="Delete">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                </button>
            </div>
        `;
        listEl.appendChild(li);
    });
}

function renderNotes() {
    const listEl = document.getElementById('note-list');
    listEl.innerHTML = '';

    if (notes.length === 0) {
        listEl.innerHTML = '<li class="empty-state">A blank canvas for your thoughts.</li>';
        return;
    }

    notes.forEach(note => {
        const li = document.createElement('li');
        li.className = 'note-item';

        let fileHtml = '';
        if (note.file) {
            fileHtml = `
                <div class="file-badge">
                    <span>📎</span> ${escapeHtml(note.file.name)}
                </div>
            `;
        }

        li.innerHTML = `
            <div class="note-snippet">${escapeHtml(note.content)}</div>
            ${fileHtml}
            <div class="actions" style="margin-top:0.5rem; display:flex; justify-content:flex-end;">
                 <button class="btn btn-icon" onclick="deleteNote('${note.id}')" title="Delete">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                </button>
            </div>
        `;
        listEl.appendChild(li);
    });
}


// --- Event Listeners ---

function setupEventListeners() {
    // Task Form Toggling
    const btnAddTaskToggle = document.getElementById('btn-add-task-toggle');
    const addTaskForm = document.getElementById('add-task-form');
    const btnCancelTask = document.getElementById('btn-cancel-task');
    const btnSaveTask = document.getElementById('btn-save-task');

    btnAddTaskToggle.addEventListener('click', () => {
        addTaskForm.classList.remove('hidden');
        document.getElementById('task-title').focus();
    });

    btnCancelTask.addEventListener('click', () => {
        addTaskForm.classList.add('hidden');
        clearTaskForm();
    });

    btnSaveTask.addEventListener('click', () => {
        const title = document.getElementById('task-title').value.trim();
        const notesText = document.getElementById('task-notes').value.trim();
        const dueDate = document.getElementById('task-due').value;
        const priority = document.getElementById('task-priority').value;

        if (!title) {
            alert('Task title is required.');
            return;
        }

        addTask(title, notesText, dueDate, priority);
        addTaskForm.classList.add('hidden');
        clearTaskForm();
    });

    // Note Form Toggling
    const btnAddNoteToggle = document.getElementById('btn-add-note-toggle');
    const addNoteForm = document.getElementById('add-note-form');
    const btnCancelNote = document.getElementById('btn-cancel-note');
    const btnSaveNote = document.getElementById('btn-save-note');
    const fileInput = document.getElementById('file-upload');
    const fileNameDisplay = document.getElementById('file-name-display');

    btnAddNoteToggle.addEventListener('click', () => {
        addNoteForm.classList.remove('hidden');
        document.getElementById('note-content').focus();
    });

    btnCancelNote.addEventListener('click', () => {
        addNoteForm.classList.add('hidden');
        clearNoteForm();
    });

    fileInput.addEventListener('change', () => {
        if (fileInput.files.length > 0) {
            fileNameDisplay.textContent = fileInput.files[0].name;
        } else {
            fileNameDisplay.textContent = '';
        }
    });

    btnSaveNote.addEventListener('click', async () => {
        const content = document.getElementById('note-content').value.trim();
        const file = fileInput.files[0];

        if (!content && !file) {
            alert('Please add some text or a file.');
            return;
        }

        const btnOriginalText = btnSaveNote.textContent;
        btnSaveNote.textContent = 'Saving...';
        btnSaveNote.disabled = true;

        try {
            const fileMeta = await handleFileUpload(file);
            addNote(content, fileMeta);
            addNoteForm.classList.add('hidden');
            clearNoteForm();
        } catch (err) {
            console.error(err);
            alert('Error saving note.');
        } finally {
            btnSaveNote.textContent = btnOriginalText;
            btnSaveNote.disabled = false;
        }
    });
}

// --- Mindspace AI Logic ---

function setupMindspace() {
    const btnMindspace = document.getElementById('btn-mindspace');
    const modalMindspace = document.getElementById('mindspace-modal');
    const btnCloseMindspace = document.getElementById('btn-close-mindspace');
    const btnSettings = document.getElementById('btn-settings');
    const modalSettings = document.getElementById('settings-modal');
    const btnCloseSettings = document.getElementById('btn-close-settings');
    const btnSaveSettings = document.getElementById('btn-save-settings');
    const btnAskAi = document.getElementById('btn-ask-ai');
    const inputMindspace = document.getElementById('mindspace-input');

    // Debug: Check if elements exist
    if (!btnMindspace) console.error('Mindspace button not found!');
    if (!modalMindspace) console.error('Mindspace modal not found!');

    // Pre-fill API Key in Settings UI
    const apiKeyInput = document.getElementById('api-key');
    if (apiKeyInput) apiKeyInput.value = aiConfig.apiKey;

    // Modal Toggles
    if (btnMindspace && modalMindspace) {
        btnMindspace.addEventListener('click', () => {
            console.log('Opening Mindspace modal...');
            modalMindspace.showModal();
        });
    }

    if (btnCloseMindspace && modalMindspace) {
        btnCloseMindspace.addEventListener('click', () => modalMindspace.close());
    }

    if (btnSettings && modalSettings) {
        btnSettings.addEventListener('click', () => modalSettings.showModal());
    }

    if (btnCloseSettings && modalSettings) {
        btnCloseSettings.addEventListener('click', () => modalSettings.close());
    }

    // Settings Save
    if (btnSaveSettings) {
        btnSaveSettings.addEventListener('click', () => {
            aiConfig.provider = document.getElementById('api-provider').value;
            aiConfig.apiKey = document.getElementById('api-key').value.trim();
            if (modalSettings) modalSettings.close();
            addChatMessage('system', `✅ API Key saved for this session (${aiConfig.provider}).`);
        });
    }

    // Chat Interaction
    if (btnAskAi) {
        btnAskAi.addEventListener('click', handleAiQuery);
    }

    if (inputMindspace) {
        inputMindspace.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') handleAiQuery();
        });
    }

    async function handleAiQuery() {
        const query = inputMindspace.value.trim();
        if (!query) return;

        addChatMessage('user', query);
        inputMindspace.value = '';

        if (!aiConfig.apiKey) {
            addChatMessage('system', '⚠️ **API Key Missing**: Please configure your Gemini API Key in Settings (⚙️) to use AI features.');
            return;
        }

        // Show thinking indicator
        const thinkingId = 'thinking-' + Date.now();
        const history = document.getElementById('chat-history');
        const thinkingDiv = document.createElement('div');
        thinkingDiv.className = 'chat-message system';
        thinkingDiv.id = thinkingId;
        thinkingDiv.innerHTML = '🤔 **Thinking...**';
        history.appendChild(thinkingDiv);
        history.scrollTop = history.scrollHeight;

        try {
            const context = gatherContext();
            const answer = await callCloudAI(query, context);

            // Remove thinking indicator
            const thinking = document.getElementById(thinkingId);
            if (thinking) thinking.remove();

            addChatMessage('system', answer);
        } catch (error) {
            // Remove thinking indicator
            const thinking = document.getElementById(thinkingId);
            if (thinking) thinking.remove();

            console.error('Chatbot error:', error);
            addChatMessage('system', `❌ **Error**: ${error.message}\n\nPlease check your API key in Settings or try again.`);
        }
    }
}

function addChatMessage(role, text) {
    const history = document.getElementById('chat-history');
    const div = document.createElement('div');
    div.className = `chat-message ${role}`;
    // Simple markdown-like parsing for bold
    div.innerHTML = text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br>');
    history.appendChild(div);
    history.scrollTop = history.scrollHeight;
}

function gatherContext() {
    let context = "CURRENT DATE: " + new Date().toISOString().split('T')[0] + "\n\n";

    context += "TASKS:\n";
    tasks.forEach((t, i) => {
        const id = `Task-${i + 1}`;
        context += `[${id}] [${t.completed ? 'DONE' : 'TODO'}] ${t.title} (Priority: ${t.priority}, Due: ${t.dueDate || 'None'})\n`;
        if (t.notes) context += `       Notes: ${t.notes}\n`;
    });

    context += "\nNOTES & FILES:\n";
    notes.forEach((n, i) => {
        const id = `Note-${i + 1}`;
        context += `[${id}] ${n.content}\n`;
        if (n.file) {
            context += `       Attachment: ${n.file.name} (${n.file.type})\n`;
            if (n.file.snippet) context += `       Content Snippet: ${n.file.snippet}\n`;
        }
    });

    return context;
}

async function callCloudAI(query, context) {
    const prompt = `
You are Mindspace, a helpful AI assistant powered by Google Gemini.
Your primary role is to help the user manage their life by acting as a second brain.

MEMORY (User's Tasks and Notes):
${context}

USER QUERY:
${query}

INSTRUCTIONS:
1. **Analyze the Memory**: First, check the provided Tasks and Notes. If the answer is there, use it!
2. **Cite Sources**: When you use information from the memory, briefly mention it (e.g., "(from your note on groceries)").
3. **Be Gemini**: If the answer isn't in the memory, use your general knowledge to help. You are capable, friendly, and smart.
4. **Style**: concise, natural, and helpful. Use Markdown for clarity (bold lists, etc).
`;

    if (aiConfig.provider === 'gemini') {
        const apiConfigs = [
            { version: 'v1', model: 'gemini-2.5-flash' },
            { version: 'v1', model: 'gemini-2.0-flash' },
            { version: 'v1', model: 'gemini-2.5-pro' },
            { version: 'v1', model: 'gemini-2.0-flash-lite' }
        ];

        let primaryError = null;

        for (const config of apiConfigs) {
            try {
                const url = `https://generativelanguage.googleapis.com/${config.version}/models/${config.model}:generateContent?key=${aiConfig.apiKey}`;

                const response = await fetch(url, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        contents: [{ parts: [{ text: prompt }] }]
                    })
                });

                if (!response.ok) {
                    const status = response.status;
                    const errorText = await response.text();
                    console.warn(`${config.version}/${config.model} failed: ${status}`);

                    if (!primaryError) {
                        primaryError = { message: `API Error ${status}`, status };
                    }
                    continue; // Try next config
                }

                const data = await response.json();
                if (data.candidates && data.candidates[0] && data.candidates[0].content) {
                    console.log(`✅ Success with ${config.version}/${config.model}`);
                    return data.candidates[0].content.parts[0].text;
                } else {
                    throw new Error("Invalid API response format");
                }

            } catch (err) {
                console.warn(`${config.version}/${config.model} execution error:`, err);
                if (!primaryError) primaryError = err;
            }
        }

        console.error('All Gemini API attempts failed. Switching to local agent.');
        return runLocalAgent(query, primaryError);
    }
    else if (aiConfig.provider === 'openai') {
        return "OpenAI support is currently minimal. Please switch to Gemini.";
    }

    return runLocalAgent(query, { message: 'No API Provider Configured' });
}

function runLocalAgent(query, error = null) {
    const stopWords = new Set(['what', 'when', 'where', 'who', 'how', 'is', 'are', 'the', 'a', 'an', 'in', 'on', 'at', 'to', 'for', 'of', 'my', 'do', 'does', 'did', 'i', 'me', 'give', 'show', 'tell', 'about']);

    // Tokenize query
    const terms = query.toLowerCase()
        .replace(/[?.!,]/g, '')
        .split(/\s+/)
        .filter(t => t.length > 2 && !stopWords.has(t));

    if (terms.length === 0) {
        return "I'm in **Offline Mode** (Cloud AI unavailable). I couldn't find specific keywords in your question to search your notes. Try asking about a specific task or topic.";
    }

    let hits = [];

    // Helper to score a string against terms
    const getScore = (text) => {
        if (!text) return 0;
        const lower = text.toLowerCase();
        let score = 0;
        let matches = 0;
        terms.forEach(term => {
            if (lower.includes(term)) {
                score += 10; // Base score for match
                matches++;
            }
        });
        return matches > 0 ? score + matches : 0;
    };

    // Search Tasks
    tasks.forEach(t => {
        const score = getScore(t.title) + getScore(t.notes);
        if (score > 0) {
            hits.push({
                score,
                type: 'TASK',
                title: t.title,
                text: `[TASK] **${t.title}** (Priority: ${t.priority}, Due: ${t.dueDate || 'None'})\n   ${t.notes || ''}`
            });
        }
    });

    // Search Notes
    notes.forEach(n => {
        let score = getScore(n.content);
        let snippet = n.content.substring(0, 300).replace(/\n/g, ' ');

        if (n.file && n.file.name) {
            score += getScore(n.file.name);
            if (n.file.snippet) score += getScore(n.file.snippet);
        }

        if (score > 0) {
            hits.push({
                score,
                type: 'NOTE',
                title: 'Note',
                text: `[NOTE] ${snippet}... ${n.file ? `(File: ${n.file.name})` : ''}`
            });
        }
    });

    // Sort by relevance
    hits.sort((a, b) => b.score - a.score);

    const googleUrl = `https://www.google.com/search?q=${encodeURIComponent(query)}`;

    if (hits.length === 0) {
        const errorMsg = error ? `(Reason: ${error.message || 'Connection Failed'})` : '(Check Settings)';
        return `
**Mindspace (Offline Mode)**: ${errorMsg}

I couldn't reach the Cloud AI, and I found no matching keywords in your local notes for: _"${terms.join(', ')}"_.

<a href="${googleUrl}" target="_blank" style="color: #818cf8; text-decoration: underline; font-weight:bold;">🔎 Search Google for "${query}"</a>
`;
    }

    // Return top results
    const topHits = hits.slice(0, 3).map(h => h.text).join("\n\n");
    return `
**Mindspace (Offline Mode)**: Cloud AI is unreachable, but I found these matches in your memory:

${topHits}

---
<a href="${googleUrl}" target="_blank" style="color: #aaa; font-size: 0.9em;">Search Google instead</a>
`;
}

// --- Helpers ---

function clearTaskForm() {
    document.getElementById('task-title').value = '';
    document.getElementById('task-notes').value = '';
    document.getElementById('task-due').value = '';
    document.getElementById('task-priority').value = 'med';
}

function clearNoteForm() {
    document.getElementById('note-content').value = '';
    document.getElementById('file-upload').value = '';
    document.getElementById('file-name-display').textContent = '';
}

function escapeHtml(text) {
    if (!text) return '';
    return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

// Expose functions globally for inline HTML event handlers
// Expose functions globally for inline HTML event handlers
window.toggleTaskCompletion = toggleTaskCompletion;
window.deleteTask = deleteTask;
window.deleteNote = deleteNote;

// --- Visual Effects & Polish ---

document.addEventListener('DOMContentLoaded', () => {
    // 1. Remove Loader
    const loader = document.getElementById('loader');
    if (loader) {
        setTimeout(() => {
            loader.style.opacity = '0';
            setTimeout(() => loader.remove(), 500);
        }, 800);
    }

    // 2. Initialize Particle Background
    initParticles();

    // 3. Add Tilt Effect to Cards (Simple Vanilla Version)
    document.querySelectorAll('.pane').forEach(el => {
        el.addEventListener('mousemove', handleTilt);
        el.addEventListener('mouseleave', resetTilt);
    });
});

function handleTilt(e) {
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const centerX = rect.width / 2;
    const centerY = rect.height / 2;

    const rotateX = ((y - centerY) / centerY) * -2; // Max rotation deg
    const rotateY = ((x - centerX) / centerX) * 2;

    el.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg)`;
    el.style.transition = 'transform 0.1s ease';
}

function resetTilt(e) {
    e.currentTarget.style.transform = 'perspective(1000px) rotateX(0) rotateY(0)';
    e.currentTarget.style.transition = 'transform 0.5s ease';
}

// --- Particle System ---
function initParticles() {
    const canvas = document.getElementById('bg-canvas');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    let width, height;
    let particles = [];

    function resize() {
        width = canvas.width = window.innerWidth;
        height = canvas.height = window.innerHeight;
    }

    window.addEventListener('resize', resize);
    resize();

    class Particle {
        constructor() {
            this.x = Math.random() * width;
            this.y = Math.random() * height;
            this.vx = (Math.random() - 0.5) * 0.5;
            this.vy = (Math.random() - 0.5) * 0.5;
            this.size = Math.random() * 2;
            this.color = `rgba(139, 92, 246, ${Math.random() * 0.5})`; // Violet
        }

        update() {
            this.x += this.vx;
            this.y += this.vy;

            if (this.x < 0) this.x = width; // Wrap around
            if (this.x > width) this.x = 0;
            if (this.y < 0) this.y = height;
            if (this.y > height) this.y = 0;
        }

        draw() {
            ctx.fillStyle = this.color;
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    // Create 80 particles
    for (let i = 0; i < 80; i++) particles.push(new Particle());

    function animate() {
        ctx.clearRect(0, 0, width, height);

        // Draw particles and connections
        particles.forEach((p, i) => {
            p.update();
            p.draw();

            // Connect nearby particles
            for (let j = i + 1; j < particles.length; j++) {
                const p2 = particles[j];
                const dx = p.x - p2.x;
                const dy = p.y - p2.y;
                const dist = Math.sqrt(dx * dx + dy * dy);

                if (dist < 120) {
                    ctx.strokeStyle = `rgba(139, 92, 246, ${0.15 * (1 - dist / 120)})`;
                    ctx.lineWidth = 1;
                    ctx.beginPath();
                    ctx.moveTo(p.x, p.y);
                    ctx.lineTo(p2.x, p2.y);
                    ctx.stroke();
                }
            }
        });

        requestAnimationFrame(animate);
    }

    animate();
}
