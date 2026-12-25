// =====================================================
// TẾT 2027 - LỄ HỘI MAY MẮN
// APP.JS - COMPLETE VERSION
// SUPABASE AUTH + 8 GAMES + REWARDS + HISTORY + ADMIN
// =====================================================

// =====================================================
// 1. SUPABASE CONFIGURATION
// =====================================================

const db = window.supabase.createClient(
    CONFIG.SUPABASE_URL,
    CONFIG.SUPABASE_ANON_KEY
);

// =====================================================
// 2. GLOBAL VARIABLES
// =====================================================

let currentUser = null;
let currentRole = "user";
let authMode = "login";
let selectedGame = null;
let selectedChoice = null;
let drawing = false;
let ignoreAuthEvents = false;
let bonusBalances = {
    wheel: 0,
    box: 0
};

let useBonusForNextPlay = false;

// ============================================
// 24 Ô VÒNG QUAY MAY MẮN
// ============================================

let wheelRotation = 0;

const wheelSegments = [
    { code: "p1", label: "1.000đ" },
    { code: "p2", label: "5.000đ" },
    { code: "wheel_plus_1", label: "+1 LƯỢT" },
    { code: "p3", label: "10.000đ" },
    { code: "p4", label: "20.000đ" },
    { code: "wheel_double", label: "X2 TIỀN" },
    { code: "p5", label: "50.000đ" },
    { code: "p6", label: "100.000đ" },
    { code: "wheel_plus_2", label: "+2 LƯỢT" },
    { code: "p7", label: "200.000đ" },
    { code: "p8", label: "May mắn" },
    { code: "wheel_lucky_wish", label: "+1 LƯỢT + CHÚC TẾT" },
    { code: "p9", label: "500.000đ" },
    { code: "p2", label: "5.000đ" },
    { code: "p3", label: "10.000đ" },
    { code: "wheel_plus_1", label: "+1 LƯỢT" },
    { code: "p4", label: "20.000đ" },
    { code: "p5", label: "50.000đ" },
    { code: "wheel_double", label: "X2 TIỀN" },
    { code: "p6", label: "100.000đ" },
    { code: "wheel_plus_2", label: "+2 LƯỢT" },
    { code: "p7", label: "200.000đ" },
    { code: "wheel_lucky_wish", label: "+1 LƯỢT + CHÚC TẾT" },
    { code: "p9", label: "500.000đ" }
];

function renderWheelSegments() {
    const wheel = document.getElementById("wheel");
    if (!wheel) return;

    const colors = [
        "#a90020", "#e5a52d", "#780014", "#f5d36b"
    ];

    const angle = 360 / wheelSegments.length;

    const gradient = wheelSegments.map((item, index) => {
        const start = index * angle;
        const end = (index + 1) * angle;
        return `${colors[index % colors.length]} ${start}deg ${end}deg`;
    }).join(", ");

    wheel.style.background = `conic-gradient(${gradient})`;

    const labels = wheelSegments.map((item, index) => `
        <div class="wheel-label"
             style="--angle:${index * angle + angle / 2}deg">
            ${item.label}
        </div>
    `).join("");

    wheel.insertAdjacentHTML("beforeend", labels);
}

async function spinWheelToResult(result) {
    const wheel = document.getElementById("wheel");
    if (!wheel) return;

    const matchingIndexes = wheelSegments
        .map((item, index) =>
            item.code === result.prize_code ? index : -1
        )
        .filter(index => index !== -1);

    if (!matchingIndexes.length) {
        throw new Error(
            "Không tìm thấy phần thưởng trên vòng quay: " +
            result.prize_code
        );
    }

    const selectedIndex = matchingIndexes[
        Math.floor(Math.random() * matchingIndexes.length)
    ];

    const sectorAngle = 360 / wheelSegments.length;
    const centerAngle = selectedIndex * sectorAngle + sectorAngle / 2;

    const currentAngle = ((wheelRotation % 360) + 360) % 360;

    const targetOffset =
        (360 - centerAngle - currentAngle + 360) % 360;

    wheelRotation += 360 * 6 + targetOffset;

    wheel.style.transition =
        "transform 5.5s cubic-bezier(.12,.75,.12,1)";

    wheel.style.transform = `rotate(${wheelRotation}deg)`;

    await new Promise(resolve => setTimeout(resolve, 5600));
}


// =====================================================
// 3. GAME DATA
// =====================================================

const games = [
    {
        id: "wheel",
        icon: "🎡",
        name: "Vòng quay may mắn",
        description: "Quay vòng tròn nhận tài lộc."
    },
    {
        id: "box",
        icon: "🎁",
        name: "Hộp quà bí mật",
        description: "Chọn một hộp quà bất ngờ."
    },
    {
        id: "scratch",
        icon: "🎫",
        name: "Thẻ cào may mắn",
        description: "Cào thẻ khám phá phần thưởng."
    },
    {
        id: "dice",
        icon: "🎲",
        name: "Xúc xắc tài lộc",
        description: "Tung xúc xắc thử vận may."
    },
    {
        id: "envelope",
        icon: "🧧",
        name: "Chọn bao lì xì",
        description: "Chọn một bao lì xì đầu xuân."
    },
    {
        id: "number",
        icon: "🔢",
        name: "Con số may mắn",
        description: "Chọn con số tài lộc của bạn."
    },
    {
        id: "slot",
        icon: "🎰",
        name: "Máy quay tài lộc",
        description: "Quay ba biểu tượng may mắn."
    },
    {
        id: "tree",
        icon: "🌳",
        name: "Cây tài lộc",
        description: "Chọn nhánh cây hái lộc."
    }
];

const gameChoices = {
    box: ["🎁", "🎁", "🎁", "🎁", "🎁", "🎁"],
    scratch: Array.from({ length: 24 }, () => "🎫"),
    envelope: ["🧧", "🧧", "🧧", "🧧", "🧧", "🧧"],envelope: Array.from({ length: 24 }, (_, index) => `

    <span class="lixi-mini">

        <span class="lixi-mini-seal">
            福
        </span>

        <span class="lixi-mini-flower">
            ✿
        </span>

    </span>

    <span class="choice-label">
        Lì xì ${String(index + 1).padStart(2, "0")}
    </span>

`),
    number: Array.from(
    { length: 27 },
    (_, index) => `
        <span class="lucky-number">
            ${index + 1}
        </span>
    `
),
    tree: ["🌸", "🌸", "🌸", "🌸", "🌸"]
};

const gameNames = Object.fromEntries(
    games.map(game => [game.id, game.name])
);

// =====================================================
// 4. UTILITIES
// =====================================================

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

function money(value) {
    return Number(value || 0).toLocaleString("vi-VN") + "đ";
}

function formatDate(value) {
    return new Date(value).toLocaleString("vi-VN");
}

function notify(message) {
    const toast = document.getElementById("toast");

    if (!toast) return;

    toast.textContent = message;
    toast.classList.add("show");

    setTimeout(() => {
        toast.classList.remove("show");
    }, 3000);
}



// =====================================================
// 5. AUTHENTICATION
// =====================================================

function switchAuth(mode) {
    authMode = mode;

    const loginTab = document.getElementById("loginTab");
    const registerTab = document.getElementById("registerTab");
    const title = document.getElementById("authTitle");
    const button = document.getElementById("authSubmit");
    const passwordInput = document.getElementById("password");

    if (loginTab) {
        loginTab.classList.toggle("selected", mode === "login");
    }

    if (registerTab) {
        registerTab.classList.toggle("selected", mode === "register");
    }

    if (title) {
        title.textContent = mode === "login"
            ? "Chào mừng bạn!"
            : "Tạo tài khoản mới";
    }

    if (button) {
        button.textContent = mode === "login"
            ? "ĐĂNG NHẬP"
            : "ĐĂNG KÝ";
    }

    if (passwordInput) {
        passwordInput.autocomplete = mode === "login"
            ? "current-password"
            : "new-password";

        passwordInput.placeholder = mode === "login"
            ? "Nhập mật khẩu"
            : "Ít nhất 6 ký tự";
    }

    const message = document.getElementById("authMessage");

    if (message) {
        message.textContent = "";
    }
}

// ĐĂNG KÝ VÀ ĐĂNG NHẬP

document.getElementById("authForm").addEventListener(
    "submit",
    async function(event) {
        event.preventDefault();

        const form = document.getElementById("authForm");
        const emailInput = document.getElementById("email");
        const passwordInput = document.getElementById("password");
        const button = document.getElementById("authSubmit");
        const message = document.getElementById("authMessage");

        const email = emailInput.value.trim();
        const password = passwordInput.value;
        const mode = authMode;

        if (!email || !password) {
            message.textContent =
                "Vui lòng nhập đầy đủ email và mật khẩu.";
            return;
        }

        if (mode === "register" && password.length < 6) {
            message.textContent =
                "Mật khẩu phải có ít nhất 6 ký tự.";
            return;
        }

        button.disabled = true;
        button.textContent = "ĐANG XỬ LÝ...";
        message.textContent = "";

        try {
            if (mode === "register") {
                ignoreAuthEvents = true;

                const { data, error } = await db.auth.signUp({
                    email,
                    password
                });

                if (error) throw error;

                if (data.session) {
                    const { error: signOutError } =
                        await db.auth.signOut();

                    if (signOutError) throw signOutError;
                }

                form.reset();
                switchAuth("login");

                message.style.color = "#72ff9c";

                message.textContent = data.session
                    ? "🎉 Đăng ký thành công! Hãy đăng nhập bằng tài khoản vừa tạo."
                    : "🎉 Đăng ký thành công! Hãy kiểm tra Gmail để xác nhận email.";

                return;
            }

            ignoreAuthEvents = true;

            const { data, error } =
                await db.auth.signInWithPassword({
                    email,
                    password
                });

            if (error) throw error;

            if (!data.session) {
                throw new Error("Không tạo được phiên đăng nhập.");
            }

            message.style.color = "#72ff9c";
            message.style.fontSize = "24px";
            message.style.fontWeight = "900";
            message.style.lineHeight = "1.5";
            message.style.marginTop = "16px";
            message.style.textShadow =
                "0 0 12px rgba(114, 255, 156, 0.65)";
            message.textContent = "🎉 ĐĂNG NHẬP THÀNH CÔNG!";

            await loadSession();

        } catch (error) {
            message.style.color = "#ff7777";
            message.textContent = error.message;

        } finally {
            ignoreAuthEvents = false;
            button.disabled = false;

            button.textContent = authMode === "login"
                ? "ĐĂNG NHẬP"
                : "ĐĂNG KÝ";
        }
    }
);

// =====================================================
// 6. SESSION MANAGEMENT
// =====================================================

async function loadSession() {
    const { data, error } = await db.auth.getUser();

    if (error || !data.user) {
        currentUser = null;
        currentRole = "user";

        updateHeader();
        showPage("auth");
        return;
    }

    currentUser = data.user;

    const { data: profile, error: profileError } = await db
        .from("profiles")
        .select("role")
        .eq("id", currentUser.id)
        .single();

    if (profileError || !profile) {
        console.error(profileError);

        notify("Không tải được hồ sơ tài khoản.");

        await db.auth.signOut();

        currentUser = null;
        currentRole = "user";

        updateHeader();
        showPage("auth");
        return;
    }

    currentRole = profile.role;

    updateHeader();

    await showPage("home");
}

// =====================================================
// 7. HEADER
// =====================================================

function updateHeader() {
    const email = document.getElementById("userEmail");
    const logoutButton = document.getElementById("logoutBtn");
    const adminNav = document.getElementById("adminNav");

    if (email) {
        email.textContent = currentUser
            ? currentUser.email
            : "Khách";
    }

    if (logoutButton) {
        logoutButton.hidden = !currentUser;
    }

    if (adminNav) {
        adminNav.hidden = currentRole !== "admin";
    }
}

// =====================================================
// 8. LOGOUT
// =====================================================

async function logout() {
    if (drawing) return;

    const { error } = await db.auth.signOut();

    if (error) {
        notify(error.message);
        return;
    }

    currentUser = null;
    currentRole = "user";

    updateHeader();
    showPage("auth");
    switchAuth("login");

    document.getElementById("authForm").reset();

    notify("Đã đăng xuất thành công.");
}
// =====================================================
// 9. NAVIGATION
// =====================================================

async function showPage(name) {
    if (!currentUser && name !== "auth") {
        name = "auth";
    }

    if (name === "admin" && currentRole !== "admin") {
        notify("Bạn không có quyền Admin.");
        return;
    }

    document.querySelectorAll(".page").forEach(page => {
        page.classList.remove("active");
    });

    const page = document.getElementById(name + "Page");

    if (!page) return;

    page.classList.add("active");

    if (name === "home") renderHomeGames();
 if (name === "games") {

    renderGames();

    await updatePlayLimitUI();

}
    if (name === "rewards") await loadRewards();
    if (name === "history") await loadHistory();
    if (name === "settings") await loadSettings();
    if (name === "qr") await loadQRPage();
    if (name === "admin") await loadAdmin();
}

// =====================================================
// 10. GAME CARDS
// =====================================================

function gameCardHTML(game) {
    return `
        <div class="game-card" onclick="startGame('${game.id}')">
            <div class="game-icon">${game.icon}</div>
            <h3>${escapeHTML(game.name)}</h3>
            <p>${escapeHTML(game.description)}</p>
            <button type="button">CHƠI NGAY</button>
        </div>
    `;
}

function renderGames() {
    const stage = document.getElementById("gameStage");
    const grid = document.getElementById("gamesGrid");

    if (stage) stage.hidden = true;
    if (grid) {
        grid.hidden = false;
        grid.innerHTML = games.map(gameCardHTML).join("");
    }
}

function renderHomeGames() {
    const container = document.getElementById("homeGames");

    if (!container) return;

    container.innerHTML =
        games.slice(0, 4).map(gameCardHTML).join("");
}

// =====================================================
// 11. START GAME
// =====================================================

async function startGame(type) {

    if (!currentUser) {
        await showPage("auth");
        return;
    }

    if (drawing) return;

    const game = games.find(item => item.id === type);

    if (!game) return;

    await showPage("games");

    selectedGame = type;
    selectedChoice = null;

    const gamesGrid = document.getElementById("gamesGrid");
    const stage = document.getElementById("gameStage");

    gamesGrid.hidden = true;
    stage.hidden = false;

    document.getElementById("gameTitle").textContent =
        game.icon + " " + game.name;

    document.getElementById("gameDescription").textContent =
        game.description;

    document.getElementById("gameStatus").textContent =
        "Hãy thử vận may của bạn!";

    const playButton = document.getElementById("playGameBtn");

    playButton.hidden = false;
    playButton.disabled = false;
    playButton.textContent = "THỬ VẬN MAY";

    renderGameVisual(type);

    stage.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });
}


// =====================================================
// 12. GAME VISUALS - KHÔI PHỤC HÀM CŨ
// =====================================================

function renderGameVisual(type) {
    const visual = document.getElementById("gameVisual");
    const choices = document.getElementById("gameChoices");

    if (!visual || !choices) return;

    choices.innerHTML = "";
    choices.classList.toggle(
    "envelope-choices",
    type === "envelope"
);
    visual.innerHTML = "";

    if (type === "wheel") {
        wheelRotation = 0;

        visual.innerHTML = `
            <div class="wheel-wrap">
                <div class="wheel-pointer"></div>
                <div class="wheel" id="wheel">
                    <div class="wheel-center">🧧</div>
                </div>
            </div>
        `;

        renderWheelSegments();

    } else if (type === "dice") {
        visual.innerHTML =
            `<div class="dice" id="dice">🎲</div>`;

    } else if (type === "slot") {
        visual.innerHTML = `
            <div class="slot" id="slot">
                <span>🧧</span>
                <span>🌸</span>
                <span>💰</span>
            </div>
        `;

        } else if (type === "box") {
        renderMysteryBoxes();

    } else if (type === "scratch") {
        renderScratchCards();

    } else {
        const options = gameChoices[type] || [];

        choices.innerHTML = options.map((symbol, index) => `
            <button
                class="game-choice"
                type="button"
                data-choice="${index + 1}"
                onclick="selectChoice(this)">
                ${symbol}
            </button>
        `).join("");
    }
}

// =====================================================
// THẺ CÀO MAY MẮN - 24 PHIẾU
// =====================================================

function renderScratchCards() {
    const visual = document.getElementById("gameVisual");
    const choices = document.getElementById("gameChoices");
    const button = document.getElementById("playGameBtn");

    if (!visual || !choices) return;

    selectedChoice = null;

    visual.innerHTML = `
        <div class="scratch-panel">
            <h2>🎫 24 PHIẾU CÀO MAY MẮN</h2>

            <p>Hãy chọn một phiếu để khám phá tài lộc!</p>

            <div class="scratch-grid">
                ${Array.from({ length: 24 }, (_, i) => `
                    <button
                        type="button"
                        class="scratch-ticket game-choice"
                        data-choice="${i + 1}"
                        onclick="selectChoice(this)"
                    >
                        <span class="scratch-number">
                            PHIẾU ${String(i + 1).padStart(2, "0")}
                        </span>

                        <span class="scratch-icon">🎫</span>

                        <span class="scratch-label">
                            CÀO MAY MẮN
                        </span>
                    </button>
                `).join("")}
            </div>
        </div>
    `;

    choices.innerHTML = "";

    if (button) {
    button.hidden = true;
    button.disabled = false;
    button.textContent = "CHƠI LẠI";
}
}


// =====================================================
// 12A. HỘP QUÀ BÍ MẬT - 24 HỘP
// =====================================================


