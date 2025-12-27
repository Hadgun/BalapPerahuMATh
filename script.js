const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const nameInput = document.getElementById('nameInput');
const uiLayer = document.getElementById('uiLayer');
let w = canvas.width = window.innerWidth;
let h = canvas.height = window.innerHeight;
let time = 0;
let isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
let isSmallScreen = w < 768;

window.addEventListener('resize', () => {
    w = canvas.width = window.innerWidth;
    h = canvas.height = window.innerHeight;
    isSmallScreen = w < 768;
    updateLanes();
});

// Prevent default touch behaviors on mobile
document.addEventListener('touchmove', (e) => {
    if (e.target === canvas) e.preventDefault();
}, { passive: false });

// Perbaikan: Pisahkan pembuatan objek Image dari assignment src
const assets = {
    bg: new Image(),
    chars: [
        new Image(), new Image(), new Image(), new Image(), new Image()
    ],
    boat: new Image(),
    paddle: new Image()
};

// Assign src setelah objek dibuat
assets.bg.src = 'assets/img/background.jpeg';
assets.boat.src = 'assets/img/boat.jpeg';
assets.paddle.src = 'assets/img/paddle.jpeg';

// Assign src untuk karakter
assets.chars[0].src = 'assets/img/seal.jpeg';
assets.chars[1].src = 'assets/img/walrus.jpeg';
assets.chars[2].src = 'assets/img/otter.jpeg';
assets.chars[3].src = 'assets/img/octopus.jpeg';
assets.chars[4].src = 'assets/img/penguin.jpeg';

// Convert near-white background pixels to transparent for sprites (boat, paddle, chars)
function makeImageTransparent(img) {
    try {
        const c = document.createElement('canvas');
        c.width = img.width;
        c.height = img.height;
        const cx = c.getContext('2d');
        cx.drawImage(img, 0, 0);
        try {
            const data = cx.getImageData(0,0,c.width,c.height);
            for (let i = 0; i < data.data.length; i += 4) {
                const r = data.data[i], g = data.data[i+1], b = data.data[i+2];
                // if nearly white -> make transparent
                if (r > 240 && g > 240 && b > 240) data.data[i+3] = 0;
            }
            cx.putImageData(data, 0, 0);
            const out = new Image();
            out.src = c.toDataURL();
            return out;
        } catch (e) {
            return img; // getImageData may fail for cross-origin
        }
    } catch (e) { return img; }
}

function prepareSprites() {
    const list = [assets.boat, assets.paddle, ...assets.chars];
    const allComplete = list.every(i => i.complete && i.naturalWidth);
    if (!allComplete) {
        // retry shortly until images load
        setTimeout(prepareSprites, 200);
        return;
    }
    // replace assets with transparent-processed versions when possible
    assets.boat = makeImageTransparent(assets.boat);
    assets.paddle = makeImageTransparent(assets.paddle);
    for (let i = 0; i < assets.chars.length; i++) assets.chars[i] = makeImageTransparent(assets.chars[i]);
}
prepareSprites();

const sounds = {
    splash: document.getElementById('splashSound'),
    paddle: document.getElementById('paddleSound'),
    wrong: document.getElementById('wrongSound'),
    cheer: document.getElementById('cheerSound'),
    water: document.getElementById('waterLoop'),
    confetti: document.getElementById('confettiSound')
};
// set volume but don't autoplay — start audio after user gesture
sounds.water.volume = 0.3;

function safePlay(s) {
    try {
        const p = s.play();
        if (p && p.catch) p.catch(() => {});
    } catch (e) {}
}

function startAudioOnGesture() {
    function start() {
        safePlay(sounds.water);
        window.removeEventListener('pointerdown', start);
        window.removeEventListener('keydown', start);
    }
    window.addEventListener('pointerdown', start);
    window.addEventListener('keydown', start);
}

let state = 'prolog';
let session = 1;
let player = { name: '', char: 0, boat: 0, pos: 0, strokes: 0, miss: 0, lane: 2, animOffset: 0 };
let boats = [];
let currentQuestion = null;
let sessionQuestions = [];
let qIndex = 0;
let finishPos = 100;
let stepSize = 2.5;  // Diperlambat dari 4.5
let laneYs = [];
let particles = [];
let confettiParticles = [];
let ranks = [];
let countdown = 5;  // Diperpanjang dari 3
let prologTime = 0;
let confettiLaunched = false;
let congratsShown = false;
let quoteIndex = 0;
let quoteStartTime = 0;
let quoteDisplayTime = 3; // 3 detik per quote

