const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const nameInput = document.getElementById('nameInput');
const uiLayer = document.getElementById('uiLayer');
let w = canvas.width = window.innerWidth;
let h = canvas.height = window.innerHeight;
let time = 0;

window.addEventListener('resize', () => {
    w = canvas.width = window.innerWidth;
    h = canvas.height = window.innerHeight;
    updateLanes();
});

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
assets.bg.src = 'assets/img/background.jpg';
assets.boat.src = 'assets/img/boat.png';
assets.paddle.src = 'assets/img/paddle.png';

// Assign src untuk karakter
assets.chars[0].src = 'assets/img/seal.png';
assets.chars[1].src = 'assets/img/walrus.png';
assets.chars[2].src = 'assets/img/otter.png';
assets.chars[3].src = 'assets/img/octopus.png';
assets.chars[4].src = 'assets/img/penguin.png';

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
let player = { name: '', char: 0, pos: 0, strokes: 0, miss: 0, lane: 2, animOffset: 0 };
let boats = [];
let currentQuestion = null;
let sessionQuestions = [];
let qIndex = 0;
let finishPos = 100;
let stepSize = 4.5;
let laneYs = [];
let particles = [];
let confettiParticles = [];
let ranks = [];
let countdown = 3;
let prologTime = 0;

const motivasiQuotes = [
    "Wow! Kamu juara pecahan! Terus semangat belajar ya! 💪",
    "Pintar sekali! Pecahan sudah kamu kuasai. Anak SMP hebat! 🌟",
    "Perahu kamu tercepat! Matematika itu seru kan? 😄",
    "Selamat! Keren banget jawab soal pecahan! 👍",
    "Kamu nomor satu! Bangga sama kemampuanmu! 🔥"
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
    {question: "Hasil dari 5/9 + 4/9 : 2/3 adalah …", options: ["A. 7/9", "B. 11/9", "C. 5/3", "D. 1"], correct: 1}
];