function installMysteryBoxStyles() {
    if (document.getElementById("mystery-box-style")) return;

    const style = document.createElement("style");
    style.id = "mystery-box-style";
    style.textContent = `
        .mystery-box-panel {
            width: min(100%, 900px);
            margin: 15px auto;
            text-align: center;
        }

        .mystery-box-grid {
            display: grid;
            grid-template-columns: repeat(6, minmax(0, 1fr));
            gap: 10px;
            margin: 20px auto;
        }

        .mystery-box {
            min-width: 0;
            min-height: 105px;
            padding: 8px 4px;
            border: 2px solid #f6ce58;
            border-radius: 15px;
            background: linear-gradient(145deg, #d71936, #790018);
            color: #fff4c8;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: 6px;
            cursor: pointer;
        }

        .mystery-box.is-preview,
        .mystery-box.is-open {
            background: linear-gradient(145deg, #ffe9a0, #d99b22);
            color: #641000;
        }

        .mystery-box.is-covered .box-prize {
            display: none;
        }

        .mystery-box.is-selected {
            outline: 4px solid #fff1a0;
            transform: translateY(-5px);
        }

        .box-icon {
            font-size: 30px;
        }

        .box-prize {
            font-size: 12px;
            font-weight: 900;
        }

        .mystery-box-actions {
            display: flex;
            justify-content: center;
            gap: 12px;
            flex-wrap: wrap;
        }

        .mystery-box-action {
            border: 0;
            border-radius: 12px;
            padding: 14px 24px;
            background: linear-gradient(135deg, #ffe27a, #c78b13);
            color: #651000;
            font-weight: 900;
            cursor: pointer;
        }

        @media(max-width:760px) {
            .mystery-box-grid {
                grid-template-columns: repeat(4, minmax(0, 1fr));
            }
        }

        @media(max-width:480px) {
            .mystery-box-grid {
                grid-template-columns: repeat(3, minmax(0, 1fr));
            }
        }
    `;

    document.head.appendChild(style);
}

function renderMysteryBoxes() {
    const visual = document.getElementById("gameVisual");
    if (!visual) return;

    installMysteryBoxStyles();

    boxShuffleReady = false;
    boxOpened = false;
    boxRoundId = null;
    boxRoundLoading = true;
    selectedChoice = null;

    visual.innerHTML = `
        <section class="mystery-box-panel">
            <h2>🎁 24 HỘP QUÀ BÍ MẬT</h2>
            <p>Xem trước phần thưởng, sau đó úp hộp và trộn!</p>

            <div id="mysteryBoxGrid" class="mystery-box-grid">
                ${Array.from({length:24}, (_, i) => `
                    <button class="mystery-box is-preview"
                            type="button" disabled>
                        <span class="box-number">HỘP ${i + 1}</span>
                        <span class="box-icon">⏳</span>
                        <span class="box-prize">Đang tải...</span>
                    </button>
                `).join("")}
            </div>

            <div class="mystery-box-actions">
                <button id="mysteryShuffleBtn"
                        class="mystery-box-action"
                        type="button" disabled>
                    ĐANG CHUẨN BỊ...
                </button>
            </div>

            <p id="mysteryBoxNote">Đang tạo 24 phần thưởng...</p>
        </section>
    `;

    document.getElementById("mysteryShuffleBtn")
        .addEventListener("click", coverAndShuffleMysteryBoxes);

    prepareMysteryBoxRound();
}

// Tạo lượt chơi và lấy 24 phần thưởng từ Supabase
async function prepareMysteryBoxRound() {
    const grid = document.getElementById("mysteryBoxGrid");
    const button = document.getElementById("mysteryShuffleBtn");
    const note = document.getElementById("mysteryBoxNote");

    if (!grid || !button || !currentUser) return;

    try {
        const { data, error } = await db.rpc("prepare_box_round");
        if (error) throw error;

        const payload = Array.isArray(data) ? data[0] : data;

        if (!payload || !payload.round_id ||
            !Array.isArray(payload.items) ||
            payload.items.length !== 24) {
            throw new Error("Không nhận được đủ 24 phần thưởng.");
        }

        boxRoundId = payload.round_id;

        const boxes = [...grid.querySelectorAll(".mystery-box")];

        payload.items.forEach((prize, index) => {
            const box = boxes[index];

            box.dataset.slotNo = String(prize.slot_no);
            box.querySelector(".box-prize").textContent =
                `${prize.prize_name} · ${money(prize.amount)}`;

            box.querySelector(".box-icon").textContent = "🎁";
        });

        boxRoundLoading = false;
        button.disabled = false;
        button.textContent = "🔀 ÚP HỘP & TRỘN 3 LẦN";
        note.textContent = "Hãy xem trước phần thưởng rồi úp hộp.";

    } catch (error) {
        console.error(error);
        boxRoundLoading = false;
        button.disabled = true;
        button.textContent = "KHÔNG TẠO ĐƯỢC HỘP";
        note.textContent = error.message;
        notify(error.message);
    }
}

// Úp hộp và trộn 3 lần
async function coverAndShuffleMysteryBoxes() {
    const grid = document.getElementById("mysteryBoxGrid");
    const button = document.getElementById("mysteryShuffleBtn");
    const note = document.getElementById("mysteryBoxNote");

    if (!grid || !boxRoundId || boxRoundLoading ||
        boxShuffleReady || drawing) return;

    drawing = true;
    button.disabled = true;
    selectedChoice = null;

    const boxes = [...grid.querySelectorAll(".mystery-box")];

    boxes.forEach(box => {
        box.classList.remove("is-preview", "is-open", "is-selected");
        box.classList.add("is-covered");
        box.querySelector(".box-icon").textContent = "🎁";
        box.disabled = true;
    });

    const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

    for (let round = 1; round <= 3; round++) {
        const shuffled = [...grid.children];

        for (let i = shuffled.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }

        shuffled.forEach(box => grid.appendChild(box));

        note.textContent = `Đang trộn lần ${round}/3...`;
        await sleep(700);
    }

    [...grid.children].forEach((box, index) => {
        box.dataset.displayNo = String(index + 1);
        box.querySelector(".box-number").textContent =
            `HỘP ${index + 1}`;

        box.disabled = false;
        box.onclick = () => selectMysteryBox(box);
    });

    boxShuffleReady = true;
    drawing = false;

    button.textContent = "ĐÃ TRỘN XONG";
    note.textContent = "Chọn một hộp rồi nhấn MỞ HỘP!";

    const playButton = document.getElementById("playGameBtn");

    if (playButton) {
        playButton.disabled = true;
        playButton.textContent = "CHỌN MỘT HỘP TRƯỚC";
    }
}

// Chọn hộp
function selectMysteryBox(box) {
    if (!boxShuffleReady || boxOpened || drawing || box.disabled) return;

    document.querySelectorAll(".mystery-box").forEach(item => {
        item.classList.remove("is-selected");
    });

    box.classList.add("is-selected");
    selectedChoice = box.dataset.slotNo;

    const note = document.getElementById("mysteryBoxNote");

    if (note) {
        note.textContent =
            `Bạn đã chọn hộp ${box.dataset.displayNo}.`;
    }

    const playButton = document.getElementById("playGameBtn");

    if (playButton) {
        playButton.disabled = false;
        playButton.textContent = "🎁 MỞ HỘP ĐÃ CHỌN";
    }
}

// Mở hộp và nhận phần thưởng
async function openSelectedMysteryBox() {
    if (!canPlayMainGame()) return;
    if (!boxShuffleReady || !selectedChoice ||
        !boxRoundId || boxOpened || drawing) {
        notify("Hãy trộn hộp và chọn một hộp trước!");
        return;
    }

    drawing = true;

    const button = document.getElementById("playGameBtn");
    const note = document.getElementById("mysteryBoxNote");

    if (button) {
        button.disabled = true;
        button.textContent = "ĐANG MỞ HỘP...";
    }

    try {
        const { data, error } =
    await mainAccountPlay(

        "box",

        boxRoundId,

        Number(selectedChoice)

    );


        if (error) throw error;

        const result = Array.isArray(data) ? data[0] : data;

        if (!result || !result.prize_name) {
            throw new Error("Không nhận được kết quả mở hộp.");
        }

        boxOpened = true;

        const openedBox = [...document.querySelectorAll(".mystery-box")]
            .find(box =>
                Number(box.dataset.slotNo) === Number(selectedChoice)
            );

        if (openedBox) {
            openedBox.classList.remove("is-covered", "is-selected");
            openedBox.classList.add("is-open");
            openedBox.querySelector(".box-icon").textContent = "🎉";
            openedBox.querySelector(".box-prize").textContent =
                `${result.prize_name} · ${money(result.amount)}`;
        }

        document.querySelectorAll(".mystery-box").forEach(box => {
            box.disabled = true;
            box.onclick = null;
        });

        if (note) note.textContent = "🎊 Bạn đã mở hộp thành công!";
        if (button) button.textContent = "ĐÃ MỞ HỘP";

        showResult(result);

    } catch (error) {
        console.error("Lỗi mở hộp:", error);
        notify(error.message);

        if (button) {
            button.disabled = false;
            button.textContent = "THỬ MỞ LẠI";
        }

    } finally {
        drawing = false;
    }
}


// =====================================================
// 13. SELECT GAME CHOICE
// =====================================================
function selectChoice(button) {
    if (drawing) return;

    document.querySelectorAll(".game-choice").forEach(item => {
        item.classList.remove("selected");
    });

    button.classList.add("selected");

    selectedChoice = button.dataset.choice;
    if (selectedGame === "envelope") {

    showLixiPopup(selectedChoice);

}

    if (selectedGame === "scratch") {
        playScratchCard();
        return;
    }

    document.getElementById("gameStatus").textContent =
        "Bạn đã chọn vị trí " + selectedChoice +
        ". Hãy nhấn nút để mở kết quả!";
}

// =====================================================
// 14. BACK TO GAMES
// =====================================================

function backToGames() {
    if (drawing) return;

    selectedGame = null;
    selectedChoice = null;

    renderGames();
}

// =====================================================
// 15. PLAY GAME
// =====================================================

async function playSelectedGame() {
    if (!canPlayMainGame()) return;
    if (!currentUser || !selectedGame || drawing) return;

    // Xử lý riêng trò thẻ cào
    if (selectedGame === "scratch") {
        renderScratchCards();

        document.getElementById("gameStatus").textContent =
            "Hãy chọn một trong 24 phiếu cào!";

        return;
    }

    // Hộp quà sử dụng hàm mở hộp riêng
    if (selectedGame === "box") {
        return openSelectedMysteryBox();
    }

    const requiresChoice = [
        "scratch", "envelope", "number", "tree"
    ].includes(selectedGame);

    if (requiresChoice && !selectedChoice) {
        notify("Bạn hãy chọn một phần trước!");
        return;
    }

    drawing = true;

    const button = document.getElementById("playGameBtn");
    const status = document.getElementById("gameStatus");
    const wheel = document.getElementById("wheel");
    const dice = document.getElementById("dice");
    const slot = document.getElementById("slot");

    button.disabled = true;
    button.textContent = "ĐANG THỬ VẬN MAY...";
    status.textContent = "✨ Đang khám phá phần thưởng...";

    let interval = null;
    let result = null;

    try {
        // 1. Trừ lượt thưởng nếu chọn sử dụng lượt vòng quay
        if (selectedGame === "wheel" && useBonusForNextPlay) {
            await consumeBonusIfSelected("wheel");
        }

        // 2. Hiệu ứng trò chơi
        if (slot || dice) {
            const symbols = ["🧧", "🌸", "💰", "🎊", "✨"];

            interval = setInterval(() => {
                if (slot) {
                    slot.querySelectorAll("span").forEach(item => {
                        item.textContent =
                            symbols[Math.floor(Math.random() * symbols.length)];
                    });
                }

                if (dice) {
                    dice.textContent = ["⚀", "⚁", "⚂", "⚃", "⚄", "⚅"][
                        Math.floor(Math.random() * 6)
                    ];
                }
            }, 100);

            if (dice) {
                dice.style.animation = "diceRoll .1s infinite";
            }

            if (slot) {
                slot.classList.add("spinning");
            }
        }

        // 3. Lấy kết quả từ Supabase
       const { data, error } =
    await mainAccountPlay("scratch");

        if (error) throw error;

        result = data;

        if (!result || !result.prize_code) {
            throw new Error("Không nhận được kết quả phần thưởng.");
        }

        // 4. Hiệu ứng vòng quay
        if (selectedGame === "wheel") {

    await spinWheelToResult(result);

} else if (selectedGame === "envelope") {

    await animateLixiOpen(result);

} else {

    await new Promise(resolve =>
        setTimeout(resolve, 1800)
    );

}

        // 5. Cộng lượt thưởng nếu trúng phần thưởng bổ sung
        if (selectedGame === "wheel") {
            await claimBonusForResult(
                "wheel",
                result.prize_code
            );

            await refreshBonusBalances();
        }

    } catch (error) {
        console.error("Lỗi chơi game:", error);
        status.textContent = error.message;
        notify(error.message);

        result = null;

    } finally {
        if (interval) clearInterval(interval);

        if (slot) slot.classList.remove("spinning");
        if (dice) dice.style.animation = "none";

        drawing = false;

        button.disabled = false;
        button.textContent = "CHƠI LẠI";
    }

    if (!result) return;

    // 6. Hiển thị kết quả
    showResult(result);

    if (result.message) {
        notify(result.message);
    }
}


// =====================================================
// 16. RESULT
// =====================================================

function showResult(result) {

    document.getElementById("resultPrizeName").textContent =
        result.prize_name;

    document.getElementById("resultAmount").textContent =
        money(result.amount);

    document.getElementById("resultModal").hidden = false;

    document.getElementById("gameStatus").textContent =
        "🎉 Bạn đã nhận được phần thưởng!";

    launchConfetti();
}

function closeResult() {
    document.getElementById("resultModal").hidden = true;
}

// =====================================================
// 17. CONFETTI
// =====================================================

function launchConfetti() {
    const symbols = ["✨", "🎊", "🧧", "🌸", "💰"];

    for (let i = 0; i < 45; i++) {
        const item = document.createElement("span");

        item.textContent =
            symbols[Math.floor(Math.random() * symbols.length)];

        Object.assign(item.style, {
            position: "fixed",
            left: Math.random() * 100 + "vw",
            top: "-30px",
            fontSize: (20 + Math.random() * 20) + "px",
            zIndex: "150",
            pointerEvents: "none",
            transition: "transform 2.5s linear, opacity 2.5s linear"
        });

        document.body.appendChild(item);

        requestAnimationFrame(() => {
            item.style.transform =
                `translateY(${innerHeight + 80}px) rotate(720deg)`;

            item.style.opacity = "0";
        });

        setTimeout(() => item.remove(), 2700);
    }
}

// =====================================================
// 18. REWARDS
// =====================================================

async function loadRewards() {
    const container = document.getElementById("rewardsGrid");

    const { data, error } = await db
        .from("prizes")
        .select("code,name,amount")
        .eq("active", true)
        .order("amount");

    if (error) {
        container.textContent = error.message;
        return;
    }

    container.innerHTML = data.map(item => `
        <div class="reward-card">
            <span>${item.amount === 0 ? "🍀" : "🧧"}</span>
            <h3>${escapeHTML(item.name)}</h3>
            <p>${money(item.amount)}</p>
        </div>
    `).join("");
}

// =====================================================
// 19. USER GAME HISTORY
// =====================================================

async function loadHistory() {
    const body = document.getElementById("historyBody");

    body.innerHTML = `
        <tr>
            <td colspan="5">Đang tải...</td>
        </tr>
    `;

    const { data, error } = await db
        .from("game_history")
        .select("*")
        .eq("user_id", currentUser.id)
        .order("created_at", { ascending: false });

    if (error) {
        body.innerHTML = `
            <tr>
                <td colspan="5">${escapeHTML(error.message)}</td>
            </tr>
        `;
        return;
    }

    if (!data.length) {
        body.innerHTML = `
            <tr>
                <td colspan="5">Chưa có lịch sử trò chơi.</td>
            </tr>
        `;
        return;
    }

    body.innerHTML = data.map(item => `
        <tr>
            <td>
                ${escapeHTML(gameNames[item.game_type] || item.game_type)}
            </td>
            <td>${escapeHTML(item.prize_name)}</td>
            <td>${money(item.amount)}</td>
            <td>${formatDate(item.created_at)}</td>
            <td>
                <button
                    class="danger-button"
                    onclick="deleteMyHistory(${item.id})">
                    Xóa
                </button>
            </td>
        </tr>
    `).join("");
}

// =====================================================
// 20. DELETE USER HISTORY
// =====================================================

async function deleteMyHistory(id) {
    if (!currentUser) {
        notify("Vui lòng đăng nhập!");
        return;
    }

    const confirmed = confirm(
        "Bạn có chắc chắn muốn xóa lượt chơi này?"
    );

    if (!confirmed) return;

    const { error } = await db
        .from("game_history")
        .delete()
        .eq("id", id)
        .eq("user_id", currentUser.id);

    if (error) {
        notify(error.message);
        return;
    }

    notify("Đã xóa lịch sử chơi!");
    await loadHistory();
}


// XÓA TOÀN BỘ LỊCH SỬ CỦA TÀI KHOẢN
async function deleteAllMyHistory() {
    if (!currentUser) {
        notify("Vui lòng đăng nhập!");
        return;
    }

    const confirmed = confirm(
        "Bạn có chắc chắn muốn xóa TOÀN BỘ lịch sử chơi của mình?"
    );

    if (!confirmed) return;

    const { error } = await db
        .from("game_history")
        .delete()
        .eq("user_id", currentUser.id);

    if (error) {
        notify(error.message);
        return;
    }

    notify("Đã xóa toàn bộ lịch sử của bạn!");
    await loadHistory();
}
// =====================================================
// 20. DELETE USER HISTORY
// =====================================================

