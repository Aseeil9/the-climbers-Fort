class AudioManager {
    constructor() {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        this.enabled = true;
        this.tensionOsc = null;
        this.tensionGain = null;
        this.sfxTimeout = null;
    }

    async ensureContext() {
        if (this.ctx.state === 'suspended') {
            await this.ctx.resume();
        }
    }

    stopAllSFX() {
        if (this.sfxTimeout) clearTimeout(this.sfxTimeout);
        const correctSfx = document.getElementById('sfx-correct');
        const wrongSfx = document.getElementById('sfx-wrong');
        if (correctSfx) {
            correctSfx.pause();
            correctSfx.currentTime = 0;
        }
        if (wrongSfx) {
            wrongSfx.pause();
            wrongSfx.currentTime = 0;
        }
    }

    async playClick() {
        if (!this.enabled) return;
        await this.ensureContext();
        this.beep(400, 0.05, 'triangle', 0.2);
    }

    async playCorrect() {
        if (!this.enabled) return;
        this.stopAllSFX();
        const sfx = document.getElementById('sfx-correct');
        if (sfx) {
            sfx.currentTime = 0;
            sfx.play().catch(e => console.log('SFX play prevented', e));
            // Cut the victory sound at 26 seconds exactly
            this.sfxTimeout = setTimeout(() => {
                sfx.pause();
                sfx.currentTime = 0;
            }, 26000);
        } else {
            // Fallback
            await this.ensureContext();
            this.beep(600, 0.1, 'sine', 0.2);
            setTimeout(() => this.beep(800, 0.2, 'sine', 0.2), 100);
        }
    }

    async playWrong() {
        if (!this.enabled) return;
        this.stopAllSFX();
        // The user specifically requested NO custom sound for wrong answers to mock the losing team!
        // We will just play a very slight, standard buzz sound.
        await this.ensureContext();
        this.beep(150, 0.3, 'sawtooth', 0.2);
    }

    async playMove() {
        if (!this.enabled) return;
        await this.ensureContext();
        this.beep(300, 0.05, 'sine', 0.1);
    }

    async playWhosh() {
        if (!this.enabled) return;
        await this.ensureContext();
        const noise = this.ctx.createBufferSource();
        const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.3, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < buffer.length; i++) data[i] = Math.random() * 2 - 1;
        noise.buffer = buffer;
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1200, this.ctx.currentTime);
        filter.frequency.exponentialRampToValueAtTime(100, this.ctx.currentTime + 0.3);
        gain.gain.setValueAtTime(0.15, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.3);
        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        noise.start();
    }

    async playSnakeHiss() {
        if (!this.enabled) return;
        await this.ensureContext();
        const noise = this.ctx.createBufferSource();
        const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.6, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < buffer.length; i++) data[i] = Math.random() * 2 - 1;
        noise.buffer = buffer;
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();
        filter.type = 'highpass';
        filter.frequency.setValueAtTime(4500, this.ctx.currentTime);
        gain.gain.setValueAtTime(0, this.ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.08, this.ctx.currentTime + 0.1);
        gain.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.6);
        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        noise.start();
    }

    async playTensionLoop() {
        if (!this.enabled || this.tensionOsc) return;
        await this.ensureContext();

        // --- Nature Layer: Soft Desert Wind / Shifting Sand ---
        const bufferSize = this.ctx.sampleRate * 2;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;
        noise.loop = true;

        // Bandpass filter to create that "wind/sand" airy whistle
        const windFilter = this.ctx.createBiquadFilter();
        windFilter.type = 'bandpass';
        windFilter.frequency.setValueAtTime(1500, this.ctx.currentTime);
        windFilter.Q.setValueAtTime(0.5, this.ctx.currentTime);

        const noiseGain = this.ctx.createGain();
        noiseGain.gain.setValueAtTime(0, this.ctx.currentTime);
        // Very low volume, peaceful
        noiseGain.gain.linearRampToValueAtTime(0.015, this.ctx.currentTime + 4);

        // LFO to make the wind "breath" or sand "shift"
        const lfo = this.ctx.createOscillator();
        const lfoGain = this.ctx.createGain();
        lfo.frequency.setValueAtTime(0.2, this.ctx.currentTime); // Slow breathing
        lfoGain.gain.setValueAtTime(0.005, this.ctx.currentTime);
        lfo.connect(lfoGain);
        lfoGain.connect(noiseGain.gain);

        noise.connect(windFilter);
        windFilter.connect(noiseGain);
        noiseGain.connect(this.ctx.destination);

        noise.start();
        lfo.start();

        this.tensionOsc = noise; // Reusing variable name
        this.tensionNoiseGain = noiseGain;
    }

    stopTensionLoop() {
        if (this.tensionOsc) {
            this.tensionNoiseGain.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 2);
            setTimeout(() => {
                try {
                    if (this.tensionOsc) this.tensionOsc.stop();
                } catch (e) { }
                this.tensionOsc = null;
            }, 2000);
        }
    }

    beep(freq, duration, type = 'sine', vol = 0.1) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
        gain.gain.setValueAtTime(vol, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + duration);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + duration);
    }
}

class AmbientSnake {
    constructor(canvasWidth, canvasHeight) {
        this.w = canvasWidth;
        this.h = canvasHeight;
        this.reset();
    }

    reset() {
        this.x = Math.random() * this.w;
        this.y = Math.random() * this.h;
        this.angle = Math.random() * Math.PI * 2;
        this.speed = 1 + Math.random() * 2;
        this.segments = [];
        this.maxLength = 50 + Math.random() * 50;
        this.color = `rgba(255, 255, 255, ${0.1 + Math.random() * 0.2})`;
        this.turnSpeed = 0;
    }