function updateLanes() {
    const spacing = h * 0.13;
    const start = h * 0.22;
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

function drawBoat(b, x, y) {
    const bob = Math.sin(time * 2 + b.animOffset) * 5;
    const boatY = y + bob;
    ctx.drawImage(assets.boat, x - 70, boatY - 40, 140, 80);
    ctx.drawImage(assets.chars[b.char], x - 35, boatY - 65, 70, 70);

    const paddleAngle = Math.sin(time * 6 + b.strokes * 1.5) * 0.7;
    ctx.save(); ctx.translate(x - 30, boatY);
    ctx.rotate(paddleAngle); ctx.drawImage(assets.paddle, -20, 20, 40, 80);
    ctx.restore();

    if (b.lastPos !== undefined && b.pos > b.lastPos) {
        createSplash(x + 70, boatY + 20);
        b.lastPos = b.pos;
    }
}

function initRace() {
    player.pos = player.strokes = player.miss = 0;
    player.lastPos = 0;
    boats = [player];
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
    const pool = session === 1 ? allQuestions.slice(0,12) : allQuestions.slice(12);
    sessionQuestions = pool.sort(() => Math.random() - 0.5);
    qIndex = 0;
    nextQuestion();
    state = 'ready';
    countdown = 3;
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
    uiLayer.innerHTML = `
        <div style="position:absolute;top:5%;left:50%;transform:translateX(-50%);color:white;font-size:3em;font-weight:bold;text-shadow:3px 3px 10px black;">
            PILIH KARAKTER
        </div>
        <div style="position:absolute;top:15%;left:50%;transform:translateX(-50%);background:white;padding:20px;border-radius:20px;box-shadow:0 10px 30px rgba(0,0,0,0.5);">
            <div style="display:flex;gap:20px;flex-wrap:wrap;justify-content:center;">
                ${assets.chars.map((img,i) => `
                    <img src="${img.src}" width="140" height="140" onclick="player.char=${i};sounds.paddle.currentTime=0;sounds.paddle.play();"
                         style="border:${player.char===i?'8px solid gold':'4px solid #DAA520'};border-radius:20px;cursor:pointer;">
                `).join('')}
            </div>
        </div>
        <button onclick="nameInput.style.display='block';nameInput.focus();" style="position:absolute;bottom:10%;left:50%;transform:translateX(-50%);padding:20px 50px;font-size:2em;background:#228B22;color:white;border:none;border-radius:25px;cursor:pointer;box-shadow:0 10px 20px rgba(0,0,0,0.4);">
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
    const panelW = Math.min(w*0.9, 700);
    const panelH = Math.min(h*0.35, 280);
    const px = (w - panelW)/2;
    const py = h - panelH - 20;

    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.fillRect(px, py, panelW, panelH);
    ctx.strokeStyle = '#DAA520'; ctx.lineWidth = 6; ctx.strokeRect(px, py, panelW, panelH);

    ctx.fillStyle = '#333'; ctx.font = 'bold 24px Arial'; ctx.textAlign = 'center';
    wrapText(currentQuestion.question, panelW*0.9).forEach((line,i) => ctx.fillText(line, w/2, py + 40 + i*35));

    const cols = w > 600 ? 2 : 1;
    const btnW = (panelW - 60)/cols;
    const btnH = 55;
    currentQuestion.options.forEach((opt,i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const bx = px + 20 + col*(btnW + 20);
        const by = py + panelH - 110 + row*(btnH + 15);
        ctx.fillStyle = '#FFD700';
        ctx.fillRect(bx, by, btnW, btnH);
        ctx.strokeStyle = '#DAA520'; ctx.lineWidth = 4; ctx.strokeRect(bx, by, btnW, btnH);
        ctx.fillStyle = 'black'; ctx.font = 'bold 22px Arial';
        ctx.textBaseline = 'middle'; ctx.fillText(opt, bx + btnW/2, by + btnH/2);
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
    ctx.font = `bold ${Math.min(w*0.08,60)}px Arial`;
    ctx.textAlign = 'center';
    ctx.shadowColor = '#FFF'; ctx.shadowBlur = 20;
    ctx.fillText('🏆 LEADERBOARD SESI ' + session + ' 🏆', w/2, h*0.1);
    ctx.shadowBlur = 0;

    const startY = h*0.22;
    const rowH = h*0.12;
    const cardW = w*0.85;
    const cardX = (w - cardW)/2;

    ranks.forEach((b, idx) => {
        const y = startY + idx * rowH;
        const rank = idx + 1;
        let cardColor = 'rgba(255,255,255,0.95)';
        if (rank === 1) cardColor = 'rgba(255,215,0,0.95)';
        else if (rank === 2) cardColor = 'rgba(192,192,192,0.95)';
        else if (rank === 3) cardColor = 'rgba(205,127,50,0.95)';

        ctx.fillStyle = cardColor;
        ctx.fillRect(cardX, y, cardW, rowH - 10);
        ctx.strokeStyle = rank === 1 ? '#FFA500' : '#DAA520';
        ctx.lineWidth = 5; ctx.strokeRect(cardX, y, cardW, rowH - 10);

        const icon = rank === 1 ? '🏆' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `#${rank}`;
        ctx.font = `bold ${rowH*0.5}px Arial`;
        ctx.fillStyle = rank === 1 ? '#B8860B' : '#333';
        ctx.fillText(icon, cardX + 50, y + rowH/2);

        const isPlayer = b === player;
        ctx.font = isPlayer ? `bold ${rowH*0.45}px Arial` : `bold ${rowH*0.4}px Arial`;
        ctx.fillStyle = isPlayer ? '#FF4500' : '#333';
        ctx.textAlign = 'left';
        ctx.fillText(b.name.toUpperCase(), cardX + 120, y + rowH*0.35);

        ctx.font = `${rowH*0.28}px Arial`;
        ctx.fillStyle = '#333';
        ctx.fillText(`Benar: ${b.strokes} ✅`, cardX + 120, y + rowH*0.65);
        ctx.fillText(`Salah: ${b.miss} ❌`, cardX + 120, y + rowH*0.9);

        if (isPlayer) {
            ctx.fillStyle = '#FF0000';
            ctx.font = `italic bold ${rowH*0.3}px Arial`;
            ctx.fillText('← KAMU', cardX + cardW - 150, y + rowH/2);
        }
    });

    if (ranks[0] === player) {
        createConfetti();
        ctx.fillStyle = 'rgba(0,0,0,0.8)';
        ctx.fillRect(w*0.1, h*0.75, w*0.8, h*0.15);
        ctx.strokeStyle = '#FFD700'; ctx.lineWidth = 6; ctx.strokeRect(w*0.1, h*0.75, w*0.8, h*0.15);
        ctx.fillStyle = '#FFD700';
        ctx.font = `bold ${Math.min(w*0.06,40)}px Arial`;
        ctx.textAlign = 'center';
        ctx.fillText('SELAMAT! KAMU JUARA 1! 🎉', w/2, h*0.8);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `bold ${Math.min(w*0.045,30)}px Arial`;
        ctx.fillText(motivasiQuotes[Math.floor(Math.random()*motivasiQuotes.length)], w/2, h*0.86);
    }

    const btnW = w*0.35; const btnH = h*0.08; const btnY = h*0.92;
    ctx.fillStyle = '#FF4500'; ctx.fillRect((w-btnW*1.2)/2, btnY, btnW, btnH);
    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 4; ctx.strokeRect((w-btnW*1.2)/2, btnY, btnW, btnH);
    ctx.fillStyle = 'white'; ctx.font = `bold 32px Arial`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('MAIN LAGI', w/2, btnY + btnH/2);

    if (session === 1 && ranks[0] === player) {
        ctx.fillStyle = '#228B22'; ctx.fillRect((w+btnW*0.2)/2, btnY, btnW, btnH);
        ctx.strokeStyle = '#90EE90'; ctx.lineWidth = 4; ctx.strokeRect((w+btnW*0.2)/2, btnY, btnW, btnH);
        ctx.fillStyle = 'white';
        ctx.fillText('LANJUT SESI 2 🚀', w/2 + btnW*0.6, btnY + btnH/2);
    }
}