async function deleteMyHistory(id) {
    if (!currentUser) {
        notify("Vui lòng đăng nhập!");
        return;
    }

    const confirmed = confirm(
        "Bạn có chắc chắn muốn xóa lượt chơi này?"
    );

    if (!confirmed) return;

    const { error } = await db
        .from("game_history")
        .delete()
        .eq("id", id)
        .eq("user_id", currentUser.id);

    if (error) {
        notify(error.message);
        return;
    }

    notify("Đã xóa lịch sử chơi!");
    await loadHistory();
}


// XÓA TOÀN BỘ LỊCH SỬ CỦA TÀI KHOẢN
async function deleteAllMyHistory() {
    if (!currentUser) {
        notify("Vui lòng đăng nhập!");
        return;
    }

    const confirmed = confirm(
        "Bạn có chắc chắn muốn xóa TOÀN BỘ lịch sử chơi của mình?"
    );

    if (!confirmed) return;

    const { error } = await db
        .from("game_history")
        .delete()
        .eq("user_id", currentUser.id);

    if (error) {
        notify(error.message);
        return;
    }

    notify("Đã xóa toàn bộ lịch sử của bạn!");
    await loadHistory();
}

// =====================================================
// 21. SETTINGS RIÊNG CHO TỪNG TRÒ CHƠI
// Mỗi tài khoản có 8 bộ tỷ lệ độc lập.
// =====================================================
// 21. SETTINGS RIÊNG CHO TỪNG TRÒ CHƠI


async function loadSettings() {
    const list = document.getElementById("settingsList");
    const message = document.getElementById("settingsMessage");
    const gameSelect = document.getElementById("settingsGameSelect");

    if (!list || !currentUser) return;

    const gameType = gameSelect?.value || "wheel";

    list.textContent = "Đang tải tỷ lệ phần thưởng...";
    if (message) message.textContent = "";

    try {
        const { data: settings, error } = await db
            .from("prize_settings")
            .select("id, game_type, prize_code, weight")
            .eq("user_id", currentUser.id)
            .eq("game_type", gameType);

        if (error) throw error;

        const { data: prizes, error: prizeError } = await db
            .from("prizes")
            .select("code, name, amount, active")
            .eq("active", true)
            .order("amount", { ascending: true });

        if (prizeError) throw prizeError;

        const settingsMap = new Map(
            (settings || []).map(item => [
                item.prize_code,
                item
            ])
        );

        list.innerHTML = (prizes || []).map(prize => {
            const setting = settingsMap.get(prize.code);

            return `
                <div class="setting-row">
                    <div>
                        <strong>${escapeHTML(prize.name)}</strong>
                        <small> - ${money(prize.amount)}</small>
                    </div>

                    <input
                        type="number"
                        class="weight-input"
                        data-prize-code="${escapeHTML(prize.code)}"
                        value="${setting ? Number(setting.weight) : 0}"
                        min="0"
                        max="100"
                        step="0.01"
                    >
                </div>
            `;
        }).join("") || "<p>Chưa có phần thưởng đang hoạt động.</p>";

        document.querySelectorAll(".weight-input").forEach(input => {
            input.addEventListener("input", updateTotal);
        });

        updateTotal();

    } catch (error) {
        console.error("Lỗi tải cài đặt:", error);
        list.textContent = error.message || "Không thể tải cài đặt.";
    }
}




async function saveSettings() {
    const button = document.getElementById("saveSettingsBtn");
    const message = document.getElementById("settingsMessage");

    const gameType =
        document.getElementById("settingsGameSelect")?.value || "wheel";

    const inputs = [
        ...document.querySelectorAll(".weight-input")
    ];

    if (!currentUser) {
        if (message) {
            message.textContent = "Vui lòng đăng nhập lại.";
        }
        return;
    }

    if (!inputs.length) {
        if (message) {
            message.textContent = "Không có phần thưởng để lưu.";
        }
        return;
    }

    const rows = inputs.map(input => ({
        user_id: currentUser.id,
        game_type: gameType,
        prize_code: input.dataset.prizeCode,
        weight: Number(input.value)
    }));

    const invalid = rows.some(row =>
        !row.prize_code ||
        !Number.isFinite(row.weight) ||
        row.weight < 0 ||
        row.weight > 100
    );

    if (invalid) {
        if (message) {
            message.textContent =
                "Tỷ lệ mỗi phần thưởng phải từ 0 đến 100.";
        }
        return;
    }

    const total = rows.reduce(
        (sum, row) => sum + row.weight,
        0
    );

    if (Math.abs(total - 100) > 0.01) {
        if (message) {
            message.textContent =
                `Tổng tỷ lệ hiện tại là ${total.toFixed(2)}%. Hãy điều chỉnh về 100%.`;
        }
        return;
    }

    if (button) button.disabled = true;
    if (message) message.textContent = "Đang lưu...";

    try {
        const { error } = await db
            .from("prize_settings")
            .upsert(rows, {
                onConflict: "user_id,game_type,prize_code"
            });

        if (error) throw error;

        if (message) {
            message.textContent =
                "Đã lưu tỷ lệ phần thưởng thành công!";
        }

        notify("Đã cập nhật tỷ lệ phần thưởng!");

        await loadSettings();

    } catch (error) {
        console.error("Lỗi lưu trọng số:", error);

        if (message) {
            message.textContent =
                error.message || "Không thể lưu cài đặt.";
        }

    } finally {
        if (button) button.disabled = false;
    }
}



// =====================================================
// 22. TÍNH TỔNG TRỌNG SỐ
// =====================================================

function updateTotal() {
    const inputs = [
        ...document.querySelectorAll(".weight-input")
    ];

    const total = inputs.reduce(
        (sum, input) => sum + (Number(input.value) || 0),
        0
    );

    const totalElement = document.getElementById("totalWeight");

    if (!totalElement) return;

    totalElement.textContent = total > 0
        ? `Tổng trọng số: ${total.toFixed(2)}`
        : "Chưa thiết lập";

    totalElement.style.color =
        total > 0 ? "#72ff9c" : "#ff7777";
}


// =====================================================
// 23. LƯU TỶ LỆ RIÊNG CHO TRÒ CHƠI
// =====================================================

async function saveSettings() {
    const button = document.getElementById("saveSettingsBtn");
    const message = document.getElementById("settingsMessage");

    const gameType =
        document.getElementById("settingsGameSelect")?.value || "wheel";

    const inputs = [
        ...document.querySelectorAll(".weight-input")
    ];

    if (!currentUser) {
        if (message) {
            message.textContent = "Vui lòng đăng nhập lại.";
        }
        return;
    }

    if (!inputs.length) {
        if (message) {
            message.textContent = "Không có cấu hình để lưu.";
        }
        return;
    }

    const values = inputs.map(input => Number(input.value));

    if (values.some(value =>
        !Number.isFinite(value) || value < 0 || value > 100
    )) {
        message.textContent =
            "Trọng số mỗi phần thưởng phải từ 0 đến 100.";
        return;
    }

    if (values.reduce((sum, value) => sum + value, 0) <= 0) {
        message.textContent =
            "Hãy đặt trọng số lớn hơn 0 cho ít nhất một phần thưởng.";
        return;
    }

    button.disabled = true;
    message.textContent = "Đang lưu...";

    try {
        for (let index = 0; index < inputs.length; index++) {
            const input = inputs[index];

           
const { error } = await db
    .from("prize_settings")
    .upsert({
        user_id: currentUser.id,
        game_type: gameType,
        prize_code: input.dataset.prizeCode,
        weight: values[index]
    }, {
        onConflict: "user_id,game_type,prize_code"
    });


            if (error) throw error;
        }

        message.textContent =
            "Đã lưu tỷ lệ riêng cho trò chơi này!";

        notify("Đã cập nhật tỷ lệ của trò chơi!");

        updateTotal();

    } catch (error) {
        console.error("Lỗi lưu trọng số:", error);

        message.textContent =
            error.message || "Không thể lưu cài đặt.";

    } finally {
        button.disabled = false;
    }
}

// =====================================================
// 24. ADMIN DASHBOARD
// =====================================================

async function loadAdmin() {
    if (currentRole !== "admin") return;

    const { data: users, error: usersError } = await db
        .from("profiles")
        .select("id,email,role,created_at")
        .order("created_at", { ascending: false });

    if (usersError) {
        notify(usersError.message);
        return;
    }

    const { data: history, error: historyError } = await db
        .from("game_history")
        .select("*")
        .order("created_at", { ascending: false });

    if (historyError) {
        notify(historyError.message);
        return;
    }

    const totalPrize = history.reduce(
        (sum, item) => sum + Number(item.amount),
        0
    );

    document.getElementById("totalUsers").textContent =
        users.length;

    document.getElementById("totalGames").textContent =
        history.length;

    document.getElementById("totalPrize").textContent =
        money(totalPrize);

    document.getElementById("usersBody").innerHTML =
        users.map(user => `
            <tr>
                <td>${escapeHTML(user.email || "Không có email")}</td>

                <td>
                    ${user.role === "admin" ? "👑 Admin" : "Người dùng"}
                </td>

                <td>
                    ${new Date(user.created_at).toLocaleDateString("vi-VN")}
                </td>

                <td>
                    ${
                        user.role === "user"
                        ? `
                            <button
                                class="danger-button"
                                onclick="deletePlayerAccount('${user.id}')">
                                🗑️ Xóa tài khoản
                            </button>
                        `
                        : "Không thể xóa"
                    }
                </td>
            </tr>
        `).join("");

    const userMap = new Map(
        users.map(user => [user.id, user.email])
    );

    const body = document.getElementById("adminHistoryBody");

    body.innerHTML = history.map(item => `
        <tr>
            <td>${escapeHTML(userMap.get(item.user_id) || "Không rõ")}</td>
            <td>${escapeHTML(gameNames[item.game_type] || item.game_type)}</td>
            <td>${escapeHTML(item.prize_name)}</td>
            <td>${money(item.amount)}</td>
            <td>${formatDate(item.created_at)}</td>
            <td>
                <button
                    class="danger-button"
                    onclick="deleteHistory(${item.id})">
                    Xóa
                </button>
            </td>
        </tr>
    `).join("");

    if (!history.length) {
        body.innerHTML = `
            <tr><td colspan="6">Chưa có lịch sử.</td></tr>
        `;
    }
}

// =====================================================
// 25. ADMIN DELETE ONE HISTORY
// =====================================================

async function deleteHistory(id) {
    if (currentRole !== "admin") {
        notify("Bạn không có quyền Admin!");
        return;
    }

    const confirmed = confirm(
        "Bạn có chắc chắn muốn xóa lượt chơi này?"
    );

    if (!confirmed) return;

    const { error } = await db
        .from("game_history")
        .delete()
        .eq("id", id);

    if (error) {
        notify(error.message);
        return;
    }

    notify("Đã xóa lịch sử!");

    await loadAdmin();
}

// =====================================================
// 26. ADMIN DELETE PLAYER ACCOUNT
// =====================================================

async function deletePlayerAccount(userId) {
    if (currentRole !== "admin" || !currentUser) {
        notify("Bạn không có quyền Admin!");
        return;
    }

    if (userId === currentUser.id) {
        notify("Không thể xóa tài khoản của chính mình!");
        return;
    }

    const confirmed = confirm(
        "CẢNH BÁO: Bạn có chắc muốn xóa tài khoản người chơi này?\n\n" +
        "Hồ sơ, lịch sử chơi và cài đặt phần thưởng sẽ bị xóa vĩnh viễn."
    );

    if (!confirmed) return;

    try {
        const { data, error } = await db.functions.invoke(
            "admin-delete-user",
            {
                body: { userId }
            }
        );

        if (error) throw error;

        if (!data?.success) {
            throw new Error(
                data?.error || "Không thể xóa tài khoản"
            );
        }

        notify("Đã xóa tài khoản người chơi!");

        await loadAdmin();

    } catch (error) {
        console.error("Lỗi xóa tài khoản:", error);

        notify(error.message || "Không thể xóa tài khoản!");
    }
}

// =====================================================
// 27. ADMIN DELETE ALL HISTORY
// =====================================================

async function deleteAllHistory() {
    if (currentRole !== "admin") return;

    const confirmed = confirm(
        "Bạn chắc chắn muốn xóa toàn bộ lịch sử của tất cả người dùng?"
    );

    if (!confirmed) return;

    const { error } = await db
        .from("game_history")
        .delete()
        .not("id", "is", null);

    if (error) {
        notify(error.message);
        return;
    }

    notify("Đã xóa toàn bộ lịch sử!");

    await loadAdmin();
}

// =====================================================
// 28. APPLICATION INITIALIZATION
// =====================================================

async function initializeApp() {
    const { data, error } = await db.auth.getSession();

    if (error) {
        notify(error.message);
        return;
    }

    if (data.session) {
        await loadSession();

    } else {
        currentUser = null;
        currentRole = "user";

        updateHeader();

        showPage("auth");
        switchAuth("login");
    }
}

// =====================================================
// 29. SUPABASE AUTH STATE LISTENER
// =====================================================

db.auth.onAuthStateChange((event) => {
    if (ignoreAuthEvents) return;

    if (event === "SIGNED_IN" || event === "SIGNED_OUT") {
        setTimeout(() => {
            if (ignoreAuthEvents) return;

            loadSession();
        }, 0);
    }
});

// =====================================================
// 30. START APPLICATION
// =====================================================

initializeApp();

console.log("TẾT 2027 - LỄ HỘI MAY MẮN READY!");


// =====================================================
// 31. HIỆN / ẨN MẬT KHẨU
// =====================================================

const passwordInput = document.getElementById("password");
const togglePassword = document.getElementById("togglePassword");

if (passwordInput && togglePassword) {
    togglePassword.addEventListener("click", () => {
        const isVisible = passwordInput.type === "text";

        if (isVisible) {
            passwordInput.type = "password";
            togglePassword.textContent = "👁️";
            togglePassword.setAttribute("aria-label", "Hiện mật khẩu");
        } else {
            passwordInput.type = "text";
            togglePassword.textContent = "🙈";
            togglePassword.setAttribute("aria-label", "Ẩn mật khẩu");
        }
    });
}
function createScratchEffect(result, onComplete) {
    const visual = document.getElementById("gameVisual");

    visual.innerHTML = `
        <div class="scratch-reveal">
            <h2>🎫 Phiếu cào số ${Number(selectedChoice)}</h2>

            <div class="scratch-surface">
                <div class="scratch-prize">
                    <div>🧧</div>
                    <strong>
                        ${escapeHTML(result.prize_name)}
                    </strong>
                </div>

                <canvas
                    id="scratchCanvas"
                    class="scratch-canvas"
                    width="600"
                    height="260">
                </canvas>
            </div>

            <p class="scratch-instruction"
               id="scratchProgress">
                Dùng chuột hoặc ngón tay để cào!
            </p>
        </div>
    `;

    const canvas = document.getElementById("scratchCanvas");
    const ctx = canvas.getContext("2d");

    let scratching = false;
    let completed = false;
    let lastPoint = null;

    const gradient = ctx.createLinearGradient(
        0, 0, canvas.width, canvas.height
    );

    gradient.addColorStop(0, "#eeeeee");
    gradient.addColorStop(0.5, "#999999");
    gradient.addColorStop(1, "#dddddd");

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = "#555555";
    ctx.font = "bold 32px Arial";
    ctx.textAlign = "center";

    ctx.fillText(
        "CÀO TẠI ĐÂY",
        canvas.width / 2,
        canvas.height / 2
    );

    ctx.globalCompositeOperation = "destination-out";
    ctx.lineWidth = 48;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    function scratch(event) {
        if (!scratching || completed) return;

        const rect = canvas.getBoundingClientRect();

        const x =
            (event.clientX - rect.left) *
            canvas.width / rect.width;

        const y =
            (event.clientY - rect.top) *
            canvas.height / rect.height;

        ctx.beginPath();

        if (lastPoint) {
            ctx.moveTo(lastPoint.x, lastPoint.y);
        } else {
            ctx.moveTo(x, y);
        }

        ctx.lineTo(x + 0.01, y);
        ctx.stroke();

        lastPoint = { x, y };

        checkScratchProgress();
    }

    function checkScratchProgress() {
        const pixels = ctx.getImageData(
            0, 0, canvas.width, canvas.height
        ).data;

        let cleared = 0;

        for (let i = 3; i < pixels.length; i += 4) {
            if (pixels[i] === 0) cleared++;
        }

        const percent = Math.floor(
            cleared / (canvas.width * canvas.height) * 100
        );

        document.getElementById(
            "scratchProgress"
        ).textContent = `Đã cào: ${percent}%`;

        if (percent >= 65 && !completed) {
            completed = true;
            scratching = false;

            canvas.style.transition = "opacity 0.6s";
            canvas.style.opacity = "0";
            canvas.style.pointerEvents = "none";

            document.getElementById(
                "scratchProgress"
            ).textContent = "🎉 Đã mở phần thưởng!";

            setTimeout(() => {
                canvas.remove();

                if (typeof onComplete === "function") {
                    onComplete();
                }
            }, 700);
        }
    }

    canvas.addEventListener("pointerdown", event => {
        scratching = true;
        lastPoint = null;

        canvas.setPointerCapture(event.pointerId);

        scratch(event);
    });

    canvas.addEventListener("pointermove", scratch);

    canvas.addEventListener("pointerup", () => {
        scratching = false;
        lastPoint = null;
    });

    canvas.addEventListener("pointercancel", () => {
        scratching = false;
        lastPoint = null;
    });
}
// ============================================
// PHIẾU CÀO - HỖ TRỢ VÔ HẠN LƯỢT CHƠI
// ============================================