const motivasiQuotes = [
    "Wow! Kamu juara pecahan! Terus semangat belajar ya! 💪",
    "Kamu nomor satu! Bangga sama kemampuanmu! 🔥",
    "Pintar sekali! Pecahan sudah kamu kuasai. Anak SMP hebat! 🌟",
    "Perahu kamu tercepat! Matematika itu seru kan? 😄"
];

const allQuestions = [
    {question: "Bentuk paling sederhana dari 12/18 adalah …", options: ["A. 6/9", "B. 4/6", "C. 2/3", "D. 3/4"], correct: 2},
    {question: "Hasil dari 3/4 + 5/6 adalah …", options: ["A. 19/24", "B. 29/12", "C. 19/12", "D. 11/10"], correct: 2},
    {question: "Nilai dari 7/8 − 3/10 adalah …", options: ["A. 29/40", "B. 31/40", "C. 25/40", "D. 1/2"], correct: 1},
    {question: "Hasil dari 9/10 × 4/15 adalah …", options: ["A. 6/25", "B. 12/50", "C. 36/150", "D. 2/5"], correct: 0},
    {question: "Hasil dari 5/6 : 10/9 adalah …", options: ["A. 3/4", "B. 5/9", "C. 3/5", "D. 4/3"], correct: 0},
    {question: "Pecahan biasa dari 2 3/5 adalah …", options: ["A. 13/5", "B. 11/5", "C. 10/5", "D. 8/5"], correct: 0},
    {question: "Pecahan campuran dari 17/4 adalah …", options: ["A. 3 1/4", "B. 4 1/4", "C. 4 1/2", "D. 3 3/4"], correct: 3},
    {question: "Hasil dari 1 1/2 + 2 3/4 adalah …", options: ["A. 3 1/4", "B. 4 1/4", "C. 4 1/2", "D. 3 3/4"], correct: 1},
    {question: "Hasil dari 4 2/3 − 1 5/6 adalah …", options: ["A. 2 5/6", "B. 2 2/3", "C. 3 1/2", "D. 3 5/6"], correct: 0},
    {question: "Pecahan yang lebih besar adalah …", options: ["A. 5/8", "B. 3/4", "C. 2/4", "D. 4/8"], correct: 1},
    {question: "Urutan dari yang terkecil ke terbesar adalah …", options: ["A. 2/3, 3/5, 4/7", "B. 4/7, 3/5, 2/3", "C. 3/5, 4/7, 2/3", "D. 4/7, 2/3, 3/5"], correct: 1},
    {question: "Bentuk sederhana dari 24/36 adalah …", options: ["A. 4/6", "B. 3/6", "C. 2/3", "D. 1/2"], correct: 2},
    {question: "Bentuk desimal dari 3/5 adalah …", options: ["A. 0,3", "B. 0,5", "C. 0,6", "D. 0,8"], correct: 2},
    {question: "Bentuk pecahan biasa dari 0,75 adalah …", options: ["A. 1/4", "B. 2/3", "C. 3/4", "D. 4/5"], correct: 2},
    {question: "Bentuk persen dari 1/4 adalah …", options: ["A. 20%", "B. 25%", "C. 40%", "D. 50%"], correct: 1},
    {question: "Bentuk pecahan biasa dari 40% adalah …", options: ["A. 2/5", "B. 4/5", "C. 1/4", "D. 3/5"], correct: 0},
    {question: "Ani punya 3/4 m pita dan dipakai 2/5 m. Sisa pita adalah …", options: ["A. 7/20", "B. 5/20", "C. 11/20", "D. 1/4"], correct: 2},
    {question: "Kue dipotong 12 bagian. Andi makan 5 potong. Pecahannya adalah …", options: ["A. 5/10", "B. 5/12", "C. 7/12", "D. 12/5"], correct: 1},
    {question: "Sisa gula dari 2 1/2 kg yang dipakai 1 3/4 kg adalah …", options: ["A. 3/4 kg", "B. 1/2 kg", "C. 2/3 kg", "D. 1 kg"], correct: 0},
    {question: "Tangki berisi 3/5 air lalu ditambah 1/4. Banyak air sekarang adalah …", options: ["A. 17/20", "B. 4/5", "C. 7/10", "D. 19/20"], correct: 0},
    {question: "Tali 7/8 m dipotong dua sama panjang. Panjang tiap potongan adalah …", options: ["A. 7/16 m", "B. 3/8 m", "C. 1/2 m", "D. 7/4 m"], correct: 0},
    {question: "Nilai dari (2/3 + 1/6) × 3/4 adalah …", options: ["A. 1/2", "B. 5/8", "C. 3/4", "D. 2/3"], correct: 1},
    {question: "Hasil dari 5/9 + 4/9 : 2/3 adalah …", options: ["A. 7/9", "B. 11/9", "C. 5/3", "D. 1"], correct: 1},
    {question: "Bentuk sederhana dari 30/45 adalah …", options: ["A. 2/3", "B. 3/5", "C. 5/7", "D. 4/6"], correct: 0},
    {question: "Hasil dari 2/5 + 3/7 adalah …", options: ["A. 5/12", "B. 29/35", "C. 24/35", "D. 1/2"], correct: 1},
    {question: "Nilai dari 5/8 × 12/15 adalah …", options: ["A. 1/2", "B. 2/3", "C. 3/4", "D. 4/5"], correct: 0},
    {question: "Hasil dari 3 1/3 × 1 1/2 adalah …", options: ["A. 4", "B. 4 1/2", "C. 5", "D. 5 1/2"], correct: 1},
    {question: "Pecahan campuran dari 25/6 adalah …", options: ["A. 4 1/6", "B. 4 1/5", "C. 5 1/6", "D. 3 1/2"], correct: 0},
    {question: "Dibandingkan 2/7 dan 3/8, pecahan yang lebih besar adalah …", options: ["A. 2/7", "B. 3/8", "C. Sama besar", "D. Tidak bisa ditentukan"], correct: 1},
    {question: "Rida punya 5/6 bagian kue dan dimakan 1/3. Sisa kue Rida adalah …", options: ["A. 2/6", "B. 1/2", "C. 4/6", "D. 3/6"], correct: 1},
    {question: "Hasil dari (3/4 − 1/3) : 1/2 adalah …", options: ["A. 5/12", "B. 5/6", "C. 5/4", "D. 2/3"], correct: 2},
    {question: "Bentuk persen dari 7/20 adalah …", options: ["A. 35%", "B. 40%", "C. 45%", "D. 50%"], correct: 0},
    {question: "Nilai dari 1 1/4 + 2 1/2 − 3/4 adalah …", options: ["A. 2 1/2", "B. 3", "C. 3 1/2", "D. 4"], correct: 1}
];