    update() {
        this.turnSpeed += (Math.random() - 0.5) * 0.02;
        this.turnSpeed *= 0.95;
        this.angle += this.turnSpeed;

        this.x += Math.cos(this.angle) * this.speed;
        this.y += Math.sin(this.angle) * this.speed;

        // Wrap around screen
        if (this.x < -100) this.x = this.w + 100;
        if (this.x > this.w + 100) this.x = -100;
        if (this.y < -100) this.y = this.h + 100;
        if (this.y > this.h + 100) this.y = -100;

        this.segments.unshift({ x: this.x, y: this.y });
        if (this.segments.length > this.maxLength) this.segments.pop();
    }

    draw(ctx, time) {
        if (this.segments.length < 2) return;
        ctx.beginPath();
        ctx.strokeStyle = this.color;
        ctx.lineWidth = 15;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        ctx.moveTo(this.segments[0].x, this.segments[0].y);
        for (let i = 1; i < this.segments.length; i++) {
            const t = i / this.segments.length;
            const slither = Math.sin(t * 10 + time / 200) * 8;
            const segment = this.segments[i];
            const nextAngle = Math.atan2(this.segments[i - 1].y - segment.y, this.segments[i - 1].x - segment.x);

            ctx.lineTo(
                segment.x + Math.cos(nextAngle + Math.PI / 2) * slither,
                segment.y + Math.sin(nextAngle + Math.PI / 2) * slither
            );
        }
        ctx.stroke();
    }
}