async function playScratchCard() {

    if (!currentUser || drawing) return;

    if (selectedGame !== "scratch") return;

    if (!canPlayMainGame()) return;

    if (!selectedChoice) {

        notify("Hãy chọn một phiếu cào!");

        return;

    }

    drawing = true;

    const button =
        document.getElementById("playGameBtn");

    const status =
        document.getElementById("gameStatus");

    if (button) {

        button.disabled = true;
        button.hidden = true;

    }

    if (status) {

        status.textContent =
            "🎫 Đang chuẩn bị phiếu cào...";

    }

    document.querySelectorAll(".scratch-ticket")
        .forEach(ticket => {

            ticket.disabled = true;

        });

    try {

        // Sử dụng hệ thống quản lý lượt mới

        const { data, error } =
            await mainAccountPlay("scratch");

        if (error) throw error;

        const result = Array.isArray(data)
            ? data[0]
            : data;

        if (!result || !result.prize_code) {

            throw new Error(
                "Không nhận được phần thưởng."
            );

        }

        if (status) {

            status.textContent =
                "🎫 Dùng chuột hoặc ngón tay để cào phiếu!";

        }

        // Hiệu ứng cào phiếu

        createScratchEffect(result, () => {

            drawing = false;

            selectedChoice = null;

            if (button) {

                button.hidden = false;

                button.disabled = false;

                button.textContent =
                    "🎫 CÀO LẠI";

            }

            // Hiển thị phần thưởng

            showResult(result);

        });

    } catch (error) {

        console.error("Lỗi phiếu cào:", error);

        drawing = false;

        selectedChoice = null;

        renderScratchCards();

        if (button) {

            button.hidden = false;

            button.disabled = false;

            button.textContent =
                "🎫 CHƠI LẠI";

        }

        if (status) {

            status.textContent =
                error.message ||
                "Không thể mở phiếu cào.";

        }

        notify(error.message);

    }

}

// =====================================================
// TẾT 2027 - HỆ THỐNG QR MỜI CHƠI
// =====================================================

let personalQRData = null;
let qrPlayersCache = [];
let qrRequestId = 0;

const qrGameNames = {
    wheel: "Vòng quay may mắn",
    box: "Hộp quà bí mật",
    scratch: "Thẻ cào may mắn",
    dice: "Xúc xắc tài lộc",
    envelope: "Bao lì xì",
    number: "Con số may mắn",
    slot: "Máy quay tài lộc",
    tree: "Cây tài lộc"
};

// =====================================================
// 1. TẢI TRANG QR
// =====================================================

async function loadQRPage() {

    if (!currentUser) return;

    const userId = currentUser.id;
    const requestId = ++qrRequestId;

    const container = document.getElementById(
        "personalQRCode"
    );

    const status = document.getElementById(
        "qrStatus"
    );

    const linkInput = document.getElementById(
        "qrInviteLink"
    );

    if (!container || !status || !linkInput) return;

    personalQRData = null;
    qrPlayersCache = [];

    container.innerHTML = "";
    linkInput.value = "";
    status.textContent = "Đang tải mã QR...";

    updateQRStatistics();
    renderQRPlayers([]);

    try {

        const { data, error } = await db.rpc(
    "qr_panel",
    {
        p_minutes: null,
        p_clear: false
    }
);

        if (
            currentUser?.id !== userId ||
            requestId !== qrRequestId
        ) return;

        if (error) throw error;

        if (!data) {

            throw new Error(
                "Tài khoản chưa được cấp mã QR."
            );

        }

        if (!data.active) {

            throw new Error(
                "Mã QR của bạn đã bị khóa."
            );

        }

        const inviteURL = new URL(
            "play.html",
            window.location.href
        );

        inviteURL.search = "";
        inviteURL.hash = "";

        inviteURL.searchParams.set(
            "qr",
            data.qr_token
        );

        personalQRData = {
            ...data,
            inviteLink: inviteURL.toString()
        };

        linkInput.value = personalQRData.inviteLink;

        generatePersonalQRCode(
            personalQRData.inviteLink
        );

     status.textContent =
    "Quét mã QR để tham gia thử vận may!";

updateQRManagement(data);

await loadQRPlayers();

    } catch (error) {

        if (
            currentUser?.id !== userId ||
            requestId !== qrRequestId
        ) return;

        console.error("Lỗi tải QR:", error);

        status.textContent = error.message;

        notify(error.message);

    }

}

// =====================================================
// 2. TẠO HÌNH ẢNH QR
// =====================================================

function generatePersonalQRCode(link) {

    const container = document.getElementById(
        "personalQRCode"
    );

    if (!container) return;

    container.innerHTML = "";

    if (typeof QRCode === "undefined") {

        throw new Error(
            "Không tải được thư viện tạo QR."
        );

    }

    new QRCode(container, {

        text: link,

        width: 256,

        height: 256,

        colorDark: "#000000",

        colorLight: "#ffffff",

        correctLevel: QRCode.CorrectLevel.H

    });

}

// =====================================================
// 3. KIỂM TRA QUYỀN SỬ DỤNG QR
// =====================================================

function canUsePersonalQR() {

    return Boolean(

        currentUser &&

        personalQRData &&

        personalQRData.active &&

        personalQRData.user_id === currentUser.id

    );

}

// =====================================================
// 4. TẢI QR DƯỚI DẠNG PNG
// =====================================================

function downloadQRCode() {

    if (!canUsePersonalQR()) {

        notify("Mã QR chưa sẵn sàng.");

        return;

    }

    const container = document.getElementById(
        "personalQRCode"
    );

    const canvas = container?.querySelector(
        "canvas"
    );

    const image = container?.querySelector(
        "img"
    );

    const source = canvas || image;

    if (!source) {

        notify("Không tìm thấy hình ảnh QR.");

        return;

    }

    if (
        source.tagName === "IMG" &&
        (!source.complete || !source.naturalWidth)
    ) {

        notify("Vui lòng chờ mã QR tải xong.");

        return;

    }

    // Thêm viền trắng để dễ quét QR

    const output = document.createElement(
        "canvas"
    );

    output.width = 320;
    output.height = 320;

    const ctx = output.getContext("2d");

    ctx.fillStyle = "#ffffff";

    ctx.fillRect(0, 0, 320, 320);

    ctx.imageSmoothingEnabled = false;

    ctx.drawImage(
        source,
        32,
        32,
        256,
        256
    );

    const link = document.createElement("a");

    link.href = output.toDataURL("image/png");

    link.download = "QR-Moi-Choi-Tet-2027.png";

    document.body.appendChild(link);

    link.click();

    link.remove();

    notify("Đã tạo ảnh QR để tải xuống.");

}

// =====================================================
// 5. SAO CHÉP ĐƯỜNG DẪN
// =====================================================

async function copyQRLink() {

    if (!canUsePersonalQR()) {

        notify("Đường dẫn QR chưa sẵn sàng.");

        return;

    }

    try {

        await navigator.clipboard.writeText(
            personalQRData.inviteLink
        );

        notify("Đã sao chép đường dẫn mời chơi!");

    } catch (error) {

        const input = document.getElementById(
            "qrInviteLink"
        );

        if (input) {

            input.focus();

            input.select();

            input.setSelectionRange(
                0,
                input.value.length
            );

        }

        notify(
            "Hãy nhấn Command + C hoặc Ctrl + C để sao chép."
        );

    }

}

// =====================================================
// 6. MỞ TRANG CHƠI DÀNH CHO KHÁCH
// =====================================================

function openQRPlayPage() {

    if (!canUsePersonalQR()) {

        notify("Đường dẫn QR chưa sẵn sàng.");

        return;

    }

    window.open(

        personalQRData.inviteLink,

        "_blank",

        "noopener,noreferrer"

    );

}

// =====================================================
// 7. TẢI DANH SÁCH KHÁCH MỜI
// =====================================================

async function loadQRPlayers() {

    if (!canUsePersonalQR()) return;

    const userId = currentUser.id;

    const qrId = personalQRData.id;

    const requestId = ++qrRequestId;

    const tbody = document.getElementById(
        "qrPlayersBody"
    );

    if (!tbody) return;

    tbody.innerHTML = `
        <tr>
            <td colspan="7">
                Đang tải danh sách người chơi...
            </td>
        </tr>
    `;

    try {

        const players = [];

        const pageSize = 500;

        let offset = 0;

        // Tải theo từng trang để không bị giới hạn 1000 dòng

        while (true) {

            const { data, error } = await db

                .from("qr_players")

                .select(`
                    id,
                    qr_id,
                    player_name,
                    has_played,
                    selected_game,
                    prize_code,
                    prize_name,
                    amount,
                    created_at,
                    played_at
                `)

                .eq("qr_id", qrId)

                .order("created_at", {
                    ascending: false
                })

                .order("id", {
                    ascending: false
                })

                .range(
                    offset,
                    offset + pageSize - 1
                );

            if (
                currentUser?.id !== userId ||
                personalQRData?.id !== qrId ||
                requestId !== qrRequestId
            ) return;

            if (error) throw error;

            players.push(...(data || []));

            if (
                !data ||
                data.length < pageSize
            ) break;

            offset += pageSize;

        }

        qrPlayersCache = players;

        updateQRStatistics();

        filterQRPlayers();

    } catch (error) {

        if (
            currentUser?.id !== userId ||
            personalQRData?.id !== qrId ||
            requestId !== qrRequestId
        ) return;

        console.error(
            "Lỗi tải khách mời:",
            error
        );

        tbody.innerHTML = `
            <tr>
                <td colspan="7">
                    ${escapeHTML(error.message)}
                </td>
            </tr>
        `;

        notify("Không thể tải danh sách khách mời.");

    }

}

// =====================================================
// 8. CẬP NHẬT THỐNG KÊ
// =====================================================

function updateQRStatistics() {

    const totalPlayers = qrPlayersCache.length;

    const playedPlayers = qrPlayersCache.filter(
        player => player.has_played
    );

    const played = playedPlayers.length;

    const pending = totalPlayers - played;

    const totalAmount = playedPlayers.reduce(

        (sum, player) =>

            sum + Number(player.amount || 0),

        0

    );

    const statistics = {

        qrTotalPlayers: totalPlayers,

        qrPlayedPlayers: played,

        qrPendingPlayers: pending,

        qrTotalAmount: money(totalAmount)

    };

    Object.entries(statistics).forEach(

        ([id, value]) => {

            const element = document.getElementById(
                id
            );

            if (element) {

                element.textContent = value;

            }

        }

    );

}

// =====================================================
// 9. HIỂN THỊ DANH SÁCH NGƯỜI CHƠI
// =====================================================

function renderQRPlayers(players) {

    const tbody = document.getElementById(
        "qrPlayersBody"
    );

    if (!tbody) return;

    if (!players.length) {

        tbody.innerHTML = `
            <tr>
                <td colspan="7" class="qr-empty">
                    Không có người chơi phù hợp.
                </td>
            </tr>
        `;

        return;

    }

    tbody.innerHTML = players.map(

        (player, index) => {

            const gameName =

                qrGameNames[player.selected_game]

                || "Chưa chọn";

            const prizeName =

                player.prize_name

                || "—";

            const time = new Date(

                player.played_at

                || player.created_at

            ).toLocaleString("vi-VN");

            const status = player.has_played

                ? `
                    <span class="qr-status played">
                        ✓ Đã nhận thưởng
                    </span>
                `

                : `
                    <span class="qr-status pending">
                        ⏳ Chưa chơi
                    </span>
                `;

            return `
                <tr>

                    <td>
                        ${index + 1}
                    </td>

                    <td class="qr-player-name">
                        ${escapeHTML(player.player_name)}
                    </td>

                    <td>
                        ${escapeHTML(gameName)}
                    </td>

                    <td>
                        ${escapeHTML(prizeName)}
                    </td>

                    <td class="qr-player-amount">
                        ${
                            player.has_played
                            ? money(player.amount)
                            : "—"
                        }
                    </td>

                    <td>
                        ${escapeHTML(time)}
                    </td>

                    <td>
                        ${status}
                    </td>

                </tr>
            `;

        }

    ).join("");

}

// =====================================================
// 10. TÌM KIẾM VÀ LỌC NGƯỜI CHƠI
// =====================================================

function normalizeQRSearch(value) {

    return String(value || "")

        .toLowerCase()

        .normalize("NFD")

        .replace(/[\u0300-\u036f]/g, "")

        .replace(/đ/g, "d")

        .trim();

}

function filterQRPlayers() {

    if (!canUsePersonalQR()) return;

    const searchInput = document.getElementById(
        "qrSearchInput"
    );

    const statusInput = document.getElementById(
        "qrFilterStatus"
    );

    const keyword = normalizeQRSearch(

        searchInput?.value || ""

    );

    const status = statusInput?.value || "all";

    const filtered = qrPlayersCache.filter(

        player => {

            const playerName = normalizeQRSearch(

                player.player_name

            );

            const matchName = playerName.includes(
                keyword
            );

            let matchStatus = true;

            if (status === "played") {

                matchStatus = player.has_played;

            }

            if (status === "pending") {

                matchStatus = !player.has_played;

            }

            return matchName && matchStatus;

        }

    );

    renderQRPlayers(filtered);

}

// =====================================================
// 11. XÓA DỮ LIỆU QR KHỎI GIAO DIỆN KHI ĐĂNG XUẤT
// =====================================================

function clearQRData() {

    qrRequestId++;

    personalQRData = null;

    qrPlayersCache = [];

    const container = document.getElementById(
        "personalQRCode"
    );

    const input = document.getElementById(
        "qrInviteLink"
    );

    const status = document.getElementById(
        "qrStatus"
    );

    if (container) container.innerHTML = "";

    if (input) input.value = "";

    if (status) {

        status.textContent = "Chưa tải mã QR.";

    }

    updateQRStatistics();

    renderQRPlayers([]);

}

db.auth.onAuthStateChange((event, session) => {

    if (

        event === "SIGNED_OUT" ||

        (
            personalQRData &&
            session?.user?.id !== personalQRData.user_id
        )

    ) {

        clearQRData();

    }

});

// =====================================================
// KẾT THÚC HỆ THỐNG QR MỜI CHƠI
// =====================================================

// =====================================================
// NÂNG CẤP XÚC XẮC 3D - 24 PHẦN THƯỞNG
// DÁN VÀO CUỐI APP.JS CŨ
// =====================================================

const oldRenderGameVisual = renderGameVisual;
const oldPlaySelectedGame = playSelectedGame;
const oldLoadSettings = loadSettings;
const oldShowResult = showResult;

const diceDots = {
    1: [5],
    2: [1, 9],
    3: [1, 5, 9],
    4: [1, 3, 7, 9],
    5: [1, 3, 5, 7, 9],
    6: [1, 3, 4, 6, 7, 9]
};

const diceRotations = {
    1: [0, 0],
    2: [0, -90],
    3: [-90, 0],
    4: [90, 0],
    5: [0, 90],
    6: [0, 180]
};

let diceRollCount = 0;
let diceConfigOwner = null;
let diceConfigBusy = false;
let diceLoadVersion = 0;

function diceElement(id) {
    return document.getElementById(id);
}

function validDiceResult(values) {
    return Array.isArray(values)
        && values.length === 3
        && values.every(n =>
            Number.isInteger(n) && n >= 1 && n <= 6
        );
}

// =====================================================
// 1. HIỂN THỊ 3 VIÊN XÚC XẮC
// =====================================================

renderGameVisual = function(type) {

    const panel = diceElement("dice3DGame");
    const visual = diceElement("gameVisual");

    panel.hidden = type !== "dice";
    visual.hidden = type === "dice";

    if (type !== "dice") {
        return oldRenderGameVisual(type);
    }

    visual.innerHTML = "";

    diceElement("gameChoices").innerHTML = "";

    diceElement("playGameBtn").textContent =
        "🎲 ĐỔ XÚC XẮC";

    initializeDice3D();
};

function initializeDice3D() {

    diceRollCount = 0;

    document.querySelectorAll(
        "#diceArena .dice-face"
    ).forEach(face => {

        const value = Number(face.dataset.face);

        face.innerHTML = diceDots[value].map(position => `
            <span class="dice-pip"
                style="
                    grid-row:${Math.ceil(position / 3)};
                    grid-column:${(position - 1) % 3 + 1};
                ">
            </span>
        `).join("");

    });

    for (let i = 1; i <= 3; i++) {

        const cube = diceElement("diceCube" + i);
        const scene = diceElement("diceScene" + i);

        cube.style.transition = "none";

        cube.style.transform =
            "rotateX(-20deg) rotateY(25deg)";

        scene.style.transform = "";

        diceElement("diceValue" + i).textContent = "?";
    }

    diceElement("diceTotal").textContent = "0";

    diceElement("diceRewardPanel").hidden = true;

    diceElement("diceRollingStatus").textContent =
        "Sẵn sàng thử vận may!";
}

// =====================================================
// 2. PHÂN LOẠI TRÒ CHƠI
// =====================================================

playSelectedGame = async function() {

    if (selectedGame === "dice") {
        return playDice3D();
    }

    return oldPlaySelectedGame();
};

// =====================================================
// 3. ĐỔ XÚC XẮC VÀ LẤY KẾT QUẢ SUPABASE
// =====================================================

async function playDice3D() {
      if (!canPlayMainGame()) return;
    if (!currentUser || drawing ||
        selectedGame !== "dice") return;

    drawing = true;

    const button = diceElement("playGameBtn");
    const status = diceElement("diceRollingStatus");

    button.disabled = true;

    button.textContent = "ĐANG ĐỔ XÚC XẮC...";

    status.textContent = "Đang lấy kết quả...";

    diceElement("diceRewardPanel").hidden = true;

    try {

        const { data, error } =
    await mainAccountPlay("dice");

        if (error) throw error;

        const result = data;

        if (!result ||
            !validDiceResult(result.dice_result)) {

            throw new Error(
                "Kết quả xúc xắc không hợp lệ. Hãy kiểm tra lịch sử."
            );
        }

        status.textContent = "🎲 Đang đổ xúc xắc...";

        await animateDice3D(result.dice_result);

        displayDiceReward(result);

        showResult(result);

    } catch (error) {

        console.error(error);

        status.textContent = error.message;

        notify(error.message);

    } finally {

        drawing = false;

        button.disabled = false;

        button.textContent = "🎲 ĐỔ LẠI";

    }
}