function updateAI() {
    boats.slice(1).forEach(b => {
        b.animOffset += 0.02;
        if (Math.random() < 0.03 + (session-1)*0.01) {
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
        const panelW = Math.min(w*0.9, 700);
        const panelH = Math.min(h*0.35, 280);
        const px = (w - panelW)/2;
        const py = h - panelH - 20;
        const cols = w > 600 ? 2 : 1;
        const btnW = (panelW - 60)/cols;
        const btnH = 55;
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
        const btnW = w*0.35; const btnH = h*0.08; const btnY = h*0.92;
        const rect = canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        if (y > btnY && y < btnY + btnH) {
            if (x > (w-btnW*1.2)/2 && x < (w-btnW*1.2)/2 + btnW) {
                state = 'prolog'; prologTime = 0; ranks = []; confettiParticles = [];
            } else if (session === 1 && ranks[0] === player && x > (w+btnW*0.2)/2 && x < (w+btnW*0.2)/2 + btnW) {
                session = 2; initRace();
            }
        }
    }
});

nameInput.addEventListener('change', () => {
    player.name = nameInput.value.trim() || 'Pemain';
    nameInput.style.display = 'none';
    state = 'lobby';
});

function animate() {
    ctx.clearRect(0,0,w,h);
    time += 0.016;

    ctx.drawImage(assets.bg, 0, 0, w, h);

    if (state === 'race' || state === 'ready') {
        ctx.fillStyle = '#FFD700';
        ctx.fillRect(w*0.85 - 15, laneYs[0]-60, 30, laneYs[4]-laneYs[0]+120);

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
    if (state === 'lobby') drawLobby();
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