class Game {
    constructor() {
        this.askedQuestions = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] }; // Track asked questions
        this.loadQuestions();
        this.boardSize = 100;
        this.snakes = {};
        this.ladders = {};
        this.currentTurn = 'أ';
        this.teamEmojis = { 'أ': '🦁', 'ب': '👾' }; // Default values
        this.positions = { 'أ': 1, 'ب': 1 };
        this.streaks = { 'أ': 0, 'ب': 0 };
        this.teamNames = { 'أ': 'الفريق (أ)', 'ب': 'الفريق (ب)' };
        this.teamEmojis = { 'أ': '🦁', 'ب': '👾' };
        this.isMoving = false;
        this.timer = null;
        this.timeLeft = 45;
        this.tileCenters = {};
        this.animID = null;
        this.audio = new AudioManager();
        this.ambientSnakes = [];

        this.initBackground();

        this.setupMuteButton();

        setInterval(() => {
            if (Object.keys(this.snakes).length > 0 && Math.random() > 0.7) {
                this.audio.playSnakeHiss();
            }
        }, 3000);

        this.settings = JSON.parse(localStorage.getItem('gameSettings')) || {
            timer: 45,
            ladders: 6,
            snakes: 6,
            streakReq: 3
        };

        this.initSetup();
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => {
                this.initAdmin();
                this.checkForSavedGame();
            });
        } else {
            this.initAdmin();
            this.checkForSavedGame();
        }
    }

    checkForSavedGame() {
        const savedState = localStorage.getItem('gameState');
        if (savedState) {
            // Need to wrap in timeout because this might get called before UI is fully built/interactable
            setTimeout(() => {
                if (confirm('يوجد لعبة سابقة محفوظة، هل ترغب في استكمالها؟')) {
                    this.loadGameState(JSON.parse(savedState));
                } else {
                    localStorage.removeItem('gameState');
                }
            }, 100);
        }
    }

    saveGameState() {
        const state = {
            positions: this.positions,
            streaks: this.streaks,
            currentTurn: this.currentTurn,
            teamNames: this.teamNames,
            teamEmojis: this.teamEmojis,
            ladders: this.ladders,
            snakes: this.snakes
        };
        localStorage.setItem('gameState', JSON.stringify(state));
    }

    loadGameState(state) {
        this.positions = state.positions;
        this.streaks = state.streaks;
        this.currentTurn = state.currentTurn;
        this.teamNames = state.teamNames;
        this.teamEmojis = state.teamEmojis;
        this.ladders = state.ladders;
        this.snakes = state.snakes;

        document.getElementById('setup-screen').classList.add('hidden');
        document.getElementById('game-container').classList.remove('hidden');
        document.body.classList.remove('setup-mode');

        const bgMusic = document.getElementById('bg-music');
        if (this.audio.enabled && bgMusic) {
            bgMusic.play().catch(e => console.log('Audio playback prevented on resume', e));
        }

        this.createBoard();
        // Since we loaded ladders/snakes, we don't generate new ones. But we need to redraw them.
        this.setupEventListeners();
        this.updateTurnUI();
        this.updateStreakUI();

        const playerA = document.getElementById('player-a');
        const playerB = document.getElementById('player-b');
        if (playerA) playerA.textContent = this.teamEmojis['أ'];
        if (playerB) playerB.textContent = this.teamEmojis['ب'];

        const nameA = document.getElementById('name-display-a');
        const nameB = document.getElementById('name-display-b');
        if (nameA) nameA.textContent = this.teamNames['أ'];
        if (nameB) nameB.textContent = this.teamNames['ب'];

        setTimeout(() => {
            this.cacheTileCenters();
            this.startAnimation();
            this.updatePlayerPositions();
        }, 300);
    }

    loadQuestions() {
        // Force load from file to get the new adult questions, ignoring old saved cache
        this.questionBank = (typeof questionBank !== 'undefined' ? JSON.parse(JSON.stringify(questionBank)) : {});
        // Update local storage with the new bank
        localStorage.setItem('questionBank', JSON.stringify(this.questionBank));
        for (let i = 1; i <= 6; i++) {
            if (!this.questionBank[i]) this.questionBank[i] = [];
            if (!this.askedQuestions[i]) this.askedQuestions[i] = []; // Initialize history tracking
        }
    }

    setupMuteButton() {
        const muteBtn = document.getElementById('mute-btn');
        const bgMusic = document.getElementById('bg-music');
        if (bgMusic) bgMusic.volume = 0.08; // set default music volume to be very low

        if (muteBtn) {
            muteBtn.onclick = () => {
                this.audio.enabled = !this.audio.enabled;
                muteBtn.textContent = this.audio.enabled ? '🔊' : '🔇';

                if (!this.audio.enabled) {
                    this.audio.stopTensionLoop();
                    if (bgMusic) bgMusic.pause();
                } else {
                    if (document.getElementById('setup-screen').classList.contains('hidden')) {
                        if (bgMusic && bgMusic.paused) bgMusic.play().catch(e => console.log(e));
                    }
                }
            };
        }
    }

    saveQuestions() {
        localStorage.setItem('questionBank', JSON.stringify(this.questionBank));
    }

    initSetup() {
        ['a', 'b'].forEach(team => {
            const divs = document.querySelectorAll(`#emojis-${team} .emoji-btn`);
            divs.forEach(btn => {
                btn.onclick = () => {
                    this.audio.playClick();
                    divs.forEach(b => b.classList.remove('selected'));
                    btn.classList.add('selected');
                    this.teamEmojis[team === 'a' ? 'أ' : 'ب'] = btn.textContent;
                };
            });
        });

        const startBtn = document.getElementById('start-game-btn');
        if (startBtn) {
            startBtn.onclick = () => {
                try {
                    this.audio.ctx.resume();
                    this.audio.playTensionLoop();
                    this.audio.playClick();
                } catch (e) { console.error("Audio init delayed", e); }
                const nameAInput = document.getElementById('name-a');
                const nameBInput = document.getElementById('name-b');
                if (nameAInput && nameAInput.value.trim()) this.teamNames['أ'] = nameAInput.value.trim();
                if (nameBInput && nameBInput.value.trim()) this.teamNames['ب'] = nameBInput.value.trim();

                const setupScreen = document.getElementById('setup-screen');
                const gameContainer = document.getElementById('game-container');
                const bgMusic = document.getElementById('bg-music');

                if (setupScreen) setupScreen.classList.add('hidden');
                if (gameContainer) gameContainer.classList.remove('hidden');
                document.body.classList.remove('setup-mode');

                if (this.audio.enabled && bgMusic) {
                    bgMusic.play().catch(e => console.log('Audio playback prevented', e));
                }

                this.initGame();
            };
        }
    }

    initAdmin() {
        const adminModal = document.getElementById('admin-modal');
        const qEditorModal = document.getElementById('q-editor-modal');
        const openBtn = document.getElementById('open-admin-btn');

        if (openBtn) {
            openBtn.onclick = () => {
                this.audio.playClick();
                this.refreshAdminQuestions();
                this.loadAdminSettings();
                adminModal.classList.remove('hidden');
            };
        }

        const closeBtn = document.getElementById('close-admin-btn');
        if (closeBtn) {
            closeBtn.onclick = () => {
                this.audio.playClick();
                adminModal.classList.add('hidden');
            };
        }

        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.onclick = () => {
                this.audio.playClick();
                document.querySelectorAll('.tab-btn, .tab-content').forEach(el => el.classList.remove('active'));
                btn.classList.add('active');
                const content = document.getElementById(`tab-${btn.dataset.tab}`);
                if (content) content.classList.add('active');
            };
        });

        const levelSelect = document.getElementById('admin-level-select');
        if (levelSelect) {
            levelSelect.onchange = () => {
                this.audio.playClick();
                this.refreshAdminQuestions();
            };
        }

        const howToPlayBtn = document.getElementById('open-how-to-play-btn');
        const howToPlayModal = document.getElementById('how-to-play-modal');
        const closeHowToPlayBtn = document.getElementById('close-how-to-play-btn');

        if (howToPlayBtn) {
            howToPlayBtn.onclick = () => {
                this.audio.playClick();
                if (howToPlayModal) howToPlayModal.classList.remove('hidden');
            };
        }

        if (closeHowToPlayBtn) {
            closeHowToPlayBtn.onclick = () => {
                this.audio.playClick();
                if (howToPlayModal) howToPlayModal.classList.add('hidden');
            };
        }

        const addQBtn = document.getElementById('add-q-btn');
        if (addQBtn) {
            addQBtn.onclick = () => {
                this.audio.playClick();
                this.openQEditor();
            };
        }

        const resetQBtn = document.getElementById('reset-questions-btn');
        if (resetQBtn) {
            resetQBtn.onclick = () => {
                this.audio.playClick();
                if (confirm('هل أنت متأكد من استعادة الأسئلة الافتراضية؟ سيؤدي هذا إلى مسح أي أسئلة قمت بإضافتها يدوياً.')) {
                    localStorage.removeItem('questionBank');
                    this.loadQuestions();
                    this.refreshAdminQuestions();
                    alert('تم استعادة الأسئلة الافتراضية بنجاح! تم تحميل ٤٠٠ سؤال.');
                }
            };
        }

        const saveSettingsBtn = document.getElementById('save-settings-btn');
        if (saveSettingsBtn) {
            saveSettingsBtn.onclick = () => {
                this.audio.playClick();
                const timerInput = document.getElementById('setting-timer');
                const laddersInput = document.getElementById('setting-ladders');
                const snakesInput = document.getElementById('setting-snakes');
                const streakInput = document.getElementById('setting-streak');

                this.settings.timer = timerInput ? parseInt(timerInput.value) : this.settings.timer;
                this.settings.ladders = laddersInput ? parseInt(laddersInput.value) : this.settings.ladders;
                this.settings.snakes = snakesInput ? parseInt(snakesInput.value) : this.settings.snakes;
                this.settings.streakReq = streakInput ? parseInt(streakInput.value) : this.settings.streakReq;

                localStorage.setItem('gameSettings', JSON.stringify(this.settings));
                alert('تم حفظ الإعدادات! سيتم تطبيقها في اللعبة القادمة.');
                location.reload();
            };
        }

        const exportBtn = document.getElementById('export-btn');
        if (exportBtn) {
            exportBtn.onclick = () => {
                this.audio.playClick();
                const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(this.questionBank));
                const downloadAnchorNode = document.createElement('a');
                downloadAnchorNode.setAttribute("href", dataStr);
                downloadAnchorNode.setAttribute("download", "Aseil_Game_Questions.json");
                document.body.appendChild(downloadAnchorNode); // required for firefox
                downloadAnchorNode.click();
                downloadAnchorNode.remove();
            };
        }

        const importBtnTrigger = document.getElementById('import-btn-trigger');
        const importFile = document.getElementById('import-file');

        if (importBtnTrigger && importFile) {
            importBtnTrigger.onclick = () => {
                this.audio.playClick();
                importFile.click();
            };

            importFile.onchange = (e) => {
                const file = e.target.files[0];
                if (!file) return;

                const reader = new FileReader();
                reader.onload = (event) => {
                    try {
                        const importedData = JSON.parse(event.target.result);
                        if (typeof importedData === 'object' && importFile.name !== null) {
                            this.questionBank = importedData;
                            this.saveQuestions();
                            this.refreshAdminQuestions();
                            alert('تم استيراد الأسئلة بنجاح!');
                        }
                    } catch (err) {
                        alert('حدث خطأ أثناء تحميل الملف، يرجى التأكد من أنه بصيغة JSON صحيحة.');
                    }
                    importFile.value = ''; // Reset input
                };
                reader.readAsText(file);
            };
        }

        const cancelQBtn = document.getElementById('cancel-q-btn');
        if (cancelQBtn) {
            cancelQBtn.onclick = () => {
                this.audio.playClick();
                qEditorModal.classList.add('hidden');
            };
        }
        const saveQBtn = document.getElementById('save-q-btn');
        if (saveQBtn) {
            saveQBtn.onclick = () => {
                this.audio.playClick();
                this.saveQEditor();
            };
        }
    }

    refreshAdminQuestions() {
        const lvlEl = document.getElementById('admin-level-select');
        const lvl = lvlEl ? lvlEl.value : "1";
        const list = document.getElementById('questions-manager-list');
        if (!list) return;
        list.innerHTML = '';

        if (this.questionBank[lvl]) {
            this.questionBank[lvl].forEach((q, idx) => {
                const item = document.createElement('div');
                item.className = 'q-item';
                item.innerHTML = `
                    <span class="q-item-text">${q.q}</span>
                    <div class="q-item-actions">
                        <button class="action-btn-small edit-btn" onclick="game.openQEditor(${idx})">تعديل</button>
                        <button class="action-btn-small del-btn" onclick="game.deleteQuestion(${idx})">حذف</button>
                    </div>
                `;
                list.appendChild(item);
            });
        }
    }

    deleteQuestion(idx) {
        if (!confirm('هل أنت متأكد من حذف هذا السؤال؟')) return;
        const lvlEl = document.getElementById('admin-level-select');
        const lvl = lvlEl ? lvlEl.value : "1";
        this.questionBank[lvl].splice(idx, 1);
        this.saveQuestions();
        this.refreshAdminQuestions();
    }

    openQEditor(idx = null) {
        const lvlEl = document.getElementById('admin-level-select');
        const lvl = lvlEl ? lvlEl.value : "1";
        this.editingQIndex = idx;
        const qData = (idx !== null && this.questionBank[lvl]) ? this.questionBank[lvl][idx] : { q: '', options: ['', '', '', ''], a: 0 };

        const textInput = document.getElementById('edit-q-text');
        if (textInput) textInput.value = qData.q;
        for (let i = 0; i < 4; i++) {
            const optInput = document.getElementById(`opt-${i}`);
            if (optInput) optInput.value = qData.options[i] || '';
        }
        const correctInput = document.getElementById('edit-q-correct');
        if (correctInput) correctInput.value = qData.a;

        const modal = document.getElementById('q-editor-modal');
        if (modal) modal.classList.remove('hidden');
    }

    saveQEditor() {
        const lvlEl = document.getElementById('admin-level-select');
        const lvl = lvlEl ? lvlEl.value : "1";
        const qText = document.getElementById('edit-q-text').value;
        const opts = [
            document.getElementById('opt-0').value,
            document.getElementById('opt-1').value,
            document.getElementById('opt-2').value,
            document.getElementById('opt-3').value
        ];
        const correct = parseInt(document.getElementById('edit-q-correct').value);

        const q = { q: qText, options: opts, a: correct };

        if (this.editingQIndex !== null) {
            this.questionBank[lvl][this.editingQIndex] = q;
        } else {
            if (!this.questionBank[lvl]) this.questionBank[lvl] = [];
            this.questionBank[lvl].push(q);
        }

        this.saveQuestions();
        const modal = document.getElementById('q-editor-modal');
        if (modal) modal.classList.add('hidden');
        this.refreshAdminQuestions();
    }

    loadAdminSettings() {
        const timerInput = document.getElementById('setting-timer');
        const laddersInput = document.getElementById('setting-ladders');
        const snakesInput = document.getElementById('setting-snakes');
        const streakInput = document.getElementById('setting-streak');

        if (timerInput) timerInput.value = this.settings.timer;
        if (laddersInput) laddersInput.value = this.settings.ladders;
        if (snakesInput) snakesInput.value = this.settings.snakes;
        if (streakInput) streakInput.value = this.settings.streakReq;
    }

    initGame() {
        this.createBoard();
        this.generateConnections();
        this.setupEventListeners();
        this.updateTurnUI();

        const playerA = document.getElementById('player-a');
        const playerB = document.getElementById('player-b');
        if (playerA) playerA.textContent = this.teamEmojis['أ'];
        if (playerB) playerB.textContent = this.teamEmojis['ب'];

        const nameA = document.getElementById('name-display-a');
        const nameB = document.getElementById('name-display-b');
        if (nameA) nameA.textContent = this.teamNames['أ'];
        if (nameB) nameB.textContent = this.teamNames['ب'];

        setTimeout(() => {
            this.cacheTileCenters();
            this.startAnimation();
            this.updatePlayerPositions();
        }, 300);
    }

    createBoard() {
        const boardEl = document.getElementById('grid-board');
        if (!boardEl) return;
        boardEl.innerHTML = '';
        const colors = ['tile-red', 'tile-blue', 'tile-green', 'tile-yellow', 'tile-purple'];

        for (let row = 9; row >= 0; row--) {
            let rowCells = [];
            for (let col = 0; col < 10; col++) {
                let num = (row % 2 === 0) ? (row * 10) + col + 1 : (row * 10) + (9 - col) + 1;
                rowCells.push(num);
            }
            rowCells.forEach(n => {
                const div = document.createElement('div');
                div.className = 'tile';
                const randomColor = colors[Math.floor(Math.random() * colors.length)];
                div.classList.add(randomColor);
                div.id = `tile-${n}`;
                div.textContent = n;
                if (n === 1) div.classList.add('start');
                if (n === 100) div.classList.add('end');
                boardEl.appendChild(div);
            });
        }
    }

    getGridPos(n) {
        let row = Math.floor((n - 1) / 10);
        let col = (row % 2 === 0) ? (n - 1) % 10 : 9 - ((n - 1) % 10);
        return { x: col, y: row };
    }

    doIntersect(p1, p2, p3, p4) {
        const ccw = (A, B, C) => (C.y - A.y) * (B.x - A.x) > (B.y - A.y) * (C.x - A.x);
        return ccw(p1, p3, p4) !== ccw(p2, p3, p4) && ccw(p1, p2, p3) !== ccw(p1, p2, p4);
    }

    generateConnections() {
        this.ladders = {};
        this.snakes = {};
        const connections = [];
        const used = new Set([1, 100]);

        for (let i = 0; i < this.settings.ladders; i++) {
            let s, e, pStart, pEnd, attempts = 0;
            do {
                s = Math.floor(Math.random() * 80) + 2;
                e = s + Math.floor(Math.random() * 40) + 15;
                if (e > 98) e = 98;
                pStart = this.getGridPos(s);
                pEnd = this.getGridPos(e);
                attempts++;
            } while (attempts < 100 && (used.has(s) || used.has(e) || Math.abs(pStart.y - pEnd.y) < 2 || connections.some(c => this.doIntersect(pStart, pEnd, c.s, c.e))));

            if (attempts < 100) {
                this.ladders[s] = e;
                connections.push({ s: pStart, e: pEnd });
                used.add(s); used.add(e);
            }
        }

        const snakeSkins = [
            { body: '#517F36', pattern: '#2A4F1D', head: '#426927' }, // Green snake
            { body: '#DCDDE1', pattern: '#33363B', head: '#33363B' }, // White/Black striped snake
            { body: '#C25647', pattern: '#EEDBBC', head: '#9D3C2E' }, // Red/Cream snake
            { body: '#E38743', pattern: '#704772', head: '#B95B25' }, // Orange/Purple striped snake
            { body: '#327598', pattern: '#1D5370', head: '#265F7B' }  // Blue snake
        ];

        for (let i = 0; i < this.settings.snakes; i++) {
            let s, e, pStart, pEnd, attempts = 0;
            do {
                s = Math.floor(Math.random() * 70) + 25;
                e = s - (Math.floor(Math.random() * 40) + 15);
                if (e < 2) e = 2;
                pStart = this.getGridPos(s);
                pEnd = this.getGridPos(e);
                attempts++;
            } while (attempts < 100 && (used.has(s) || used.has(e) || this.ladders[s] || Math.abs(pStart.y - pEnd.y) < 2 || connections.some(c => this.doIntersect(pStart, pEnd, c.s, c.e))));

            if (attempts < 100) {
                this.snakes[s] = { end: e, skin: snakeSkins[i % snakeSkins.length] };
                connections.push({ s: pStart, e: pEnd });
                used.add(s); used.add(e);
            }
        }
    }

    cacheTileCenters() {
        const boardEl = document.getElementById('grid-board');
        if (!boardEl) return;
        const board = boardEl.getBoundingClientRect();
        for (let i = 1; i <= 100; i++) {
            const tile = document.getElementById(`tile-${i}`);
            if (tile) {
                const rect = tile.getBoundingClientRect();
                this.tileCenters[i] = {
                    x: rect.left - board.left + rect.width / 2,
                    y: rect.top - board.top + rect.height / 2
                };
            }
        }
    }

    getTileCenter(n) { return this.tileCenters[n] || { x: 0, y: 0 }; }

    startAnimation() {
        const animate = (time) => {
            this.updateBackground(time);
            this.drawConnections(time);
            this.animID = requestAnimationFrame(animate);
        };
        this.animID = requestAnimationFrame(animate);
    }

    initBackground() {
        const canvas = document.getElementById('bg-decoration-canvas');
        if (!canvas) return;
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
        for (let i = 0; i < 8; i++) {
            this.ambientSnakes.push(new AmbientSnake(canvas.width, canvas.height));
        }
    }

    updateBackground(time) {
        const canvas = document.getElementById('bg-decoration-canvas');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (canvas.width !== window.innerWidth) {
            canvas.width = window.innerWidth;
            canvas.height = window.innerHeight;
        }
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        this.ambientSnakes.forEach(s => {
            s.update();
            s.draw(ctx, time);
        });
    }

    drawConnections(time = 0) {
        const canvas = document.getElementById('connections-canvas');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const parentRect = canvas.parentElement.getBoundingClientRect();

        // Sync canvas internal resolution with its display size
        if (canvas.width !== parentRect.width) {
            canvas.width = parentRect.width;
            canvas.height = parentRect.height;
            this.cacheTileCenters(); // Recalculate centers if size changed
        }

        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Scale factor for drawing elements based on original design (880px)
        const scale = canvas.width / 880;

        Object.entries(this.ladders).forEach(([s, e]) => {
            const p1 = this.getTileCenter(s), p2 = this.getTileCenter(e);
            const dx = p2.x - p1.x, dy = p2.y - p1.y, angle = Math.atan2(dy, dx), dist = Math.sqrt(dx * dx + dy * dy);
            const rOffset = 10 * scale;
            const r1x1 = p1.x + Math.cos(angle + Math.PI / 2) * rOffset, r1y1 = p1.y + Math.sin(angle + Math.PI / 2) * rOffset;
            const r1x2 = p2.x + Math.cos(angle + Math.PI / 2) * rOffset, r1y2 = p2.y + Math.sin(angle + Math.PI / 2) * rOffset;
            const r2x1 = p1.x + Math.cos(angle - Math.PI / 2) * rOffset, r2y1 = p1.y + Math.sin(angle - Math.PI / 2) * rOffset;
            const r2x2 = p2.x + Math.cos(angle - Math.PI / 2) * rOffset, r2y2 = p2.y + Math.sin(angle - Math.PI / 2) * rOffset;

            ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 10;
            ctx.shadowOffsetX = 3; ctx.shadowOffsetY = 3;
            // Main ladder rails
            ctx.strokeStyle = '#5E6B7A'; ctx.lineWidth = 12 * scale; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(r1x1, r1y1); ctx.lineTo(r1x2, r1y2); ctx.moveTo(r2x1, r2y1); ctx.lineTo(r2x2, r2y2); ctx.stroke();

            // Ladder rungs
            ctx.strokeStyle = '#8DA5B8'; ctx.lineWidth = 8 * scale;
            const numRungs = Math.floor(dist / (20 * scale));
            for (let i = 1; i < numRungs; i++) {
                const rx1 = r1x1 + (r1x2 - r1x1) * (i / numRungs), ry1 = r1y1 + (r1y2 - r1y1) * (i / numRungs);
                const rx2 = r2x1 + (r2x2 - r2x1) * (i / numRungs), ry2 = r2y1 + (r2y2 - r2y1) * (i / numRungs);
                ctx.beginPath(); ctx.moveTo(rx1, ry1); ctx.lineTo(rx2, ry2); ctx.stroke();
            }
            ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0;
        });

        Object.entries(this.snakes).forEach(([s, data]) => {
            const p1 = this.getTileCenter(s), p2 = this.getTileCenter(data.end), skin = data.skin;
            const dx = p2.x - p1.x, dy = p2.y - p1.y, dist = Math.sqrt(dx * dx + dy * dy), angle = Math.atan2(dy, dx);
            ctx.lineCap = 'round'; ctx.lineJoin = 'round';
            const segments = 20, bodyPoints = [];
            for (let i = 0; i <= segments; i++) {
                const t = i / segments, x = p1.x + dx * t, y = p1.y + dy * t;
                const slither = Math.sin(t * Math.PI * 2 * 1.5 + time / 200) * 20 * scale * Math.sin(t * Math.PI);
                bodyPoints.push({ x: x + Math.cos(angle + Math.PI / 2) * slither, y: y + Math.sin(angle + Math.PI / 2) * slither, w: 18 * scale * (1 - t * 0.6) });
            }
            ctx.beginPath(); ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 26 * scale; ctx.moveTo(bodyPoints[0].x, bodyPoints[0].y + (8 * scale));
            for (let i = 1; i < bodyPoints.length; i++) ctx.lineTo(bodyPoints[i].x, bodyPoints[i].y + (8 * scale)); ctx.stroke();
            // Snake Body
            ctx.beginPath(); ctx.strokeStyle = skin.body; ctx.lineWidth = 22 * scale; ctx.moveTo(bodyPoints[0].x, bodyPoints[0].y);
            for (let i = 1; i < bodyPoints.length; i++) { ctx.lineWidth = bodyPoints[i].w * 1.25; ctx.lineTo(bodyPoints[i].x, bodyPoints[i].y); } ctx.stroke();
            // Snake Pattern (stripes)
            ctx.beginPath(); ctx.setLineDash([12 * scale, 16 * scale]); ctx.strokeStyle = skin.pattern; ctx.lineWidth = 14 * scale; ctx.moveTo(bodyPoints[0].x, bodyPoints[0].y);
            for (let i = 1; i < bodyPoints.length; i++) ctx.lineTo(bodyPoints[i].x, bodyPoints[i].y); ctx.stroke(); ctx.setLineDash([]);

            // Snake Head
            ctx.save(); ctx.translate(bodyPoints[0].x, bodyPoints[0].y); ctx.rotate(angle + Math.PI);
            ctx.fillStyle = skin.head; ctx.beginPath(); ctx.ellipse(0, 0, 20 * scale, 15 * scale, 0, 0, Math.PI * 2); ctx.fill();
            // Eyes
            ctx.fillStyle = '#FFDD00'; ctx.beginPath(); ctx.arc(8 * scale, -5 * scale, 4 * scale, 0, Math.PI * 2); ctx.arc(8 * scale, 5 * scale, 4 * scale, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = 'black'; ctx.beginPath(); ctx.arc(10 * scale, -5 * scale, 2 * scale, 0, Math.PI * 2); ctx.arc(10 * scale, 5 * scale, 2 * scale, 0, Math.PI * 2); ctx.fill();
            // Tongue
            const tOut = (Math.sin(time / 150) > 0.5 ? 12 : 0) * scale;
            if (tOut > 0) { ctx.beginPath(); ctx.strokeStyle = '#e74c3c'; ctx.lineWidth = 2.5 * scale; ctx.moveTo(20 * scale, 0); ctx.lineTo((20 + tOut) * scale, -4 * scale); ctx.moveTo(20 * scale, 0); ctx.lineTo((20 + tOut) * scale, 4 * scale); ctx.stroke(); }
            ctx.restore();
        });
    }

    setupEventListeners() {
        document.querySelectorAll('.diff-btn').forEach(b => b.onclick = () => {
            this.audio.playClick();
            if (!this.isMoving) this.showQuestion(b.dataset.level);
        });
        window.onresize = () => { this.cacheTileCenters(); this.updatePlayerPositions(); };
    }

    showQuestion(lvl) {
        let qs = this.questionBank[lvl];
        if (!qs || qs.length === 0) return;

        // Filter out asked questions
        let availableQs = qs.filter((q, idx) => !this.askedQuestions[lvl].includes(idx));

        // If all questions in this level were asked, reset the history for this level
        if (availableQs.length === 0) {
            console.log(`Resetting question history for level ${lvl}`);
            this.askedQuestions[lvl] = [];
            availableQs = qs;
        }

        // Pick random from available, but get original index
        const randomAvailIdx = Math.floor(Math.random() * availableQs.length);
        const q = availableQs[randomAvailIdx];
        const originalIdx = qs.indexOf(q);

        // Mark as asked
        this.askedQuestions[lvl].push(originalIdx);

        const modal = document.getElementById('question-modal');
        document.getElementById('question-text').textContent = q.q;
        document.getElementById('q-difficulty').textContent = `Question ${lvl}`;
        const container = document.getElementById('options-container');
        container.innerHTML = '';
        q.options.forEach((opt, idx) => {
            const btn = document.createElement('button'); btn.className = 'option-btn'; btn.textContent = opt;
            btn.onclick = () => { this.audio.playClick(); this.handleAnswer(idx === q.a, lvl, idx, q.a); };
            container.appendChild(btn);
        });

        // Reset timer UI state before show
        const qTimerText = document.getElementById('q-timer');
        const progress = document.getElementById('timer-progress');
        if (qTimerText) {
            qTimerText.textContent = `${this.settings.timer} Seconds`;
            qTimerText.classList.remove('danger');
        }
        if (progress) {
            progress.style.width = '100%';
            progress.classList.remove('danger');
        }

        modal.classList.remove('hidden');
        this.startTime(lvl);
    }

    startTime(lvl) {
        this.timeLeft = this.settings.timer;
        const progress = document.getElementById('timer-progress');
        const qTimerText = document.getElementById('q-timer');

        if (this.timer) clearInterval(this.timer);
        this.timer = setInterval(() => {
            this.timeLeft--;

            if (progress) {
                progress.style.width = `${(this.timeLeft / this.settings.timer) * 100}%`;
                if (this.timeLeft <= 10) {
                    progress.classList.add('danger');
                }
            }

            if (qTimerText) {
                qTimerText.textContent = `${this.timeLeft} Seconds`;
                if (this.timeLeft <= 10) {
                    qTimerText.classList.add('danger');
                    // Optional quick beep for pressure
                    if (this.timeLeft > 0 && this.timeLeft <= 5) {
                        this.audio.beep(800, 0.05, 'square', 0.05);
                    }
                }
            }

            if (this.timeLeft <= 0) {
                clearInterval(this.timer);
                this.handleAnswer(false, lvl, -1, -1);
            }
        }, 1000);
    }

    handleAnswer(correct, lvl, clickedIdx, correctIdx) {
        clearInterval(this.timer);
        document.querySelectorAll('.option-btn').forEach((btn, i) => {
            btn.disabled = true;
            if (i === correctIdx) btn.classList.add('correct');
            else if (i === clickedIdx && !correct) btn.classList.add('wrong');
        });
        setTimeout(async () => {
            document.getElementById('question-modal').classList.add('hidden');
            const team = this.currentTurn;
            if (correct) {
                if (parseInt(lvl) === 6) {
                    await this.playCelebrationVideo();
                } else {
                    this.audio.playCorrect();
                }

                // --- STREAK LOGIC ---
                this.streaks[team]++;
                this.updateStreakUI();
                await this.movePlayer(team, parseInt(lvl));

                if (this.streaks[team] >= this.settings.streakReq) {
                    this.streaks[team] = 0; // Reset streak
                    this.updateStreakUI();
                    this.triggerStrike(); // Give counter-strike choice
                    return; // Wait for user to trigger strike, don't switch turn yet
                }

            }
            else {
                this.audio.playWrong();
                this.streaks[team] = 0; // Reset on wrong answer
                this.updateStreakUI();
                this.triggerShake();
                await this.movePlayer(team, -1);
            }
            this.switchTurn();
        }, 1500);
    }

    triggerShake() {
        const gameContainer = document.getElementById('game-container');
        if (gameContainer) {
            gameContainer.classList.remove('shake-effect');
            // Force DOM reflow
            void gameContainer.offsetWidth;
            gameContainer.classList.add('shake-effect');
        }
    }

    async movePlayer(t, steps) {
        this.isMoving = true;
        let start = this.positions[t], target = Math.max(1, Math.min(100, start + steps)), dir = steps > 0 ? 1 : -1, dist = Math.abs(start - target);
        for (let i = 0; i < dist; i++) { this.positions[t] += dir; this.audio.playMove(); this.updatePlayerPositions(); await new Promise(r => setTimeout(r, 200)); }

        const currentPos = this.positions[t];
        let didSpecialMove = false;

        if (this.ladders[currentPos]) {
            this.audio.playWhosh();
            didSpecialMove = true;
            await this.animateSmoothMove(t, currentPos, this.ladders[currentPos]);
            this.positions[t] = this.ladders[currentPos];
        }
        else if (this.snakes[currentPos]) {
            this.audio.playSnakeHiss();
            didSpecialMove = true;
            this.triggerShake();
            await this.animateSmoothMove(t, currentPos, this.snakes[currentPos].end);
            this.positions[t] = this.snakes[currentPos].end;
        }

        if (didSpecialMove) this.updatePlayerPositions(); // Sync logical position with visual position back to standard update
        this.saveGameState(); // Save state after moving

        if (this.positions[t] === 100) this.win(t);
        this.isMoving = false;
    }

    async animateSmoothMove(t, startCell, endCell) {
        const token = document.getElementById(`player-${t === 'أ' ? 'a' : 'b'}`);
        if (!token) return;

        const p1 = this.getTileCenter(startCell);
        const p2 = this.getTileCenter(endCell);

        // Increase transition time for smooth sliding
        token.style.transition = 'all 1.5s ease-in-out';
        token.style.left = `${p2.x - 22}px`;
        token.style.top = `${p2.y - 22}px`;

        // Wait for animation to finish
        await new Promise(r => setTimeout(r, 1600));

        // Restore fast transition for normal steps
        token.style.transition = 'all 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275)';
    }

    updatePlayerPositions() {
        document.querySelectorAll('.tile.active-podium').forEach(tile => {
            tile.classList.remove('active-podium', 'podium-a', 'podium-b');
        });

        ['أ', 'ب'].forEach(t => {
            const token = document.getElementById(`player-${t === 'أ' ? 'a' : 'b'}`), coords = this.getTileCenter(this.positions[t]);
            if (token) {
                token.style.left = `${coords.x - 22}px`; token.style.top = `${coords.y - 22}px`;
                if (this.positions['أ'] === this.positions['ب'] && t === 'ب') {
                    token.style.marginLeft = '-15px';
                    token.style.marginTop = '15px';
                } else {
                    token.style.marginLeft = '0';
                    token.style.marginTop = '0';
                }
            }

            const tile = document.getElementById(`tile-${this.positions[t]}`);
            if (tile) {
                tile.classList.add('active-podium');
                tile.classList.add(`podium-${t === 'أ' ? 'a' : 'b'}`);
            }
        });
    }

    switchTurn() { this.currentTurn = this.currentTurn === 'أ' ? 'ب' : 'أ'; this.updateTurnUI(); }
    updateTurnUI() {
        const el = document.getElementById('active-team');
        if (el) { el.textContent = this.teamNames[this.currentTurn]; el.className = this.currentTurn === 'أ' ? 'team-a-text' : 'team-b-text'; }

        // Visual indicator on tokens
        const tokenA = document.getElementById('player-a');
        const tokenB = document.getElementById('player-b');
        if (tokenA) tokenA.style.boxShadow = this.currentTurn === 'أ' ? '0 0 20px 10px rgba(0, 122, 255, 0.8)' : '0 6px 15px rgba(0, 0, 0, 0.3)';
        if (tokenB) tokenB.style.boxShadow = this.currentTurn === 'ب' ? '0 0 20px 10px rgba(255, 45, 85, 0.8)' : '0 6px 15px rgba(0, 0, 0, 0.3)';
    }

    updateStreakUI() {
        const renderPips = (team) => {
            const containerId = team === 'أ' ? 'streak-pips-a' : 'streak-pips-b';
            const container = document.getElementById(containerId);
            if (!container) return;

            container.innerHTML = '';
            const streakCount = this.streaks[team];
            const maxStreak = this.settings.streakReq;

            for (let i = 0; i < maxStreak; i++) {
                const pip = document.createElement('div');
                pip.className = 'streak-pip';
                if (i < streakCount) {
                    pip.classList.add('filled');
                    pip.textContent = '⚡';
                }
                container.appendChild(pip);
            }
        };

        renderPips('أ');
        renderPips('ب');
    }
    triggerStrike() {
        this.audio.playWhosh();
        document.getElementById('strike-modal').classList.remove('hidden');
    }
    async executeStrike(s) {
        this.audio.playTensionLoop();
        document.getElementById('strike-modal').classList.add('hidden');
        await this.movePlayer(this.currentTurn === 'أ' ? 'ب' : 'أ', -s);
        this.switchTurn();
    }
    win(t) {
        const modal = document.getElementById('victory-modal'), text = document.getElementById('winner-text');
        if (text) { text.textContent = `${this.teamNames[t]} فاز!`; text.style.color = t === 'أ' ? 'var(--accent-a)' : 'var(--accent-b)'; }
        if (modal) modal.classList.remove('hidden');
        this.audio.playCorrect();
        this.triggerConfetti();
        localStorage.removeItem('gameState'); // Clear saved game on win
    }

    playCelebrationVideo() {
        return new Promise(resolve => {
            const modal = document.getElementById('video-modal');
            const video = document.getElementById('celebration-video');
            if (!modal || !video) return resolve();

            modal.classList.remove('hidden');
            video.currentTime = 0;
            video.play().catch(e => {
                console.error('Video playback failed:', e);
                modal.classList.add('hidden');
                resolve();
            });

            video.onended = () => {
                modal.classList.add('hidden');
                resolve();
            };

            modal.onclick = () => {
                video.pause();
                modal.classList.add('hidden');
                resolve();
            };
        });
    }

    triggerConfetti() {
        if (typeof confetti !== 'undefined') {
            var duration = 3 * 1000;
            var animationEnd = Date.now() + duration;
            var defaults = { startVelocity: 30, spread: 360, ticks: 60, zIndex: 9999 };

            function randomInRange(min, max) {
                return Math.random() * (max - min) + min;
            }

            var interval = setInterval(function () {
                var timeLeft = animationEnd - Date.now();

                if (timeLeft <= 0) {
                    return clearInterval(interval);
                }

                var particleCount = 50 * (timeLeft / duration);
                // since particles fall down, start a bit higher than random
                confetti(Object.assign({}, defaults, { particleCount, origin: { x: randomInRange(0.1, 0.3), y: Math.random() - 0.2 } }));
                confetti(Object.assign({}, defaults, { particleCount, origin: { x: randomInRange(0.7, 0.9), y: Math.random() - 0.2 } }));
            }, 250);
        }
    }
}

let game;
window.onload = () => {
    game = new Game();
    window.game = game;
};