// =====================================================
// 4. HIỆU ỨNG XOAY 3D
// =====================================================

async function animateDice3D(values) {

    diceRollCount++;

    const reducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
    ).matches;

    for (let i = 1; i <= 3; i++) {

        const cube = diceElement("diceCube" + i);

        const scene = diceElement("diceScene" + i);

        const value = values[i - 1];

        const [x, y] = diceRotations[value];

        const randomX = Math.random() * 20 - 10;

        const randomY = Math.random() * 30 - 15;

        const rotateX = diceRollCount * 1080 + x;

        const rotateY = diceRollCount * 1440 + y;

        diceElement("diceValue" + i).textContent = "?";

        cube.style.transition = reducedMotion
            ? "none"
            : `transform ${1.6 + i * 0.15}s
                cubic-bezier(.12,.65,.2,1)`;

        cube.style.transform = `
            rotateX(${rotateX}deg)
            rotateY(${rotateY}deg)
        `;

        scene.style.transition = reducedMotion
            ? "none"
            : "transform 1.8s ease-out";

        scene.style.transform = `
            translate(${randomX}px, ${randomY}px)
        `;
    }

    await new Promise(resolve =>
        setTimeout(resolve, reducedMotion ? 0 : 2150)
    );

    values.forEach((value, index) => {

        diceElement(
            "diceValue" + (index + 1)
        ).textContent = value;

    });

    diceElement("diceTotal").textContent =
        values.reduce((sum, value) => sum + value, 0);
}

// =====================================================
// 5. HIỂN THỊ PHẦN THƯỞNG
// =====================================================

function displayDiceReward(result) {

    diceElement("diceRewardName").textContent =
        result.prize_name;

    diceElement("diceRewardAmount").textContent =
        money(result.amount);

    diceElement("diceRewardMessage").textContent =
        result.message || "";

    diceElement("diceRewardPanel").hidden = false;

    diceElement("diceRollingStatus").textContent =
        "🎉 Đã có kết quả!";
}

// =====================================================
// 6. MODAL KẾT QUẢ XÚC XẮC
// =====================================================

showResult = function(result) {

    const details = diceElement("resultDiceDetails");

    const values = result.dice_result;

    const isDice = validDiceResult(values);

    details.hidden = !isDice;

    if (isDice) {

        const symbols = [
            "⚀", "⚁", "⚂",
            "⚃", "⚄", "⚅"
        ];

        diceElement("resultDiceFaces").textContent =
            values.map(value =>
                symbols[value - 1]
            ).join(" ");

        diceElement("resultDiceTotal").textContent =
            values.reduce((sum, value) =>
                sum + value, 0
            );
    }

    oldShowResult(result);
};

// =====================================================
// 7. PHÂN LOẠI TRANG CÀI ĐẶT
// =====================================================

loadSettings = async function() {

    const gameType =
        diceElement("settingsGameSelect").value;

    const isDice = gameType === "dice";

    diceElement("normalSettingsPanel").hidden = isDice;

    diceElement("diceSettingsPanel").hidden = !isDice;

    if (isDice) {

        return loadDiceSettings();

    }

    return oldLoadSettings();
};

// =====================================================
// 8. KHÓA NÚT CÀI ĐẶT
// =====================================================

function disableDiceSettings(disabled) {

    [
        "saveDiceSettingsBtn",
        "resetDiceWeightsBtn",
        "reloadDiceSettingsBtn"
    ].forEach(id => {

        diceElement(id).disabled = disabled;

    });
}

// =====================================================
// 9. TẢI 24 PHẦN THƯỞNG
// =====================================================

async function loadDiceSettings() {

    if (!currentUser || diceConfigBusy) return;

    const owner = currentUser.id;

    const version = ++diceLoadVersion;

    const body = diceElement("diceSettingsBody");

    const message = diceElement("diceSettingsMessage");

    diceConfigOwner = null;

    disableDiceSettings(true);

    message.textContent = "";

    body.innerHTML = `
        <tr>
            <td colspan="6">
                Đang tải 24 phần thưởng...
            </td>
        </tr>
    `;

    try {

        const { data, error } = await db.rpc(
            "get_dice_settings"
        );

        if (error) throw error;

        if (version !== diceLoadVersion ||
            currentUser?.id !== owner) return;

        if (!Array.isArray(data) ||
            data.length !== 24) {

            throw new Error(
                "Không nhận được đủ 24 phần thưởng."
            );
        }

        body.innerHTML = data.map((item, index) => {

            const values = [
                Number(item.dice_1),
                Number(item.dice_2),
                Number(item.dice_3)
            ];

            const symbols = [
                "⚀", "⚁", "⚂",
                "⚃", "⚄", "⚅"
            ];

            const faces = values.map(value =>
                symbols[value - 1]
            ).join(" ");

            return `
                <tr data-combination-id="${Number(item.combination_id)}">

                    <td>${index + 1}</td>

                    <td>

                        <div class="dice-setting-faces">
                            ${faces}
                        </div>

                        <small>
                            ${values.join(" - ")}
                        </small>

                    </td>

                    <td>

                        <input
                            class="dice-name-input"
                            maxlength="200"
                            value="${escapeHTML(item.prize_name)}"
                        >

                    </td>

                    <td>

                        <input
                            class="dice-amount-input"
                            type="number"
                            min="0"
                            max="2147483647"
                            step="1"
                            value="${Number(item.amount)}"
                        >

                    </td>

                    <td>

                        <input
                            class="dice-weight-input"
                            type="number"
                            min="0"
                            max="1000000"
                            step="any"
                            value="${Number(item.weight)}"
                            oninput="updateDiceProbability()"
                        >

                    </td>

                    <td class="dice-probability">
                        0%
                    </td>

                </tr>
            `;

        }).join("");

        diceConfigOwner = owner;

        updateDiceProbability();

    } catch (error) {

        if (version === diceLoadVersion &&
            currentUser?.id === owner) {

            message.textContent = error.message;

        }

    } finally {

        if (version === diceLoadVersion &&
            currentUser?.id === owner) {

            disableDiceSettings(!diceConfigOwner);

            diceElement(
                "reloadDiceSettingsBtn"
            ).disabled = false;

        }
    }
}

// =====================================================
// 10. TỰ ĐỘNG TÍNH TỶ LỆ
// =====================================================

function updateDiceProbability() {

    const rows = [
        ...document.querySelectorAll(
            "#diceSettingsBody tr[data-combination-id]"
        )
    ];

    const weights = rows.map(row => {

        const value = Number(
            row.querySelector(
                ".dice-weight-input"
            ).value
        );

        return Number.isFinite(value) && value >= 0
            ? value
            : 0;

    });

    const total = weights.reduce(
        (sum, value) => sum + value, 0
    );

    rows.forEach((row, index) => {

        const probability = total > 0
            ? weights[index] / total * 100
            : 0;

        row.querySelector(
            ".dice-probability"
        ).textContent =
            probability.toFixed(4) + "%";

    });

    diceElement("diceSettingsCount").textContent =
        rows.length;

    diceElement("diceActiveCount").textContent =
        weights.filter(value => value > 0).length;

    diceElement("diceTotalWeight").textContent =
        total.toLocaleString("vi-VN");

    diceElement("diceTotalProbability").textContent =
        total > 0 ? "100%" : "0%";
}

// =====================================================
// 11. CHIA ĐỀU 24 PHẦN THƯỞNG
// =====================================================

function resetDiceWeights() {

    if (!currentUser || diceConfigBusy ||
        diceConfigOwner !== currentUser.id) return;

    document.querySelectorAll(
        "#diceSettingsBody .dice-weight-input"
    ).forEach(input => {

        input.value = 1;

    });

    updateDiceProbability();

    diceElement("diceSettingsMessage").textContent =
        "Đã chia đều 24 giải. Nhấn LƯU để áp dụng.";

    notify("Mỗi giải có tỷ lệ khoảng 4,1667%.");
}

// =====================================================
// 12. LƯU CÀI ĐẶT 24 PHẦN THƯỞNG
// =====================================================

async function saveDiceSettings() {

    if (!currentUser || diceConfigBusy ||
        diceConfigOwner !== currentUser.id) return;

    const owner = currentUser.id;

    const message =
        diceElement("diceSettingsMessage");

    const rows = [
        ...document.querySelectorAll(
            "#diceSettingsBody tr[data-combination-id]"
        )
    ];

    const settings = rows.map(row => ({

        combination_id:
            Number(row.dataset.combinationId),

        prize_name:
            row.querySelector(
                ".dice-name-input"
            ).value.trim(),

        amount:
            row.querySelector(
                ".dice-amount-input"
            ).valueAsNumber,

        weight:
            row.querySelector(
                ".dice-weight-input"
            ).valueAsNumber

    }));

    if (settings.length !== 24) {

        message.textContent =
            "Phải có đủ 24 phần thưởng.";

        return;
    }

    const invalid = settings.some(item =>

        !item.prize_name ||

        item.prize_name.length > 200 ||

        !Number.isInteger(item.amount) ||

        item.amount < 0 ||

        item.amount > 2147483647 ||

        !Number.isFinite(item.weight) ||

        item.weight < 0 ||

        item.weight > 1000000

    );

    if (invalid) {

        message.textContent =
            "Tên, số tiền hoặc trọng số không hợp lệ.";

        return;
    }

    const totalWeight = settings.reduce(
        (sum, item) => sum + item.weight, 0
    );

    if (totalWeight <= 0) {

        message.textContent =
            "Phải có ít nhất một giải có trọng số lớn hơn 0.";

        return;
    }

    diceConfigBusy = true;

    disableDiceSettings(true);

    message.textContent = "Đang lưu cài đặt...";

    try {

        const { data, error } = await db.rpc(
            "save_dice_settings",
            {
                p_settings: settings
            }
        );

        if (error) throw error;

        if (data?.success !== true) {

            throw new Error(
                data?.message || "Không thể lưu cài đặt."
            );
        }

        if (currentUser?.id === owner) {

            message.textContent =
                "🎉 Đã lưu thành công 24 phần thưởng!";

            notify("Đã lưu tỷ lệ xúc xắc!");

        }

    } catch (error) {

        if (currentUser?.id === owner) {

            message.textContent = error.message;

        }

    } finally {

        diceConfigBusy = false;

        disableDiceSettings(
            diceConfigOwner !== currentUser?.id
        );

    }
}

// =====================================================
// END - XÚC XẮC 3D
// =====================================================
// ===========================================
// HIỆU ỨNG XÉ LÌ XÌ TẾT 2027
// ===========================================
let lixiOpening = false;
async function animateLixiOpen(result) {

    const popup = document.getElementById("lixiPopup");

    const top = document.getElementById("lixiTop");

    const moneyBox = document.getElementById("lixiMoney");

    const amount = document.getElementById("lixiAmount");

    const instruction =
        document.getElementById("lixiInstruction");

    const openBtn =
        document.getElementById("lixiOpenBtn");

    const cancelBtn =
        document.getElementById("lixiCancelBtn");

    // Kiểm tra giao diện

    if (
        !popup ||
        !top ||
        !moneyBox ||
        !amount ||
        !instruction ||
        !openBtn ||
        !cancelBtn
    ) {
        console.warn("Thiếu giao diện lì xì");
        return;
    }

    return new Promise(resolve => {

        let startX = null;
        let torn = false;

        lixiOpening = true;

        // Đặt lại trạng thái

        top.classList.remove("torn");

        moneyBox.classList.remove("show-money");

        top.style.transform = "";

        amount.textContent = "";

        cancelBtn.hidden = true;

        openBtn.disabled = false;

        openBtn.textContent = "XÉ BAO →";

        instruction.textContent =
            "Kéo sang phải để xé phong bao";

        const wrapper =
            popup.querySelector(".lixi-big-wrapper");

        if (!popup.open) {
            popup.showModal();
        }

        popup.oncancel = event => {
            event.preventDefault();
        };

        // ===================================
        // THỰC HIỆN XÉ PHONG BAO
        // ===================================

        function tearLixi() {

            if (torn) return;

            torn = true;

            openBtn.disabled = true;

            openBtn.textContent = "ĐANG MỞ...";

            instruction.textContent =
                "Đang mở phong bao may mắn...";

            top.style.transform = "";

            // Hiệu ứng xé

            top.classList.add("torn");

            // Hiệu ứng rung điện thoại

            if (navigator.vibrate) {

                navigator.vibrate([80, 40, 100]);

            }

            // Hiển thị tờ tiền sau khi xé

            setTimeout(() => {

                amount.textContent =
                    Number(result.amount || 0)
                        .toLocaleString("vi-VN") + "đ";

                moneyBox.classList.add("show-money");

                instruction.textContent =
                    "🎉 Chúc mừng bạn!";

            }, 650);

            // Hoàn thành hiệu ứng

            setTimeout(() => {

                openBtn.disabled = false;

                openBtn.textContent = "🎁 NHẬN THƯỞNG";

                openBtn.onclick = () => {

                    lixiOpening = false;

                    popup.oncancel = null;

                    popup.close();

                    resolve();

                };

            }, 2000);

        }

        // Xé bằng nút bấm

        openBtn.onclick = tearLixi;

        // ===================================
        // XÉ BẰNG CHUỘT VÀ CẢM ỨNG
        // ===================================

        if (wrapper) {

            wrapper.onpointerdown = event => {

                if (torn || !event.isPrimary) return;

                startX = event.clientX;

                wrapper.setPointerCapture(
                    event.pointerId
                );

            };

            wrapper.onpointermove = event => {

                if (startX === null || torn) return;

                const distance = Math.max(
                    0,
                    event.clientX - startX
                );

                top.style.transform = `
                    translateX(${distance * 0.5}px)
                    rotate(${distance * 0.08}deg)
                `;

                if (distance >= 80) {

                    tearLixi();

                }

            };

            wrapper.onpointerup =
            wrapper.onpointercancel = () => {

                startX = null;

                if (!torn) {

                    top.style.transform = "";

                }

            };

        }

    });

}
// ============================================
// QUẢN LÝ THỜI GIAN QR
// ============================================

let qrExpireTime = 0;

let qrManagementBusy = false;

let qrLastRefresh = 0;

let qrSettingsOwner = null;

// ============================================
// CẬP NHẬT THÔNG TIN QR
// ============================================

function updateQRManagement(data) {

    if (!data || !currentUser) return;

    if (data.user_id !== currentUser.id) return;

    const input =
        document.getElementById("qrTimeInput");

    const unit =
        document.getElementById("qrTimeUnit");

    // Đồng bộ thời gian máy chủ

    qrExpireTime =
        Date.now() +
        new Date(data.expires).getTime() -
        new Date(data.server_time).getTime();

    // Hiển thị thời gian đã cài đặt

    if (qrSettingsOwner !== currentUser.id) {

        input.value = data.minutes;

        unit.value = "60";

        qrSettingsOwner = currentUser.id;

    }

    qrLastRefresh = Date.now();

    updateQRCountdown();

}

// ============================================
// ĐỒNG HỒ ĐẾM NGƯỢC
// ============================================

function updateQRCountdown() {

    if (
        !currentUser ||
        !personalQRData ||
        personalQRData.user_id !== currentUser.id
    ) return;

    const countdown =
        document.getElementById("qrCountdown");

    const scanCount =
        document.getElementById("qrScanCount");

    const progress =
        document.getElementById("qrProgressBar");

    const status =
        document.getElementById("qrStatus");

    const qrImage =
        document.querySelector(
            "#qrPage .qr-image-wrapper"
        );

    const linkInput =
        document.getElementById("qrInviteLink");

    if (!countdown || !scanCount || !progress) return;

    const remaining = Math.max(
        0,
        Math.ceil(
            (qrExpireTime - Date.now()) / 1000
        )
    );

    const hours = Math.floor(remaining / 3600);

    const minutes = Math.floor(
        (remaining % 3600) / 60
    );

    const seconds = remaining % 60;

    const format = number =>
        String(number).padStart(2, "0");

    const used = Number(
        personalQRData.used || 0
    );

    // Hiển thị lượt quét

    scanCount.textContent =
        used + " / 50";

    progress.style.width =
        Math.min(100, used / 50 * 100) + "%";

    // Kiểm tra mã còn hiệu lực

    const isActive =
        remaining > 0 &&
        personalQRData.active;

    if (isActive) {

        countdown.textContent =
            format(hours) + ":" +
            format(minutes) + ":" +
            format(seconds);

        countdown.classList.remove("qr-expired");

        countdown.classList.toggle(
            "qr-warning",
            remaining <= 60
        );

        if (qrImage) {

            qrImage.style.removeProperty("display");

        }

        linkInput.value =
            personalQRData.inviteLink;

        status.textContent =
            "🟢 Mã QR đang hoạt động";

    } else {

        countdown.textContent =
            "ĐÃ HẾT HẠN";

        countdown.classList.add("qr-expired");

        if (qrImage) {

            qrImage.style.display = "none";

        }

        linkInput.value = "";

        status.textContent =
            "🔴 Mã QR đã hết hạn. Hãy tạo mã mới.";

    }

    // Khóa nút tải, sao chép và mở mã cũ

    document.querySelectorAll(
        "#qrPage .qr-main-card > .qr-actions button"
    ).forEach(button => {

        button.disabled = !isActive;

    });

}

// ============================================
// TẠO MÃ QR MỚI
// ============================================