function updateLanes() {
    const spacing = h * 0.11;
    const start = h * 0.60;  // tempatkan di area air (lebih ke bawah)
    laneYs = [];
    for (let i = 0; i < 5; i++) laneYs.push(start + i * spacing);
}
updateLanes();

function createSplash(x, y) {
    for (let i = 0; i < 12; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 3 + Math.random() * 5;
        particles.push({
            x, y, dx: Math.cos(angle) * speed, dy: Math.sin(angle) * speed - 3,
            size: 3 + Math.random() * 4, alpha: 1, decay: 0.03, gravity: 0.3
        });
    }
    sounds.splash.currentTime = 0; safePlay(sounds.splash);
}

function updateParticles() {
    particles = particles.filter(p => {
        p.x += p.dx; p.y += p.dy; p.dy += p.gravity; p.alpha -= p.decay;
        return p.alpha > 0;
    });
}
function drawParticles() {
    particles.forEach(p => {
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = '#87CEEB';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;
}

function createConfetti() {
    sounds.confetti.currentTime = 0; safePlay(sounds.confetti);
    for (let i = 0; i < 60; i++) {
        confettiParticles.push({
            x: w / 2, y: h / 2,
            dx: (Math.random() - 0.5) * 12, dy: -Math.random() * 15 - 5,
            size: 4 + Math.random() * 6, color: `hsl(${Math.random()*360},100%,50%)`,
            alpha: 1, decay: 0.015, gravity: 0.3, rot: 0, rotSpeed: (Math.random()-0.5)*0.2
        });
    }
}
function updateConfetti() {
    confettiParticles = confettiParticles.filter(p => {
        p.x += p.dx; p.y += p.dy; p.dy += p.gravity; p.alpha -= p.decay; p.rot += p.rotSpeed;
        return p.alpha > 0;
    });
}
function drawConfetti() {
    confettiParticles.forEach(p => {
        ctx.save();
        ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.globalAlpha = p.alpha; ctx.fillStyle = p.color;
        ctx.fillRect(-p.size/2, -p.size/2, p.size, p.size);
        ctx.restore();
    });
}

function drawFinish() {
    const fx = w * 0.85;
    // left tower
    ctx.fillStyle = '#8B4513';
    ctx.fillRect(fx - 60, laneYs[0]-120, 20, laneYs[4]-laneYs[0]+220);
    // right tower
    ctx.fillRect(fx + 40, laneYs[0]-120, 20, laneYs[4]-laneYs[0]+220);

    // flag pole and curved flag (big)
    ctx.save();
    ctx.translate(fx, laneYs[0] + (laneYs[4]-laneYs[0])/2);
    ctx.fillStyle = '#FFD700';
    ctx.beginPath();
    ctx.moveTo(0, -70);
    ctx.quadraticCurveTo(80, -40, 0, 0);
    ctx.quadraticCurveTo(80, 40, 0, 70);
    ctx.lineTo(-10,70);
    ctx.quadraticCurveTo(60,40,-10,0);
    ctx.quadraticCurveTo(60,-40,-10,-70);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // pole
    ctx.fillStyle = '#DAA520';
    ctx.fillRect(fx - 4, laneYs[0]-140, 8, laneYs[4]-laneYs[0]+280);
}

function drawWaves() {
    ctx.fillStyle = 'rgba(135, 206, 235, 0.35)';
    ctx.strokeStyle = 'rgba(100, 180, 220, 0.5)';
    ctx.lineWidth = 2;

    const baseY = (laneYs && laneYs.length) ? laneYs[0] + 30 : h * 0.65; // waves sit below the trees, near lanes
    for (let waveIndex = 0; waveIndex < 3; waveIndex++) {
        ctx.beginPath();
        const waveOffset = (time * 60 + waveIndex * 120) % w;
        const amplitude = 14 - waveIndex * 3;
        const frequency = 0.02;

        for (let x = -200; x < w + 200; x += 6) {
            const y = baseY + waveIndex * 18 + Math.sin((x + waveOffset) * frequency) * amplitude;
            if (x === -200) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.lineTo(w + 200, h);
        ctx.lineTo(-200, h);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
    }
}

function drawBoat(b, x, y) {
    const bob = Math.sin(time * 2 + b.animOffset) * 5;
    const boatY = y + bob;
    ctx.globalAlpha = 1;
    // draw boat
    ctx.drawImage(assets.boat, x - 70, boatY - 40, 140, 80);

    // draw paddle (positioned to look like the character is holding it)
    const paddleAngle = Math.sin(time * 6 + b.strokes * 1.5) * 0.8;
    ctx.save();
    // position paddle near the right side of the character
    ctx.translate(x + 5, boatY - 10);
    ctx.rotate(paddleAngle);
    ctx.drawImage(assets.paddle, -10, -30, 80, 18);
    ctx.restore();

    // draw character on top of paddle so it appears holding it
    ctx.drawImage(assets.chars[b.char], x - 35, boatY - 65, 70, 70);
    ctx.globalAlpha = 1;

    if (b.lastPos !== undefined && b.pos > b.lastPos) {
        createSplash(x + 70, boatY + 20);
        b.lastPos = b.pos;
    }
}

function initRace() {
    player.pos = player.strokes = player.miss = 0;
    player.lastPos = 0;
    boats = [player];
    ranks = []; // reset ranks untuk sesi baru agar leaderboard muncul
    const aiNames = ['Budi', 'Siti', 'Andi', 'Rina'];
    const lanes = [0,1,3,4];
    for (let i = 0; i < 4; i++) {
        const lane = lanes.splice(Math.floor(Math.random() * lanes.length), 1)[0];
        boats.push({
            name: aiNames[i], char: Math.floor(Math.random()*5),
            pos: 0, strokes: 0, miss: 0, lane, lastPos: 0, animOffset: Math.random()*Math.PI*2
        });
    }
    player.lane = 2;
    const pool = session === 1 ? allQuestions.slice(0,12) : allQuestions.slice(12,24);
    sessionQuestions = pool.sort(() => Math.random() - 0.5);
    qIndex = 0;
    nextQuestion();
    state = 'ready';
    countdown = 5;  // reset countdown setiap initRace
    // clear lobby UI so question panel doesn't appear under it
    uiLayer.innerHTML = '';
    window.lobbyRendered = false;
}

function nextQuestion() {
    currentQuestion = sessionQuestions[qIndex++];
    if (qIndex >= sessionQuestions.length) qIndex = 0;
}

function drawProlog() {
    ctx.fillStyle = 'rgba(0,0,50,0.8)';
    ctx.fillRect(0,0,w,h);
    ctx.fillStyle = '#FFD700';
    ctx.font = `bold ${Math.min(w*0.08,60)}px Arial`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = '#FFF'; ctx.shadowBlur = 20;
    ctx.fillText('🌊 PERAHU BALAP MATEMATIKA 🌊', w/2, h*0.3);
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'white';
    ctx.font = `bold ${Math.min(w*0.04,32)}px Arial`;
    ctx.fillText('Balaplah perahumu dengan menjawab soal PECAHAN!', w/2, h*0.45);
    ctx.fillText('Jawab BENAR = 1 DAYUNG = Maju lebih cepat!', w/2, h*0.52);
    ctx.fillText('Juara Sesi 1 → Lanjut ke Sesi 2 (lebih sulit)!', w/2, h*0.59);
    ctx.font = `bold ${Math.min(w*0.035,28)}px Arial`;
    ctx.fillStyle = '#90EE90';
    ctx.fillText('Untuk anak SMP yang hebat di matematika! 💪📚🚤', w/2, h*0.7);
}

function drawLobby() {
    const charSize = isSmallScreen ? 80 : 120;
    const charGap = isSmallScreen ? 10 : 15;
    const titleSize = isSmallScreen ? '1.5em' : '2.5em';
    const btnPadding = isSmallScreen ? '10px 15px' : '15px 25px';
    const btnFontSize = isSmallScreen ? '0.9em' : '1.2em';
    const startBtnPadding = isSmallScreen ? '15px 30px' : '20px 50px';
    const startBtnFontSize = isSmallScreen ? '1.3em' : '2em';
    
    uiLayer.innerHTML = `
        <div style="position:absolute;top:3%;left:50%;transform:translateX(-50%);color:white;font-size:${titleSize};font-weight:bold;text-shadow:2px 2px 6px black;text-align:center;">
            PILIH KARAKTER
        </div>
        <div style="position:absolute;top:10%;left:50%;transform:translateX(-50%);background:transparent;padding:${isSmallScreen ? '10px' : '20px'};border-radius:15px;box-shadow:0 10px 30px rgba(0,0,0,0.15);width:95%;max-width:900px;">
            <div style="display:flex;gap:${charGap}px;flex-wrap:wrap;justify-content:center;">
                ${assets.chars.map((img,i) => `
                    <img data-char="${i}" src="${img.src}" width="${charSize}" height="${charSize}"
                         style="border:${player.char===i?'6px solid gold':'3px solid #DAA520'};border-radius:10px;cursor:pointer;transition:transform 0.2s;touch-action:manipulation;" class="char-btn">
                `).join('')}
            </div>
        </div>

        <div style="position:absolute;top:${isSmallScreen ? '45%' : '38%'};left:50%;transform:translateX(-50%);color:white;font-size:${titleSize};font-weight:bold;text-shadow:2px 2px 6px black;text-align:center;">
            PILIH PERAHU
        </div>
        <div style="position:absolute;top:${isSmallScreen ? '52%' : '45%'};left:50%;transform:translateX(-50%);background:transparent;padding:${isSmallScreen ? '10px' : '20px'};border-radius:15px;box-shadow:0 10px 30px rgba(0,0,0,0.15);width:95%;max-width:900px;">
            <div style="display:flex;gap:${isSmallScreen ? '8px' : '15px'};flex-wrap:wrap;justify-content:center;">
                ${['⛵ Cepat', '🚤 Jet Ski', '🛶 Kano', '⛴️ Kapal', '🏎️ Hydro'].map((name,i) => `
                    <button data-boat="${i}" style="padding:${btnPadding};font-size:${btnFontSize};background:${player.boat===i?'#FFD700':'white'};color:black;border:3px solid #DAA520;border-radius:10px;cursor:pointer;font-weight:bold;transition:all 0.2s;touch-action:manipulation;min-width:${isSmallScreen ? '60px' : '100px'};" class="boat-btn">
                        ${name}
                    </button>
                `).join('')}
            </div>
        </div>

        <button id="startBtn" style="position:absolute;bottom:5%;left:50%;transform:translateX(-50%);padding:${startBtnPadding};font-size:${startBtnFontSize};background:#228B22;color:white;border:none;border-radius:20px;cursor:pointer;box-shadow:0 10px 20px rgba(0,0,0,0.4);font-weight:bold;transition:transform 0.2s;touch-action:manipulation;min-width:min(80vw, 300px);">
            MULAI BERMAIN!
        </button>
    `;
}

function drawReady() {
    ctx.fillStyle = 'rgba(0,0,0,0.8)'; ctx.fillRect(0,0,w,h);
    ctx.fillStyle = '#FFD700';
    ctx.font = `bold ${w*0.2}px Arial`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(countdown > 0 ? countdown : 'GO!', w/2, h/2);
}

function drawQuestion() {
    const panelW = Math.min(w*0.85, 680);
    const panelH = isSmallScreen ? Math.min(h*0.26, 240) : Math.min(h*0.22, 220);
    const px = (w - panelW)/2;
    const py = Math.max(15, h * 0.06);

    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.fillRect(px, py, panelW, panelH);
    ctx.strokeStyle = '#DAA520'; 
    ctx.lineWidth = Math.max(4, w*0.008); 
    ctx.strokeRect(px, py, panelW, panelH);

    ctx.fillStyle = '#333'; 
    const questionFontSize = Math.max(14, Math.min(20, w*0.04));
    ctx.font = `bold ${questionFontSize}px Arial`; 
    ctx.textAlign = 'center';
    const lines = wrapText(currentQuestion.question, panelW*0.9);
    lines.forEach((line,i) => ctx.fillText(line, w/2, py + 30 + i*Math.max(25, h*0.03)));

    const cols = w > 600 ? 2 : 1;
    const btnW = (panelW - 60)/cols;
    const btnH = Math.max(40, Math.min(60, panelH * 0.2));
    const btnFontSize = Math.max(14, Math.min(20, w*0.035));
    
    currentQuestion.options.forEach((opt,i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const bx = px + 20 + col*(btnW + 20);
        const by = py + panelH - 105 + row*(btnH + 12);
        ctx.fillStyle = '#FFD700';
        ctx.fillRect(bx, by, btnW, btnH);
        ctx.strokeStyle = '#DAA520'; 
        ctx.lineWidth = Math.max(3, w*0.006);
        ctx.strokeRect(bx, by, btnW, btnH);
        ctx.fillStyle = 'black'; 
        ctx.font = `bold ${btnFontSize}px Arial`;
        ctx.textBaseline = 'middle'; 
        ctx.fillText(opt, bx + btnW/2, by + btnH/2);
    });
}

function wrapText(text, maxW) {
    const words = text.split(' ');
    const lines = [];
    let line = '';
    words.forEach(word => {
        const test = line + word + ' ';
        if (ctx.measureText(test).width > maxW) {
            lines.push(line.trim());
            line = word + ' ';
        } else line = test;
        });
    lines.push(line.trim());
    return lines;
}

function drawRanking() {
    ctx.fillStyle = 'rgba(0,0,0,0.9)'; ctx.fillRect(0,0,w,h);

    ctx.fillStyle = '#FFD700';
    ctx.font = `bold ${Math.min(w*0.05, 40)}px Arial`;
    ctx.textAlign = 'center';
    ctx.shadowColor = '#FFF'; ctx.shadowBlur = 20;
    ctx.fillText('🏆 LEADERBOARD SESI ' + session + ' 🏆', w/2, Math.min(55, h*0.12));
    ctx.shadowBlur = 0;

    const startY = Math.min(110, h*0.18);
    const rowH = Math.max(isSmallScreen ? h*0.1 : h*0.08, isSmallScreen ? 65 : 75);
    const cardW = Math.min(w*0.92, 920);
    const cardX = (w - cardW)/2;

    ranks.forEach((b, idx) => {
        const y = startY + idx * rowH;
        const rank = idx + 1;
        let cardColor = 'rgba(255,255,255,0.95)';
        if (rank === 1) cardColor = 'rgba(255,215,0,0.95)';
        else if (rank === 2) cardColor = 'rgba(192,192,192,0.95)';
        else if (rank === 3) cardColor = 'rgba(205,127,50,0.95)';

        ctx.fillStyle = cardColor;
        ctx.fillRect(cardX, y, cardW, rowH - 8);
        ctx.strokeStyle = rank === 1 ? '#FFA500' : '#DAA520';
        ctx.lineWidth = Math.max(3, w*0.005); 
        ctx.strokeRect(cardX, y, cardW, rowH - 8);

        const icon = rank === 1 ? '🏆' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `#${rank}`;
        const iconSize = Math.max(24, rowH*0.4);
        ctx.font = `bold ${iconSize}px Arial`;
        ctx.fillStyle = rank === 1 ? '#B8860B' : '#333';
        ctx.textAlign = 'center';
        const iconX = isSmallScreen ? cardX + 30 : cardX + 50;
        ctx.fillText(icon, iconX, y + rowH/2);

        const isPlayer = b === player;
        const nameSize = Math.max(14, rowH*0.3);
        const statsSize = Math.max(12, rowH*0.2);
        ctx.font = isPlayer ? `bold ${nameSize}px Arial` : `bold ${nameSize}px Arial`;
        ctx.fillStyle = isPlayer ? '#FF4500' : '#333';
        ctx.textAlign = 'left';
        const nameX = isSmallScreen ? cardX + 65 : cardX + 120;
        ctx.fillText(b.name.toUpperCase(), nameX, y + rowH*0.35);

        ctx.font = `${statsSize}px Arial`;
        ctx.fillStyle = '#333';
        ctx.fillText(`✅ ${b.strokes}`, nameX, y + rowH*0.6);
        ctx.fillText(`❌ ${b.miss}`, nameX + (isSmallScreen ? cardW*0.25 : cardW*0.25), y + rowH*0.6);

        if (isPlayer) {
            ctx.fillStyle = '#FF0000';
            ctx.font = `italic bold ${statsSize}px Arial`;
            ctx.textAlign = 'right';
            ctx.fillText('KAMU →', cardX + cardW - 15, y + rowH/2);
        }
    });

    if (ranks[0] === player && !congratsShown) {
        congratsShown = true;
        if (!confettiLaunched) { createConfetti(); confettiLaunched = true; }
    }
    
    if (ranks[0] === player && congratsShown) {
        // Rotate quote setiap 3 detik
        if (quoteStartTime === 0) quoteStartTime = time;
        const elapsedTime = time - quoteStartTime;
        if (elapsedTime > quoteDisplayTime) {
            quoteIndex = (quoteIndex + 1) % motivasiQuotes.length;
            quoteStartTime = time;
        }
        
        ctx.fillStyle = 'rgba(0,0,0,0.85)';
        const quoteBoxY = h*0.65;
        const quoteBoxH = h*0.22;
        ctx.fillRect(w*0.05, quoteBoxY, w*0.9, quoteBoxH);
        ctx.strokeStyle = '#FFD700'; 
        ctx.lineWidth = Math.max(4, w*0.006); 
        ctx.strokeRect(w*0.05, quoteBoxY, w*0.9, quoteBoxH);
        ctx.fillStyle = '#FFD700';
        const titleSize = Math.min(w*0.045, 36);
        ctx.font = `bold ${titleSize}px Arial`;
        ctx.textAlign = 'center';
        ctx.fillText('🎉 SELAMAT! KAMU JUARA 1! 🎉', w/2, quoteBoxY + h*0.08);
        ctx.fillStyle = '#FFFFFF';
        const quoteSize = Math.min(w*0.03, 22);
        ctx.font = `bold ${quoteSize}px Arial`;
        const quoteLines = wrapText(motivasiQuotes[quoteIndex], w*0.85);
        quoteLines.forEach((line, i) => ctx.fillText(line, w/2, quoteBoxY + h*0.15 + i*h*0.04));
    }

    const btnW = Math.min(w*0.35, 200);
    const btnH = Math.max(isSmallScreen ? h*0.065 : h*0.07, isSmallScreen ? 45 : 50);
    const btnY = h*0.92;
    const btnFontSize = Math.min(w*0.035, 20);
    
    // MAIN LAGI button
    const isBothBtns = session === 1 && ranks[0] === player;
    const btn1X = (w - (isBothBtns ? btnW*2.1 : btnW))/2;
    ctx.fillStyle = '#FF4500'; 
    ctx.fillRect(btn1X, btnY, btnW, btnH);
    ctx.strokeStyle = '#FFFFFF'; 
    ctx.lineWidth = Math.max(3, w*0.004); 
    ctx.strokeRect(btn1X, btnY, btnW, btnH);
    ctx.fillStyle = 'white'; 
    ctx.font = `bold ${btnFontSize}px Arial`; 
    ctx.textAlign = 'center'; 
    ctx.textBaseline = 'middle';
    ctx.fillText('MAIN LAGI', btn1X + btnW/2, btnY + btnH/2);

    if (isBothBtns) {
        const btn2X = btn1X + btnW + 15;
        ctx.fillStyle = '#228B22'; 
        ctx.fillRect(btn2X, btnY, btnW, btnH);
        ctx.strokeStyle = '#90EE90'; 
        ctx.lineWidth = Math.max(3, w*0.004); 
        ctx.strokeRect(btn2X, btnY, btnW, btnH);
        ctx.fillStyle = 'white';
        ctx.fillText('SESI 2 🚀', btn2X + btnW/2, btnY + btnH/2);
    }
}

function updateAI() {
    boats.slice(1).forEach(b => {
        b.animOffset += 0.02;
        if (Math.random() < 0.015 + (session-1)*0.005) {  // Perlambat dari 0.03
            const correctProb = 0.7 - (session-1)*0.15;
            if (Math.random() < correctProb) {
                b.pos = Math.min(finishPos, b.pos + stepSize);
                b.strokes++;
                sounds.paddle.currentTime = 0; safePlay(sounds.paddle);
            } else b.miss++;
        }
    });
}

canvas.addEventListener('click', (e) => {
    if (state === 'race' && currentQuestion) {
        const rect = canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const panelW = Math.min(w*0.8, 640);
        const panelH = Math.min(h*0.22, 220);
        const px = (w - panelW)/2;
        const py = Math.max(20, h * 0.08);
        const cols = w > 600 ? 2 : 1;
        const btnW = (panelW - 60)/cols;
        const btnH = Math.max(42, Math.min(55, panelH * 0.22));
        currentQuestion.options.forEach((opt,i) => {
            const col = i % cols;
            const row = Math.floor(i / cols);
            const bx = px + 20 + col*(btnW + 20);
            const by = py + panelH - 110 + row*(btnH + 15);
            if (x > bx && x < bx + btnW && y > by && y < by + btnH) {
                if (i === currentQuestion.correct) {
                    player.pos = Math.min(finishPos, player.pos + stepSize);
                    player.strokes++;
                    createSplash(player.pos / finishPos * (w*0.85 - 160) + 150, laneYs[2] + 20);
                } else {
                    player.miss++;
                    sounds.wrong.currentTime = 0; safePlay(sounds.wrong);
                }
                nextQuestion();
            }
        });
    } else if (state === 'ranking') {
        const btnW = Math.min(w*0.35, 220); const btnH = Math.max(h*0.07, 50); const btnY = h*0.92;
        const rect = canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        if (y > btnY && y < btnY + btnH) {
            const btn1X = (w - (session === 1 && ranks[0] === player ? btnW*2.2 : btnW))/2;
            // MAIN LAGI button
            if (x > btn1X && x < btn1X + btnW) {
                state = 'prolog'; prologTime = 0; ranks = []; confettiParticles = [];
                congratsShown = false; confettiLaunched = false;
                quoteIndex = 0; quoteStartTime = 0; // reset quote rotation
                session = 1; // reset to sesi 1
            }
            // LANJUT SESI 2 button
            else if (session === 1 && ranks[0] === player) {
                const btn2X = btn1X + btnW + 20;
                if (x > btn2X && x < btn2X + btnW) {
                    session = 2;
                    congratsShown = false; confettiLaunched = false;
                    quoteIndex = 0; quoteStartTime = 0; // reset quote rotation
                    initRace();
                }
            }
            // If sesi 2 is done, only MAIN LAGI appears (return to prolog)
        }
    }
});

nameInput.addEventListener('change', () => {
    player.name = nameInput.value.trim() || 'Pemain';
    nameInput.style.display = 'none';
    state = 'lobby';
    window.lobbyRendered = false;
});

// Global event delegation untuk lobby interaksi yang persistent
document.addEventListener('click', (e) => {
    if (state !== 'lobby') return;
    
    const target = e.target;
    if (!target) return;
    
    // Pilih karakter
    if (target.classList.contains('char-btn') || target.dataset.char) {
        player.char = parseInt(target.dataset.char);
        safePlay(sounds.paddle);
        window.lobbyRendered = false;
        return;
    }
    
    // Pilih perahu
    if (target.classList.contains('boat-btn') || target.dataset.boat !== undefined) {
        player.boat = parseInt(target.dataset.boat);
        safePlay(sounds.paddle);
        window.lobbyRendered = false;
        return;
    }
    
    // Klik tombol mulai - MULAI RACE!
    if (target.id === 'startBtn') {
        initRace();
        return;
    }
}, true);

function animate() {
    ctx.clearRect(0,0,w,h);
    time += 0.016;

    ctx.drawImage(assets.bg, 0, 0, w, h);

    if (state === 'race' || state === 'ready') {
        // Draw wave animation
        drawWaves();
        
        // draw finish area (flag + towers)
        drawFinish();

        boats.forEach(b => {
            const x = 80 + (b.pos / finishPos) * (w*0.85 - 160);
            drawBoat(b, x, laneYs[b.lane]);
        });

        if (state === 'race') {
                updateAI();
                drawQuestion();
                if (boats.some(b => b.pos >= finishPos) && ranks.length === 0) {
                    ranks = boats.slice().sort((a,b) => b.pos - a.pos || b.strokes - a.strokes);
                    sounds.cheer.currentTime = 0; safePlay(sounds.cheer);
                    // clean UI overlay so ranking canvas click works
                    uiLayer.innerHTML = '';
                    confettiLaunched = false;
                    state = 'ranking';
                }
        }
        if (state === 'ready' && time % 1 < 0.016) {
            countdown--;
            if (countdown < 0) state = 'race';
        }
    }

    if (state === 'ready') drawReady();
    if (state === 'prolog') {
        prologTime += 0.02;
        drawProlog();
        if (prologTime > 3) { nameInput.style.display = 'block'; nameInput.focus(); state = 'inputname'; }
    }
    if (state === 'lobby' && !window.lobbyRendered) {
        drawLobby();
        window.lobbyRendered = true;
    }
    if (state === 'ranking') drawRanking();

    updateParticles(); drawParticles();
    updateConfetti(); drawConfetti();

    requestAnimationFrame(animate);
}

// Start animation and audio handling after the page fully loads
window.addEventListener('load', () => {
    updateLanes();
    startAudioOnGesture();
    animate();
});