async function renewMyQR() {

    if (
        !currentUser ||
        !personalQRData ||
        qrManagementBusy
    ) return;

    if (personalQRData.user_id !== currentUser.id) return;

    const input =
        document.getElementById("qrTimeInput");

    const unit =
        document.getElementById("qrTimeUnit");

    const button =
        document.getElementById("renewQRBtn");

    const seconds =
    Number(input.value) * Number(unit.value);

const minutes = seconds / 60;
    if (
        !Number.isInteger(minutes) ||
        minutes < 1 ||
        minutes > 525600
    ) {

        notify(
            "Thời gian phải từ 1 phút đến 365 ngày."
        );

        return;

    }

    const confirmed = confirm(
        "Bạn muốn tạo mã QR mới?\\n" +
        "Mã cũ sẽ hết hiệu lực."
    );

    if (!confirmed) return;

    const owner = currentUser.id;

    qrManagementBusy = true;

    button.disabled = true;

    button.textContent = "ĐANG TẠO MÃ...";

    try {

        const { data, error } = await db.rpc(
            "qr_panel",
            {
                p_minutes: minutes,
                p_clear: false
            }
        );

        if (error) throw error;

        if (currentUser?.id !== owner) return;

        if (!data?.active) {

            throw new Error(
                "Mã QR đang bị khóa."
            );

        }

        await loadQRPage();

        notify("Đã tạo mã QR mới thành công!");

    } catch (error) {

        notify(error.message);

    } finally {

        qrManagementBusy = false;

        button.disabled = false;

        button.textContent =
            "🔄 TẠO MÃ QR MỚI";

    }

}
// ============================================
// ĐỒNG BỘ MÃ QR VỚI SUPABASE
// ============================================

async function refreshQRManagement() {

    if (
        !currentUser ||
        !personalQRData ||
        qrManagementBusy
    ) return;

    if (personalQRData.user_id !== currentUser.id) return;

    const owner = currentUser.id;

    const previousQR = personalQRData;

    qrManagementBusy = true;

    try {

        const { data, error } = await db.rpc(
            "qr_panel",
            {
                p_minutes: null,
                p_clear: false
            }
        );

        if (error) throw error;

        if (
            currentUser?.id !== owner ||
            personalQRData !== previousQR
        ) return;

        if (!data) return;

        // Mã QR đã được máy chủ thay đổi

        if (
            data.qr_token !== personalQRData.qr_token ||
            !data.active
        ) {

            await loadQRPage();

            if (data.active) {

                notify("Mã QR mới đã được cập nhật!");

            }

            return;

        }

        const oldCount = personalQRData.used;

        Object.assign(personalQRData, data);

        updateQRManagement(data);

        // Có lượt quét mới

        if (oldCount !== data.used) {

            await loadQRPlayers();

        }

    } catch (error) {

        console.error(
            "Lỗi đồng bộ QR:",
            error.message
        );

    } finally {

        qrManagementBusy = false;

        qrLastRefresh = Date.now();

    }

}

// Cập nhật đồng hồ mỗi giây

setInterval(() => {

    const qrPage =
        document.getElementById("qrPage");

    if (
        !qrPage ||
        !qrPage.classList.contains("active") ||
        document.hidden ||
        !currentUser ||
        !personalQRData
    ) return;

    updateQRCountdown();

    // Đồng bộ Supabase mỗi 5 giây

    if (Date.now() - qrLastRefresh >= 5000) {

        refreshQRManagement();

    }

}, 1000);
async function deleteQRHistory() {

    if (!currentUser || !personalQRData) return;

    const confirmed = confirm(
    "Bạn có chắc chắn muốn xóa toàn bộ lịch sử người chơi?\n\n" +
    "Bao gồm cả người đã chơi và chưa chơi.\n" +
    "Dữ liệu đã xóa không thể khôi phục."
);

    if (!confirmed) return;

    const button =
        document.getElementById("deleteQRHistoryBtn");

    button.disabled = true;
    button.textContent = "ĐANG XÓA...";

    try {

        const { data, error } =
            await db.rpc("delete_qr_history");

        if (error) throw error;

        qrPlayersCache = [];

        updateQRStatistics();

        renderQRPlayers([]);

        await loadQRPlayers();

        notify(
            "Đã xóa lịch sử của " +
            data +
            " người chơi."
        );

    } catch (error) {

        notify("Lỗi: " + error.message);

    } finally {

        button.disabled = false;

        button.textContent =
            "🗑️ XÓA LỊCH SỬ NGƯỜI CHƠI";

    }

}
// ===========================================
// QUẢN LÝ LƯỢT CHƠI TRANG CHÍNH
// ===========================================

function getPlayLimitKey() {

    if (!currentUser) return null;

    return "tet2027_play_limit_" + currentUser.id;

}

// Lấy cài đặt từng tài khoản

function getPlayLimitSettings() {

    const key = getPlayLimitKey();

    const defaultSettings = {

        unlimited: true,

        limit: 10,

        used: 0

    };

    if (!key) return defaultSettings;

    try {

        const saved = JSON.parse(
            localStorage.getItem(key)
        );

        if (
            saved &&
            typeof saved.unlimited === "boolean" &&
            Number.isInteger(saved.limit) &&
            saved.limit > 0 &&
            Number.isInteger(saved.used) &&
            saved.used >= 0
        ) {

            return saved;

        }

    } catch (error) {

        console.error(error);

    }

    return defaultSettings;

}

// ===========================================
// QUẢN LÝ LƯỢT CHƠI BẰNG SUPABASE
// ===========================================

const mainQuota = {

    busy: false,

    owner: null,

    state: null,

    requestId: 0

};

// ===========================================
// HIỂN THỊ LƯỢT CHƠI
// ===========================================

function paintMainQuota(userId, settings) {

    if (currentUser?.id !== userId) return;

    mainQuota.owner = userId;

    mainQuota.state = settings;

    const toggle =
        document.getElementById("unlimitedPlay");

    const input =
        document.getElementById("playLimitInput");

    const panel =
        document.getElementById("playLimitSettings");

    const remaining =
        document.getElementById("remainingMainPlays");

    if (!toggle || !input || !panel || !remaining) {
        return;
    }

    toggle.checked = settings.unlimited;

    input.value = settings.limit;

    panel.hidden = settings.unlimited;

    remaining.classList.remove(
        "no-plays",
        "unlimited-active"
    );

    // Chế độ vô hạn

    if (settings.unlimited) {

        remaining.textContent =
            "♾️ Không giới hạn lượt chơi";

        remaining.classList.add(
            "unlimited-active"
        );

        return;

    }

    // Chế độ giới hạn

    const total =
        Number(settings.limit) +
        Number(settings.bonus);

    remaining.textContent =
        "🎮 Lượt chơi còn lại: " +
        settings.left +
        " / " +
        total;

    if (settings.bonus > 0) {

        remaining.textContent +=
            " (+" +
            settings.bonus +
            " lượt thưởng)";

    }

    if (settings.left <= 0) {

        remaining.classList.add("no-plays");

    }

}

// ===========================================
// ĐỒNG BỘ LƯỢT CHƠI VỚI SUPABASE
// ===========================================

async function syncMainQuota(action = "init") {

    const userId = currentUser?.id;

    if (!userId) return false;

    const toggle =
        document.getElementById("unlimitedPlay");

    const input =
        document.getElementById("playLimitInput");

    const remaining =
        document.getElementById("remainingMainPlays");

    if (!toggle || !input || !remaining) {

        return false;

    }

    if (
        action !== "init" &&
        (drawing || mainQuota.busy)
    ) {

        if (mainQuota.owner === userId) {

            paintMainQuota(
                userId,
                mainQuota.state
            );

        }

        return false;

    }

    const requestId = ++mainQuota.requestId;

    mainQuota.busy = true;

    const controls = document.querySelectorAll(
        ".play-limit-panel input, " +
        ".play-limit-panel button"
    );

    controls.forEach(control => {

        control.disabled = true;

    });

    remaining.textContent =
        "⏳ Đang đồng bộ lượt chơi...";

    try {

        // Lấy dữ liệu cũ trên trình duyệt

        const oldSettings = getPlayLimitSettings();

        const limit = action === "save"

            ? Number(input.value)

            : oldSettings.limit;

        if (
            !Number.isInteger(limit) ||
            limit < 1 ||
            limit > 100000
        ) {

            throw new Error(
                "Số lượt phải từ 1 đến 100.000."
            );

        }

        const { data, error } = await db.rpc(

            "main_limits",

            {

                p_action: action,

                p_unlimited:
                    action === "toggle"

                        ? toggle.checked

                        : oldSettings.unlimited,

                p_limit: limit,

                p_used: oldSettings.used

            }

        );

        if (
            currentUser?.id !== userId ||
            requestId !== mainQuota.requestId
        ) {

            return false;

        }

        if (error) throw error;

        paintMainQuota(userId, data);

        if (action === "toggle") {

            notify(

                data.unlimited

                    ? "♾️ Đã bật vô hạn lượt chơi!"

                    : "Đã bật giới hạn lượt chơi!"

            );

        }

        if (action === "save") {

            notify("Đã lưu số lượt chơi!");

        }

        if (action === "reset") {

            notify("Đã đặt lại lượt chơi!");

        }

        return true;

    } catch (error) {

        console.error("Lỗi lượt chơi:", error);

        if (
            currentUser?.id === userId &&
            requestId === mainQuota.requestId
        ) {

            if (mainQuota.owner === userId) {

                paintMainQuota(
                    userId,
                    mainQuota.state
                );

            } else {

                remaining.textContent =
                    "❌ Không thể tải lượt chơi";

            }

            notify(error.message);

        }

        return false;

    } finally {

        if (requestId === mainQuota.requestId) {

            mainQuota.busy = false;

            controls.forEach(control => {

                control.disabled = false;

            });

        }

    }

}

// ===========================================
// TẢI THÔNG TIN LƯỢT CHƠI
// ===========================================

function updatePlayLimitUI() {

    return syncMainQuota("init");

}

// ===========================================
// BẬT TẮT VÔ HẠN
// ===========================================

function toggleUnlimitedPlay() {

    return syncMainQuota("toggle");

}

// ===========================================
// LƯU GIỚI HẠN
// ===========================================

function savePlayLimit() {

    return syncMainQuota("save");

}

// ===========================================
// ĐẶT LẠI LƯỢT CHƠI
// ===========================================

function resetPlayLimit() {

    const confirmed = confirm(
        "Bạn muốn đặt lại lượt chơi?\n" +
        "Các lượt thưởng còn dư cũng sẽ được đặt lại."
    );

    if (!confirmed) return;

    return syncMainQuota("reset");

}

// ===========================================
// KIỂM TRA TRƯỚC KHI CHƠI
// ===========================================

function canPlayMainGame() {

    if (!currentUser) return false;

    if (mainQuota.busy) {

        notify("Đang đồng bộ lượt chơi...");

        return false;

    }

    return true;

}

// ===========================================
// NHẬN THƯỞNG VÀ TRỪ LƯỢT TRÊN SUPABASE
// ===========================================

async function mainAccountPlay(

    game,

    round = null,

    slot = null

) {

    const userId = currentUser?.id;

    if (!userId || mainQuota.busy) {

        return {

            error: new Error(
                "Vui lòng chờ đồng bộ lượt chơi."
            )

        };

    }

    if (mainQuota.owner !== userId) {

        const loaded = await syncMainQuota();

        if (!loaded) {

            return {

                error: new Error(
                    "Không tải được lượt chơi."
                )

            };

        }

    }

    if (currentUser?.id !== userId) {

        return {
            error: new Error("Phiên đăng nhập đã thay đổi.")
        };

    }

    const response = await db.rpc(

        "main_play",

        {

            p_game: game,

            p_round: round,

            p_slot: slot

        }

    );

    if (currentUser?.id !== userId) {

        return {
            error: new Error("Phiên đăng nhập đã thay đổi.")
        };

    }

    if (response.error) {

        await syncMainQuota();

        return response;

    }

    // Cập nhật lượt ngay khi nhận kết quả

    paintMainQuota(

        userId,

        response.data.main_state

    );

    return response;

}
// ============================================
// TẾT 2027 - XỬ LÝ PHẦN THƯỞNG PHỤ
// ============================================

(() => {

    const originalShowResult = showResult;

    const originalCloseResult = closeResult;

    const originalSyncQuota = syncMainQuota;

    const modal =
        document.getElementById("resultModal");

    const resultTitle =
        document.getElementById("resultPrizeName");

    const resultAmount =
        document.getElementById("resultAmount");

    const gameStatus =
        document.getElementById("gameStatus");

    const rewardButton =
        modal.querySelector(
            'button[onclick*="closeResult"]'
        );

    const originalButtonText =
        rewardButton.textContent.trim();

    let pendingReward = null;

    let claimingReward = false;

    let checkRequest = 0;


    // ========================================
    // ĐẶT LẠI GIAO DIỆN
    // ========================================

    function resetBonusModal() {

        pendingReward = null;

        rewardButton.disabled = false;

        rewardButton.textContent =
            originalButtonText;

        modal.classList.remove("bonus-result");

        resultAmount.style.removeProperty(
            "display"
        );

        resultAmount.style.removeProperty(
            "font-size"
        );

        resultAmount.style.removeProperty(
            "line-height"
        );

        originalCloseResult();

    }


    // ========================================
    // HIỂN THỊ PHẦN THƯỞNG PHỤ
    // ========================================

    function showBonusReward(result, ownerId) {

        if (!ownerId) return;

        if (currentUser?.id !== ownerId) return;

        if (pendingReward?.id === result.claim_id) {
            return;
        }

        pendingReward = {

            id: result.claim_id,

            owner: ownerId,

            code: result.prize_code

        };

        const code = result.prize_code;

        let title = "";

        let description = "";

        // Ẩn kết quả xúc xắc cũ

        const diceDetails =
            document.getElementById(
                "resultDiceDetails"
            );

        if (diceDetails) {

            diceDetails.hidden = true;

        }

        // ====================================
        // PHÂN LOẠI PHẦN THƯỞNG
        // ====================================

        switch (code) {

            case "wheel_plus_1":

                title = "🎉 +1 LƯỢT QUAY";

                description =
                    "Bạn nhận được thêm 1 lượt chơi!";

                break;


            case "wheel_plus_2":

                title = "🎊 +2 LƯỢT QUAY";

                description =
                    "Bạn nhận được thêm 2 lượt chơi!";

                break;


            case "wheel_double":

                title = "💰 X2 TIỀN THƯỞNG";

                description =
                    "Lần tiếp theo trúng tiền trên vòng quay sẽ được nhân đôi!";

                break;


            case "wheel_lucky_wish":

                title = "🧧 LỘC XUÂN MAY MẮN";

                description =

                    (result.message ||
                        "Chúc bạn năm mới an khang thịnh vượng!")

                    + "\n\n🎁 Nhận thêm 1 lượt chơi!";

                break;


            case "box_plus_1":

                title = "🎁 +1 LƯỢT MỞ HỘP";

                description =
                    "Bạn nhận được thêm 1 lượt chơi!";

                break;


            case "box_plus_2":

                title = "🎁 +2 LƯỢT MỞ HỘP";

                description =
                    "Bạn nhận được thêm 2 lượt chơi!";

                break;


            default:

                title = "🎉 PHẦN THƯỞNG ĐẶC BIỆT";

                description =
                    result.prize_name || "";

        }

        // Chế độ vô hạn

        if (
            result.was_unlimited &&
            code !== "wheel_double"
        ) {

            description =

                (code === "wheel_lucky_wish"
                    ? (result.message || "") + "\n\n"
                    : "")

                + "♾️ Bạn đang chơi ở chế độ vô hạn!";

        }

        // Hiển thị bảng kết quả

        modal.classList.add("bonus-result");

        resultTitle.textContent = title;

        resultAmount.textContent = description;

        resultAmount.style.display = "block";

        rewardButton.disabled = false;

        rewardButton.textContent =
            "🎁 NHẬN THƯỞNG";

        gameStatus.textContent =
            "🎉 Bạn có phần thưởng đang chờ nhận!";

        modal.hidden = false;

        rewardButton.focus();

        // Pháo hoa

        if (typeof launchConfetti === "function") {

            launchConfetti();

        }

    }


    // ========================================
    // KẾT NỐI VỚI HÀM HIỂN THỊ KẾT QUẢ CŨ
    // ========================================

    showResult = function(result) {

        if (!result) return;

        // Phần thưởng phụ

        if (result.claim_id) {

            showBonusReward(
                result,
                currentUser?.id
            );

            return;

        }

        // Phần thưởng tiền mặt

        originalShowResult(result);

        // Không hiện 0đ khi trúng may mắn

        if (

            (
                result.game_type === "wheel" ||
                result.game_type === "box"
            )

            && Number(result.amount) === 0

        ) {

            resultAmount.style.display = "none";

        }

    };


    // ========================================
    // NHẤN NÚT NHẬN THƯỞNG
    // ========================================

    closeResult = async function() {

        // Phần thưởng thông thường

        if (!pendingReward) {

            resetBonusModal();

            return;

        }

        if (claimingReward) return;

        const reward = pendingReward;

        if (currentUser?.id !== reward.owner) {

            resetBonusModal();

            return;

        }

        claimingReward = true;

        rewardButton.disabled = true;

        rewardButton.textContent =
            "⏳ ĐANG NHẬN THƯỞNG...";

        try {

            const { data, error } = await db.rpc(

                "main_reward",

                {

                    p_id: reward.id

                }

            );

            if (error) throw error;

            if (
                currentUser?.id !== reward.owner ||
                pendingReward !== reward
            ) {

                return;

            }

            // Cập nhật số lượt mới

            paintMainQuota(

                reward.owner,

                data.main_state

            );

            resetBonusModal();

            let message = "";

            if (!data.claimed) {

                message =
                    "Phần thưởng này đã được xử lý.";

            } else if (
                reward.code === "wheel_double"
            ) {

                message =
                    "💰 Đã kích hoạt X2 tiền thưởng!";

            } else if (data.added > 0) {

                message =
                    "🎉 Đã cộng thêm " +
                    data.added +
                    " lượt chơi!";

            } else {

                message =
                    "♾️ Đã nhận thưởng ở chế độ vô hạn!";

            }

            gameStatus.textContent = message;

            notify(message);

            if (data.pending) {

                showBonusReward(
                    data.pending,
                    reward.owner
                );

            }

        } catch (error) {

            console.error(
                "Lỗi nhận thưởng:",
                error
            );

            if (pendingReward === reward) {

                rewardButton.disabled = false;

                rewardButton.textContent =
                    "🔄 THỬ NHẬN LẠI";

                notify(error.message);

            }

        } finally {

            claimingReward = false;

        }

    };


    // ========================================
    // KHÔI PHỤC PHẦN THƯỞNG KHI TẢI LẠI WEB
    // ========================================

    syncMainQuota = async function(action = "init") {

        const ownerId = currentUser?.id;

        const requestId = ++checkRequest;

        if (
            pendingReward &&
            pendingReward.owner !== ownerId
        ) {

            resetBonusModal();

        }

        const success =
            await originalSyncQuota(action);

        if (
            !success ||
            !ownerId ||
            currentUser?.id !== ownerId ||
            action !== "init" ||
            claimingReward
        ) {

            return success;

        }

        const { data, error } = await db.rpc(

            "main_reward",

            {

                p_id: null

            }

        );

        if (
            requestId !== checkRequest ||
            currentUser?.id !== ownerId ||
            claimingReward
        ) {

            return success;

        }

        if (error) {

            notify(error.message);

            return success;

        }

        if (data.pending) {

            showBonusReward(

                data.pending,

                ownerId

            );

        } else if (pendingReward) {

            resetBonusModal();

        }

        return success;

    };


    // Xóa giao diện thưởng khi đổi tài khoản

    db.auth.onAuthStateChange((event, session) => {

        if (
            pendingReward &&
            session?.user?.id !== pendingReward.owner
        ) {

            resetBonusModal();

        }

    });

})();
// Máy quay tài lộc trên trang tài khoản
(() => {
    const renderCu = renderGameVisual;
    const choiCu = playSelectedGame;

    const bieuTuong = ["🌼", "🧧", "🍊", "🏮", "🪙", "💰"];

    // Thứ tự khớp với slot_combo từ 1 đến 24 trong Supabase.
    const boKetQua = [
        "012", "123", "234", "345", "450", "501",
        "001", "112", "223", "334", "445", "550",
        "010", "121", "232", "343", "454", "505",
        "000", "111", "222", "333", "444", "555"
    ];

    let dangQuay = false;

    renderGameVisual = function (loai) {
        if (loai !== "slot") return renderCu(loai);

        document.getElementById("gameChoices").replaceChildren();
        document.getElementById("gameVisual").innerHTML = `
            <div class="may-tai-loc">
                <div class="khung-cuon" aria-hidden="true">
                    ${[1, 2, 5].map(i => `
                        <div class="o-cuon">
                            <div class="dai-cuon"><span>${bieuTuong[i]}</span></div>
                        </div>
                    `).join("")}
                </div>
                <button class="can-quay" type="button" aria-label="Kéo cần quay">
                    <span></span>
                </button>
            </div>
        `;

        const nut = document.getElementById("playGameBtn");
        nut.disabled = false;
        nut.textContent = "🎰 QUAY NGAY";
        document.querySelector(".can-quay").onclick = () => nut.click();
    };

    async function dungCuon(dai, viTri, thuTu) {
        const hinhCu = dai.firstElementChild.textContent;
        const hinhMoi = bieuTuong[Number(viTri)];
        const giamChuyenDong = window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        ).matches;

        if (giamChuyenDong || typeof dai.animate !== "function") {
            dai.firstElementChild.textContent = hinhMoi;
            return;
        }

        const dayHinh = [hinhCu];
        for (let i = 0; i < 12 + thuTu * 4; i++) {
            dayHinh.push(bieuTuong[(i + thuTu) % bieuTuong.length]);
        }
        dayHinh.push(hinhMoi);

        dai.replaceChildren(...dayHinh.map(hinh => {
            const o = document.createElement("span");
            o.textContent = hinh;
            return o;
        }));

        const doCao = dai.firstElementChild.getBoundingClientRect().height;
        const khoangCuon = doCao * (dayHinh.length - 1);
        const hieuUng = dai.animate(
            [
                { transform: "translateY(0)" },
                { transform: `translateY(-${khoangCuon}px)` }
            ],
            {
                duration: 950 + thuTu * 320,
                easing: "cubic-bezier(.18,.55,.2,1)",
                fill: "forwards"
            }
        );

        try {
            await hieuUng.finished;
        } finally {
            dai.replaceChildren(dai.lastElementChild);
            hieuUng.cancel();
        }
    }

    playSelectedGame = async function (...args) {
        if (selectedGame !== "slot") return choiCu.apply(this, args);
        if (dangQuay || drawing || !canPlayMainGame()) return;

        const may = document.querySelector(".may-tai-loc");
        if (!may) return;

        const nut = document.getElementById("playGameBtn");
        const can = may.querySelector(".can-quay");
        const trangThai = document.getElementById("gameStatus");
        const taiKhoan = currentUser?.id;
        const conTrongGame = () =>
            may.isConnected && selectedGame === "slot" &&
            currentUser?.id === taiKhoan;

        dangQuay = drawing = true;
        nut.disabled = can.disabled = true;
        may.classList.add("dang-quay");
        trangThai.textContent = "Đang quay…";

        try {
            // Chỉ gọi một lần. Máy chủ chọn giải và ghi lịch sử.
            const { data, error } = await mainAccountPlay("slot");
            if (error) throw error;
            if (!conTrongGame()) return;

            const bo = boKetQua[Number(data.slot_combo) - 1];
            if (bo) {
                await Promise.allSettled(
                    [...may.querySelectorAll(".dai-cuon")].map(
                        (dai, i) => dungCuon(dai, bo[i], i)
                    )
                );
            }

            if (!conTrongGame()) return;
            trangThai.textContent = data.message || data.prize_name;

            // Dùng popup hiện có để giải tiền, cộng lượt và X2
            // đều đi qua đúng quy trình nhận thưởng của tài khoản.
            showResult(data);
        } catch (loi) {
            if (conTrongGame()) {
                trangThai.textContent = loi.message || "Chưa lấy được kết quả.";
            }
        } finally {
            dangQuay = drawing = false;
            if (conTrongGame()) {
                may.classList.remove("dang-quay");
                nut.disabled = can.disabled = false;
                nut.textContent = "🎰 QUAY LẠI";
            }
        }
    };
})();
// ============================================
// CÀI ĐẶT 24 TỔ HỢP MÁY QUAY TÀI LỘC
// ============================================

(() => {

    const get = id => document.getElementById(id);

    const slotIcons = [
        "🌼", "🧧", "🍊", "🏮", "🪙", "💰"
    ];

    const slotCombinations = [
        "012", "123", "234",
        "345", "450", "501",
        "001", "112", "223",
        "334", "445", "550",
        "010", "121", "232",
        "343", "454", "505",
        "000", "111", "222",
        "333", "444", "555"
    ];

    // 13 loại phần thưởng

    const rewards = {

        p8: ["Chúc bạn may mắn lần sau", 0],

        p1: ["Lì xì 1.000đ", 1000],

        p2: ["Lì xì 5.000đ", 5000],

        p3: ["Lì xì 10.000đ", 10000],

        p4: ["Lì xì 20.000đ", 20000],

        p5: ["Lì xì 50.000đ", 50000],

        p6: ["Lì xì 100.000đ", 100000],

        p7: ["Lì xì 200.000đ", 200000],

        p9: ["Lì xì 500.000đ", 500000],

        slot_plus_1: [
            "Thêm 1 lượt mở quà", 0
        ],

        slot_plus_2: [
            "Thêm 2 lượt mở quà", 0
        ],

        slot_wish: [
            "Thêm 1 lượt mở quà + lời chúc Tết", 0
        ],

        slot_x2: [
            "X2 tiền lượt kế tiếp", 0
        ]

    };

    // Cơ cấu giải mẫu, tổng trọng số 100

    const defaultRates = [

        ["p8", 6],
        ["p8", 6],
        ["p8", 6],

        ["p1", 6],
        ["p1", 6],
        ["p1", 6],

        ["p2", 5],
        ["p2", 5],
        ["p2", 5],

        ["slot_plus_1", 5],
        ["slot_plus_1", 5],

        ["slot_wish", 5],

        ["p3", 4],
        ["p3", 4],
        ["p3", 4],

        ["p4", 4],
        ["p4", 4],

        ["slot_plus_2", 4],

        ["slot_x2", 3],

        ["p5", 2.5],

        ["p6", 2],

        ["p7", 1.5],

        ["p7", 0.9],

        ["p9", 0.1]

    ];

    let items = [];
    let revision = null;
    let owner = null;
    let preset13 = false;
    let requestNumber = 0;
    let busy = false;

    function message(text) {
        get("slotSettingMessage").textContent = text;
    }

    function setBusy(value) {

        busy = value;

        get("slotSettingsPanel")
            .querySelectorAll("button, input")
            .forEach(element => {
                element.disabled = value;
            });

        if (!value && revision === null) {
            get("slotSaveBtn").disabled = true;
            get("slotDefaultBtn").disabled = true;
            get("slotEqualBtn").disabled = true;
        }
    }

    function formatMoney(amount) {

        return Number(amount).toLocaleString("vi-VN") + "đ";

    }

    // ========================================
    // HIỂN THỊ 24 TỔ HỢP
    // ========================================

    function renderSlotSettings() {

        const body = get("slotSettingRows");

        body.replaceChildren();

        items.forEach((item, index) => {

            const row = document.createElement("tr");

            const combination = slotCombinations[index];

            const symbols = [...combination]
                .map(number => slotIcons[Number(number)])
                .join(" ");

            row.innerHTML = `
                <td>${index + 1}</td>

                <td class="slot-setting-icons">
                    ${symbols}
                </td>

                <td class="slot-prize-name"></td>

                <td class="slot-money"></td>

                <td>
                    <input
                        type="number"
                        min="0"
                        max="1000000"
                        step="any"
                        class="slot-weight"
                        aria-label="Trọng số bộ ${index + 1}">
                </td>

                <td class="slot-percent">0%</td>
            `;

            row.querySelector(".slot-prize-name")
                .textContent = item.name;

            row.querySelector(".slot-money")
                .textContent = formatMoney(item.amount);

            const input = row.querySelector(".slot-weight");

            input.value = item.weight;

            input.addEventListener("input", () => {

                item.weight = input.valueAsNumber;

                updateSlotStatistics();

            });

            body.appendChild(row);

        });

        updateSlotStatistics();

    }

    // ========================================
    // TỰ ĐỘNG TÍNH PHẦN TRĂM
    // ========================================
  // ==========================================
// TÍNH TỶ LỆ GIẢI THƯỞNG MÁY QUAY QR
// ==========================================

function updateQRSlotRates() {

    const body = document.getElementById(
        "qrSlotRateRows"
    );

    if (!body) return;

    body.replaceChildren();

    const excludedPrizes = [

        "slot_plus_1",

        "slot_plus_2",

        "slot_wish",

        "slot_x2"

    ];

    let totalWeight = 0;

    let activeCount = 0;

    const weights = items.map(item => {

        const weight = Number(item.weight);

        if (
            excludedPrizes.includes(item.code) ||
            !Number.isFinite(weight) ||
            weight <= 0
        ) {
            return 0;
        }

        totalWeight += weight;

        activeCount++;

        return weight;

    });

    items.forEach((item, index) => {

        const weight = weights[index];

        const percent = totalWeight > 0

            ? weight / totalWeight * 100

            : 0;

        const combination =
            slotCombinations[index];

        const icons = [...combination]

            .map(number =>
                slotIcons[Number(number)]
            )

            .join(" ");

        const row = document.createElement("tr");

        if (weight === 0) {
            row.classList.add("qr-rate-off");
        }

        row.innerHTML = `

            <td>${index + 1}</td>

            <td class="slot-setting-icons">
                ${icons}
            </td>

            <td class="qr-prize-name"></td>

            <td class="slot-money">
                ${Number(item.amount)
                    .toLocaleString("vi-VN")}đ
            </td>

            <td>
                ${weight}
            </td>

            <td class="${
                weight > 0
                    ? "qr-rate-active"
                    : "qr-rate-disabled"
            }">

                ${
                    excludedPrizes.includes(item.code)
                        ? "Không áp dụng"
                        : percent.toFixed(3) + "%"
                }

            </td>

        `;

        row.querySelector(".qr-prize-name")
            .textContent = item.name;

        body.appendChild(row);

    });

    document.getElementById(
        "qrSlotActive"
    ).textContent = activeCount;

    document.getElementById(
        "qrSlotWeight"
    ).textContent = totalWeight.toFixed(2);

    document.getElementById(
        "qrSlotPercent"
    ).textContent = totalWeight > 0
        ? "100%"
        : "0%";

    document.getElementById(
        "qrSlotRateMessage"
    ).textContent = totalWeight > 0

        ? "Tỷ lệ QR được tính theo các giải hợp lệ. Nhấn lưu tỷ lệ để áp dụng thay đổi."

        : "⚠️ Chưa có tỷ lệ giải thưởng QR hợp lệ.";

}
function updateSlotStatistics() {

    updateQRSlotRates();

    // Giữ nguyên toàn bộ code cũ bên dưới
        const weights = items.map(item => {

            const weight = Number(item.weight);

            return Number.isFinite(weight) && weight > 0
                ? weight
                : 0;

        });

        const total = weights.reduce(
            (sum, weight) => sum + weight,
            0
        );

        const active = weights.filter(
            weight => weight > 0
        ).length;

        get("slotActiveCount").textContent = active;

        get("slotTotalWeight").textContent =
            total.toLocaleString("vi-VN", {
                maximumFractionDigits: 6
            });

        get("slotTotalPercent").textContent =
            total > 0 ? "100%" : "0%";

        const percentCells = get("slotSettingRows")
            .querySelectorAll(".slot-percent");

        percentCells.forEach((cell, index) => {

            const percent = total > 0
                ? weights[index] / total * 100
                : 0;

            cell.textContent = percent.toFixed(3) + "%";

            cell.style.color = percent > 0
                ? "#62ffad"
                : "#ff938f";

        });

    }

    // ========================================
    // TẢI VÀ LƯU TỶ LỆ SUPABASE
    // ========================================

    async function syncSlotSettings(save = false) {

        const userId = currentUser?.id;

        if (!userId) {
            message("Vui lòng đăng nhập.");
            return;
        }

        if (save && (
            busy ||
            owner !== userId ||
            revision === null
        )) {
            return;
        }

        let payload = null;

        if (save) {

            const invalid = items.some(item =>
                !Number.isFinite(item.weight) ||
                item.weight < 0 ||
                item.weight > 1000000
            );

            if (items.length !== 24 || invalid) {
                message("Kiểm tra lại trọng số của 24 tổ hợp.");
                return;
            }

            if (!items.some(item => item.weight > 0)) {
                message("Cần ít nhất một trọng số lớn hơn 0.");
                return;
            }

            payload = items.map(item => ({
                id: item.id,
                name: item.name,
                amount: Number(item.amount),
                weight: Number(item.weight)
            }));

            if (preset13) {
                payload[0].preset = "13";
            }

        } else {

            owner = userId;
            revision = null;
            items = [];
            preset13 = false;

            renderSlotSettings();

        }

        const request = ++requestNumber;

        setBusy(true);

        message(save
            ? "Đang lưu tỷ lệ..."
            : "Đang tải tỷ lệ..."
        );

        try {

            const { data, error } = await db.rpc(
                "slot_settings",
                {
                    p_items: payload,
                    p_rev: save ? revision : null
                }
            );

            if (
                request !== requestNumber ||
                currentUser?.id !== userId
            ) return;

            if (error) throw error;

            if (!Array.isArray(data?.items) ||
                data.items.length !== 24) {

                throw new Error(
                    "Supabase chưa trả về đủ 24 tổ hợp."
                );

            }

            items = data.items.map(item => ({
                ...item,
                weight: Number(item.weight)
            }));

            revision = data.rev;
            preset13 = Boolean(data.preset13);
            owner = userId;

            renderSlotSettings();

            message(save
                ? "✅ Đã lưu tỷ lệ thành công!"
                : "Đã tải tỷ lệ của tài khoản."
            );

        } catch (error) {

            if (
                request === requestNumber &&
                currentUser?.id === userId
            ) {
                message("❌ " + error.message);
            }

        } finally {

            if (request === requestNumber) {
                setBusy(false);
            }

        }

    }

    // ========================================
    // NÚT DÙNG 13 GIẢI MẪU
    // ========================================

    get("slotDefaultBtn").onclick = () => {

        if (busy || revision === null) return;

        items = defaultRates.map(([code, weight], index) => ({

            id: index + 1,

            code: code,

            name: rewards[code][0],

            amount: rewards[code][1],

            weight: weight

        }));

        preset13 = true;

        renderSlotSettings();

        message(
            "Đã chọn 13 giải mẫu. Nhấn Lưu tỷ lệ để áp dụng."
        );

    };

    // ========================================
    // CHIA ĐỀU 24 TỔ HỢP
    // ========================================

    get("slotEqualBtn").onclick = () => {

        if (busy || revision === null) return;

        items.forEach(item => {
            item.weight = 1;
        });

        renderSlotSettings();

        message("Mỗi tổ hợp có xác suất khoảng 4,167%.");

    };

    get("slotReloadBtn").onclick = () => {
        syncSlotSettings();
    };

    get("slotSaveBtn").onclick = () => {
        syncSlotSettings(true);
    };

    // ========================================
    // KẾT NỐI VỚI TRANG TỶ LỆ GIẢI CŨ
    // ========================================

    const previousLoadSettings = loadSettings;

    loadSettings = async function (...args) {

        const game = get("settingsGameSelect").value;

        const isSlot = game === "slot";

        get("slotSettingsPanel").hidden = !isSlot;

        if (!isSlot) {

            requestNumber++;
            busy = false;

            return previousLoadSettings.apply(this, args);

        }

        get("normalSettingsPanel").hidden = true;
        get("diceSettingsPanel").hidden = true;
        get("settingsMessage").textContent = "";

        await syncSlotSettings();

    };

    // Xóa dữ liệu hiển thị khi đổi tài khoản

    db.auth.onAuthStateChange((event, session) => {

        if (
            event === "SIGNED_OUT" ||
            (owner && session?.user?.id !== owner)
        ) {

            requestNumber++;

            items = [];
            revision = null;
            owner = null;
            preset13 = false;
            busy = false;

            get("slotSettingsPanel").hidden = true;

            renderSlotSettings();

            message("");

        }

    });

})();
// ==========================================
// CÂY MAI TÀI LỘC - TẾT 2027
// ==========================================

function renderTetLuckyTree(container) {

    // Vị trí 24 bao lì xì

    const gifts = [

        [37, 13],
        [48, 9],
        [59, 13],

        [24, 23],
        [35, 25],
        [48, 21],
        [61, 25],
        [72, 23],

        [12, 36],
        [24, 38],
        [36, 37],
        [48, 34],
        [60, 37],
        [72, 38],
        [83, 36],

        [17, 51],
        [30, 50],
        [43, 48],
        [56, 50],
        [69, 51],
        [80, 50],

        [28, 63],
        [47, 62],
        [66, 63]

    ];

    // Các cụm hoa và lá

    const clusters = [

        [250, 65, 80, 48],
        [170, 125, 95, 60],
        [330, 125, 95, 60],

        [100, 195, 80, 60],
        [210, 190, 100, 75],
        [355, 200, 110, 70],

        [145, 270, 115, 65],
        [270, 260, 100, 70],
        [390, 265, 75, 60],

        [190, 320, 75, 45],
        [310, 320, 80, 45]

    ];

    let flowers = "";

    let leaves = "";

    let seed = 2027;

    function randomTree() {

        seed = (seed * 16807) % 2147483647;

        return seed / 2147483647;

    }

    clusters.forEach(([cx, cy, rx, ry]) => {

        // Tạo lá cây

        for (let i = 0; i < 32; i++) {

            const angle = randomTree() * Math.PI * 2;

            const distance = Math.sqrt(randomTree());

            const x = cx +
                Math.cos(angle) * rx * distance;

            const y = cy +
                Math.sin(angle) * ry * distance;

            const rotation = randomTree() * 180;

            const colors = [
                "#28743f",
                "#429447",
                "#5da443",
                "#21723d",
                "#8db940"
            ];

            const color = colors[
                Math.floor(randomTree() * colors.length)
            ];

            leaves += `
                <ellipse
                    cx="${x}"
                    cy="${y}"
                    rx="13"
                    ry="5.5"
                    fill="${color}"
                    transform="rotate(
                        ${rotation} ${x} ${y}
                    )"
                />
            `;

        }

        // Tạo hoa mai vàng

        for (let i = 0; i < 19; i++) {

            const angle = randomTree() * Math.PI * 2;

            const distance = Math.sqrt(randomTree());

            const x = cx +
                Math.cos(angle) * rx * distance;

            const y = cy +
                Math.sin(angle) * ry * distance;

            const size = 0.55 + randomTree() * 0.65;

            flowers += `

                <g transform="
                    translate(${x} ${y})
                    scale(${size})
                    rotate(${randomTree() * 90})
                ">

                    ${Array.from(
                        { length: 5 },

                        (_, index) => `

                            <ellipse
                                cx="0"
                                cy="-6"
                                rx="4.7"
                                ry="6.5"
                                fill="#ffda38"
                                stroke="#ffae16"
                                stroke-width="0.6"
                                transform="rotate(${index * 72})"
                            />

                        `
                    ).join("")}

                    <circle
                        cx="0"
                        cy="0"
                        r="3.2"
                        fill="#eb7611"
                    />

                    <circle
                        cx="0"
                        cy="0"
                        r="1.3"
                        fill="#fff8bd"
                    />

                </g>

            `;

        }

    });

    container.innerHTML = `

        <div class="tet-tree-stage">

            <div class="tet-tree-glow"></div>

            <div class="tet-tree-shadow"></div>

            <div class="tet-tree-body">

                <svg
                    class="tet-tree-svg"
                    viewBox="0 0 500 540"
                    aria-hidden="true">

                    <defs>

                        <linearGradient id="tetTrunk">

                            <stop
                                offset="0%"
                                stop-color="#48200d"
                            />

                            <stop
                                offset="45%"
                                stop-color="#a65b25"
                            />

                            <stop
                                offset="100%"
                                stop-color="#55230d"
                            />

                        </linearGradient>

                    </defs>

                    <!-- Thân cây -->

                    <path
                        d="
                            M213 470
                            Q250 413 225 345
                            Q199 285 251 225
                            Q267 190 245 115
                            Q283 168 275 235
                            Q247 300 270 351
                            Q292 416 289 470
                            Z
                        "
                        fill="url(#tetTrunk)"
                    />

                    <!-- Cành cây -->

                    <g
                        fill="none"
                        stroke="#75401d"
                        stroke-linecap="round">

                        <path
                            d="M245 355 Q195 305 95 276 Q60 255 55 210"
                            stroke-width="15"
                        />

                        <path
                            d="M246 347 Q337 300 425 259 Q456 239 451 199"
                            stroke-width="15"
                        />

                        <path
                            d="M240 288 Q143 240 93 172"
                            stroke-width="13"
                        />

                        <path
                            d="M253 258 Q352 225 404 153"
                            stroke-width="13"
                        />

                        <path
                            d="M249 230 Q191 175 144 113"
                            stroke-width="10"
                        />

                        <path
                            d="M264 216 Q321 168 343 99"
                            stroke-width="10"
                        />

                        <path
                            d="M252 194 Q228 107 249 39"
                            stroke-width="9"
                        />

                        <path
                            d="M132 290 Q108 244 148 184"
                            stroke-width="7"
                        />

                        <path
                            d="M341 306 Q376 271 360 184"
                            stroke-width="7"
                        />

                        ${gifts.map(([x, y]) => `

                            <path
                                d="
                                    M250 275
                                    Q${(x + 3.2) * 5} ${y * 5.4 + 40}
                                    ${(x + 3.2) * 5} ${y * 5.4 - 15}
                                "
                                stroke-width="3"
                            />

                        `).join("")}

                    </g>

                    <!-- Lá cây -->

                    ${leaves}

                    <!-- Hoa mai -->

                    ${flowers}

                </svg>

                ${gifts.map(([x, y], index) => `

                    <div
                        class="tet-hanging-gift"
                        style="
                            left:${x}%;
                            top:${y}%;
                            --delay:-${index * 0.17}s;
                        ">

                        <div class="tet-gift-string"></div>

                        <div class="tet-gift-paper">

                            <div class="tet-gift-seal">
                                福
                            </div>

                        </div>

                    </div>

                `).join("")}

            </div>

            <div class="tet-tree-pot">
                LỘC
            </div>

            <div class="tet-pot-top"></div>

        </div>

    `;

}
// ==========================================
// KẾT NỐI CÂY TÀI LỘC TRANG CHÍNH
// ==========================================

(() => {

    const oldTreeRender = renderGameVisual;

    const oldTreePlay = playSelectedGame;

    let treeBusy = false;

    renderGameVisual = function(type) {

        const button =
            document.getElementById("playGameBtn");

        button.classList.remove("tet-shake-button");

        if (type !== "tree") {

            return oldTreeRender.apply(
                this,
                arguments
            );

        }

        const visual =
            document.getElementById("gameVisual");

        const choices =
            document.getElementById("gameChoices");

        choices.replaceChildren();

        selectedChoice = null;

        document.getElementById(
            "gameDescription"
        ).textContent =
            "Lắc cây mai để nhận lì xì đầu xuân!";

        document.getElementById(
            "gameStatus"
        ).textContent =
            "🌸 Nhấn lắc cây để hái lộc.";

        button.disabled = false;

        button.hidden = false;

        button.textContent = "🌳 LẮC CÂY";

        button.classList.add("tet-shake-button");

        renderTetLuckyTree(visual);

    };

    playSelectedGame = async function(...args) {

        if (selectedGame !== "tree") {

            return oldTreePlay.apply(this, args);

        }

        if (drawing || treeBusy) return;

        if (!canPlayMainGame()) return;

        const button =
            document.getElementById("playGameBtn");

        const visual =
            document.getElementById("gameVisual");

        const status =
            document.getElementById("gameStatus");

        const userId = currentUser?.id;

        treeBusy = true;

        drawing = true;

        button.disabled = true;

        button.textContent = "🌳 ĐANG LẮC CÂY...";

        status.textContent =
            "🌸 Đang tìm lộc đầu năm...";

        renderTetLuckyTree(visual);

        const stage = visual.querySelector(
            ".tet-tree-stage"
        );

        const stillActive = () =>
            selectedGame === "tree" &&
            currentUser?.id === userId &&
            stage.isConnected;

        try {

            // Lấy phần thưởng thật từ Supabase

            const { data, error } =
                await mainAccountPlay("tree");

            if (error) throw error;

            if (!data?.prize_code) {

                throw new Error(
                    "Chưa nhận được kết quả."
                );

            }

            if (!stillActive()) return;

            // Chạy hiệu ứng rơi bao lì xì

            try {

                await animateTetLuckyTree(visual);

            } catch (animationError) {

                console.error(animationError);

            }

            if (!stillActive()) return;

            status.textContent =
                "🎉 Bạn đã hái được lộc đầu xuân!";

            // Popup phần thưởng hiện tại

            showResult(data);

        } catch (error) {

            if (stillActive()) {

                status.textContent = error.message;

                notify(error.message);

            }

        } finally {

            drawing = false;

            treeBusy = false;

            if (stillActive()) {

                button.disabled = false;

                button.textContent =
                    "🌳 LẮC CÂY LẦN NỮA";

            }

        }

    };

})();
// ==========================================
// HIỆU ỨNG LẮC CÂY TÀI LỘC 2027
// ==========================================

async function animateTetLuckyTree(container) {

    const stage = container.querySelector(
        ".tet-tree-stage"
    );

    if (!stage) return;

    const tree = stage.querySelector(
        ".tet-tree-body"
    );

    const gifts = Array.from(
        stage.querySelectorAll(".tet-hanging-gift")
    );

    if (!tree || !gifts.length) return;

    const wait = ms =>
        new Promise(resolve => setTimeout(resolve, ms));

    if (
        window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        ).matches ||
        !stage.animate
    ) {
        return;
    }

    // ======================================
    // 1. BẮT ĐẦU LẮC CÂY
    // ======================================

    stage.classList.remove("tree-revealing");

    stage.classList.add("tree-active");

    tree.classList.add("is-shaking");

    // ======================================
    // 2. TẠO 60 CÁNH HOA MAI
    // ======================================

    for (let i = 0; i < 60; i++) {

        const petal = document.createElement("div");

        petal.className = "tree-petal-2027";

        petal.style.left =
            12 + Math.random() * 76 + "%";

        petal.style.top =
            8 + Math.random() * 45 + "%";

        const size = 5 + Math.random() * 8;

        petal.style.width = size + "px";

        petal.style.height = size * 1.4 + "px";

        stage.appendChild(petal);

        const drift = (Math.random() - 0.5) *
            stage.clientWidth * 0.35;

        const fall = stage.clientHeight *
            (0.35 + Math.random() * 0.3);

        const animation = petal.animate(

            [
                {
                    transform:
                        "translate(0,0) rotate(0deg)",

                    opacity: 0
                },

                {
                    transform: `
                        translate(
                            ${drift * 0.4}px,
                            ${fall * 0.15}px
                        )
                        rotate(120deg)
                    `,

                    opacity: 1,

                    offset: 0.25
                },

                {
                    transform: `
                        translate(
                            ${-drift * 0.4}px,
                            ${fall * 0.5}px
                        )
                        rotate(360deg)
                    `,

                    opacity: 1,

                    offset: 0.6
                },

                {
                    transform: `
                        translate(
                            ${drift}px,
                            ${fall}px
                        )
                        rotate(720deg)
                    `,

                    opacity: 0
                }
            ],

            {
                duration: 1500 + Math.random() * 1700,

                delay: Math.random() * 1900,

                easing: "ease-in",

                fill: "both"
            }

        );

        animation.finished
            .catch(() => {})
            .finally(() => petal.remove());

    }

    // ======================================
    // 3. TẠO 35 HẠT SÁNG
    // ======================================

    for (let i = 0; i < 35; i++) {

        const star = document.createElement("div");

        star.className = "tree-sparkle-2027";

        star.textContent = "✦";

        star.style.left =
            10 + Math.random() * 80 + "%";

        star.style.top =
            5 + Math.random() * 70 + "%";

        stage.appendChild(star);

        const effect = star.animate(

            [
                {
                    transform: "scale(0) rotate(0deg)",
                    opacity: 0
                },

                {
                    transform: "scale(1.5) rotate(90deg)",
                    opacity: 1
                },

                {
                    transform: "scale(0) rotate(180deg)",
                    opacity: 0
                }
            ],

            {
                duration: 600 + Math.random() * 900,

                delay: Math.random() * 2300,

                fill: "both"
            }

        );

        effect.finished
            .catch(() => {})
            .finally(() => star.remove());

    }

    // ======================================
    // 4. CHỜ CÂY LẮC 3 GIÂY
    // ======================================

    await wait(3000);

    tree.classList.remove("is-shaking");

    stage.classList.remove("tree-active");

    stage.classList.add("tree-revealing");

    if (!stage.isConnected) return;

    // ======================================
    // 5. CHỌN BAO LÌ XÌ RƠI
    // ======================================

    const randomIndex = Math.floor(
        Math.random() * gifts.length
    );

    const winner = gifts[randomIndex];

    winner.classList.add("tree-winner");

    winner.style.transformOrigin = "center";

    // Phát sáng trước khi rơi

    await wait(600);

    if (!stage.isConnected) return;

    winner.classList.add("is-falling");

    const stageRect =
        stage.getBoundingClientRect();

    const giftRect =
        winner.getBoundingClientRect();

    const x = stageRect.left +
        stageRect.width / 2 -
        giftRect.left -
        giftRect.width / 2;

    const y = stageRect.top +
        stageRect.height * 0.80 -
        giftRect.top -
        giftRect.height / 2;

    // ======================================
    // 6. BAO LÌ XÌ RƠI XUỐNG
    // ======================================

    const falling = winner.animate(

        [
            {
                transform:
                    "translate(0,0) rotate(0deg) scale(1)"
            },

            {
                transform: `
                    translate(
                        ${x * 0.25}px,
                        ${y * 0.10}px
                    )
                    rotate(-22deg)
                    scale(1.2)
                `,

                offset: 0.3
            },

            {
                transform: `
                    translate(
                        ${x * 0.7}px,
                        ${y * 0.55}px
                    )
                    rotate(20deg)
                    scale(1.6)
                `,

                offset: 0.7
            },

            {
                transform: `
                    translate(
                        ${x}px,
                        ${y}px
                    )
                    rotate(0deg)
                    scale(2)
                `
            }
        ],

        {
            duration: 1000,

            easing: "ease-in",

            fill: "forwards"
        }

    );

    await falling.finished;

    // ======================================
    // 7. BAO LÌ XÌ NẢY NHẸ
    // ======================================

    const bounce = winner.animate(

        [
            {
                transform: `
                    translate(${x}px, ${y}px)
                    scale(2)
                `
            },

            {
                transform: `
                    translate(${x}px, ${y - 28}px)
                    scale(2.2)
                `
            },

            {
                transform: `
                    translate(${x}px, ${y}px)
                    scale(2)
                `
            }
        ],

        {
            duration: 400,

            easing: "ease-in-out",

            fill: "forwards"
        }

    );

    await bounce.finished;

    // ======================================
    // 8. PHÓNG TO GIỮA MÀN HÌNH CÂY
    // ======================================

    const centerY =
        stageRect.top +
        stageRect.height / 2 -
        giftRect.top -
        giftRect.height / 2;

    const zoom = winner.animate(

        [
            {
                transform: `
                    translate(${x}px, ${y}px)
                    scale(2)
                `
            },

            {
                transform: `
                    translate(${x}px, ${centerY}px)
                    scale(5)
                `,

                filter: "brightness(1.2)"
            }
        ],

        {
            duration: 700,

            easing: "cubic-bezier(.2,.8,.2,1)",

            fill: "forwards"
        }

    );

    await zoom.finished;

    // ======================================
    // 9. PHÁO SÁNG XUNG QUANH BAO
    // ======================================

    for (let i = 0; i < 32; i++) {

        const spark = document.createElement("div");

        spark.className = "tree-sparkle-2027";

        spark.textContent = "✦";

        spark.style.left = "50%";

        spark.style.top = "50%";

        stage.appendChild(spark);

        const angle = Math.random() * Math.PI * 2;

        const distance =
            stage.clientWidth *
            (0.15 + Math.random() * 0.25);

        const dx = Math.cos(angle) * distance;

        const dy = Math.sin(angle) * distance;

        const burst = spark.animate(

            [
                {
                    transform:
                        "translate(0,0) scale(1)",

                    opacity: 1
                },

                {
                    transform: `
                        translate(${dx}px, ${dy}px)
                        scale(0)
                        rotate(360deg)
                    `,

                    opacity: 0
                }
            ],

            {
                duration: 600 + Math.random() * 500,

                easing: "ease-out",

                fill: "forwards"
            }

        );

        burst.finished
            .catch(() => {})
            .finally(() => spark.remove());

    }

    await wait(900);

}