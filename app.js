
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

// Trạng thái lượt chơi 24 hộp quà
let boxShuffleReady = false;
let boxOpened = false;
let boxRoundId = null;
let boxRoundLoading = false;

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
    box: Array.from({ length: 24 }, () => "🎁"),
    scratch: ["🎫", "🎫", "🎫", "🎫", "🎫", "🎫"],
    envelope: ["🧧", "🧧", "🧧", "🧧", "🧧", "🧧"],
    number: ["1", "2", "3", "4", "5", "6", "7", "8", "9"],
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
    await showPage("auth");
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
    if (name === "games") renderGames();
    if (name === "rewards") await loadRewards();
    if (name === "history") await loadHistory();
    if (name === "settings") await loadSettings();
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

    // Reset trạng thái hộp quà mỗi khi bắt đầu lượt mới
    if (type === "box") {
        boxShuffleReady = false;
        boxOpened = false;
        boxRoundId = null;
        boxRoundLoading = false;
    }

    const gamesGrid = document.getElementById("gamesGrid");
    const stage = document.getElementById("gameStage");

    gamesGrid.hidden = true;
    stage.hidden = false;

    document.getElementById("gameTitle").textContent =
        game.icon + " " + game.name;

    document.getElementById("gameDescription").textContent =
        game.description;

    document.getElementById("gameStatus").textContent =
        type === "box"
            ? "Đang chuẩn bị 24 hộp quà của bạn..."
            : "Hãy thử vận may của bạn!";

    const playButton = document.getElementById("playGameBtn");

    playButton.disabled = false;
    playButton.textContent = "THỬ VẬN MAY";

    renderGameVisual(type);

    stage.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });
}

// =====================================================
// 12. GAME VISUALS
// =====================================================

function renderGameVisual(type) {
    const visual = document.getElementById("gameVisual");
    const choices = document.getElementById("gameChoices");

    choices.innerHTML = "";
    visual.innerHTML = "";

    if (type === "wheel") {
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
        visual.innerHTML = `
            <div class="dice" id="dice">🎲</div>
        `;

    } else if (type === "slot") {
        visual.innerHTML = `
            <div class="slot" id="slot">
                <span>🧧</span>
                <span>🌸</span>
                <span>💰</span>
            </div>
        `;

    } else if (type === "box") {
        // Giao diện 24 hộp được tạo ở PHẦN 3
        renderMysteryBoxes();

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
// 13. SELECT GAME CHOICE
// =====================================================

function selectChoice(button) {
    if (drawing) return;

    document.querySelectorAll(".game-choice").forEach(item => {
        item.classList.remove("selected");
    });

    button.classList.add("selected");

    selectedChoice = button.dataset.choice;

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

    boxShuffleReady = false;
    boxOpened = false;
    boxRoundId = null;
    boxRoundLoading = false;

    renderGames();
}

// =====================================================
// 15. MYSTERY BOX - 24 HỘP QUÀ
// =====================================================

// Chuẩn bị vòng chơi từ Supabase
// Dữ liệu phần thưởng được tạo ở phía máy chủ.

async function prepareMysteryBoxRound() {
    const { data, error } = await db.rpc("prepare_box_round");

    if (error) {
        throw error;
    }

    if (!data || !data.round_id || !Array.isArray(data.items)) {
        throw new Error("Dữ liệu vòng chơi không hợp lệ.");
    }

    if (data.items.length !== 24) {
        throw new Error("Vòng chơi phải có đúng 24 phần thưởng.");
    }

    boxRoundId = data.round_id;

    // slot_no là mã vị trí cố định của phần thưởng.
    // Khi trộn, phần thưởng và slot_no luôn đi cùng nhau.
    boxItems = data.items.map(item => ({
        slot_no: Number(item.slot_no),
        prize_code: item.prize_code,
        prize_name: item.prize_name,
        amount: Number(item.amount || 0)
    }));

    return boxItems;
}


// =====================================================
// 16. HIỂN THỊ 24 HỘP
// =====================================================

async function renderMysteryBoxes() {
    const visual = document.getElementById("gameVisual");
    const choices = document.getElementById("gameChoices");
    const playButton = document.getElementById("playGameBtn");
    const status = document.getElementById("gameStatus");

    if (!visual) return;

    choices.innerHTML = "";

    visual.innerHTML = `
        <div class="mystery-box-section">

            <h3>🎁 24 HỘP QUÀ MAY MẮN 🎁</h3>

            <p>
                Xem trước phần thưởng trong từng hộp,
                sau đó úp hộp và trộn 3 lần.
            </p>

            <div class="mystery-box-grid" id="mysteryBoxGrid">
                Đang chuẩn bị hộp quà...
            </div>

            <div class="mystery-box-controls">

                <button
                    type="button"
                    id="shuffleBoxesBtn"
                    onclick="coverAndShuffleMysteryBoxes()"
                    disabled>
                    ÚP HỘP & TRỘN 3 LẦN
                </button>

            </div>

            <div class="mystery-box-hint" id="boxShuffleHint">
                Đang tải phần thưởng...
            </div>

        </div>
    `;

    playButton.disabled = true;
    playButton.textContent = "MỞ HỘP";

    boxRoundLoading = true;
    boxShuffleReady = false;
    boxOpened = false;
    boxRoundId = null;
    selectedChoice = null;

    try {
        await prepareMysteryBoxRound();

        renderBoxPreview();

        boxRoundLoading = false;

        document.getElementById("shuffleBoxesBtn").disabled = false;

        document.getElementById("boxShuffleHint").textContent =
            "Hãy kiểm tra phần thưởng trước khi úp hộp.";

        status.textContent =
            "Đã chuẩn bị đủ 24 phần thưởng!";

    } catch (error) {
        console.error(error);

        boxRoundLoading = false;

        document.getElementById("mysteryBoxGrid").textContent =
            "Không thể tải phần thưởng.";

        document.getElementById("boxShuffleHint").textContent =
            error.message;

        status.textContent = "Lỗi chuẩn bị hộp quà.";

        notify(error.message);
    }
}


// =====================================================
// 17. HIỂN THỊ PHẦN THƯỞNG TRƯỚC KHI TRỘN
// =====================================================

function renderBoxPreview() {
    const grid = document.getElementById("mysteryBoxGrid");

    if (!grid) return;

    grid.innerHTML = boxItems.map(item => `
        <button
            type="button"
            class="mystery-box"
            data-slot-no="${item.slot_no}"
            onclick="selectMysteryBox(this)">

            <span class="box-icon">🎁</span>

            <span class="box-number">
                HỘP ${item.slot_no}
            </span>

            <span class="box-prize">
                ${escapeHTML(item.prize_name)}
            </span>

        </button>
    `).join("");
}


// =====================================================
// 18. CHỌN HỘP
// =====================================================

function selectMysteryBox(button) {
    if (drawing || boxOpened || !boxShuffleReady) return;

    if (button.classList.contains("opened")) return;

    document.querySelectorAll(".mystery-box").forEach(item => {
        item.classList.remove("selected");
    });

    button.classList.add("selected");

    // Giữ nguyên slot_no, không dùng vị trí hiển thị.
    selectedChoice = button.dataset.slotNo;

    const status = document.getElementById("gameStatus");

    status.textContent =
        "Bạn đã chọn hộp số " + selectedChoice +
        ". Nhấn MỞ HỘP để nhận phần thưởng.";

    const playButton = document.getElementById("playGameBtn");

    playButton.disabled = false;
    playButton.textContent = "MỞ HỘP";
}


// =====================================================
// 19. ÚP HỘP VÀ TRỘN 3 LẦN
// =====================================================

async function coverAndShuffleMysteryBoxes() {
    if (drawing || boxRoundLoading || boxShuffleReady || boxOpened) {
        return;
    }

    if (!boxRoundId || boxItems.length !== 24) {
        notify("Chưa có dữ liệu 24 hộp quà.");
        return;
    }

    const grid = document.getElementById("mysteryBoxGrid");
    const shuffleButton = document.getElementById("shuffleBoxesBtn");
    const playButton = document.getElementById("playGameBtn");
    const hint = document.getElementById("boxShuffleHint");

    if (!grid) return;

    drawing = true;
    shuffleButton.disabled = true;
    playButton.disabled = true;

    selectedChoice = null;

    // Úp toàn bộ hộp, ẩn tên phần thưởng.
    document.querySelectorAll(".mystery-box").forEach(box => {
        box.classList.remove("selected");
        box.querySelector(".box-icon").textContent = "🎁";
        box.querySelector(".box-number").textContent = "HỘP BÍ MẬT";
        box.querySelector(".box-prize").textContent = "???";
    });

    try {
        // Trộn đúng 3 lần
        for (let round = 1; round <= 3; round++) {
            hint.textContent = `Đang trộn lần ${round}/3...`;

            const cards = Array.from(
                grid.querySelectorAll(".mystery-box")
            );

            // Fisher-Yates shuffle
            for (let i = cards.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));

                [cards[i], cards[j]] = [cards[j], cards[i]];
            }

            // Chỉ đổi vị trí DOM.
            // Không sửa data-slot-no của bất kỳ hộp nào.
            cards.forEach(card => grid.appendChild(card));

            await new Promise(resolve => setTimeout(resolve, 700));
        }

        boxShuffleReady = true;

        hint.textContent =
            "Đã trộn xong 3 lần! Hãy chọn một hộp để mở.";

        document.getElementById("gameStatus").textContent =
            "🎁 Hãy chọn một trong 24 hộp quà!";

    } catch (error) {
        console.error(error);
        notify("Không thể trộn hộp quà.");
    } finally {
        drawing = false;
    }
}

async function playSelectedGame() {
    if (!currentUser || !selectedGame || drawing) return;

    // Xử lý riêng trò chơi 24 hộp quà
    if (selectedGame === "box") {
        if (!boxRoundId || !boxShuffleReady) {
            notify("Vui lòng úp hộp và trộn đủ 3 lần!");
            return;
        }

        if (boxOpened) {
            notify("Bạn đã mở hộp trong lượt này!");
            return;
        }

        if (!selectedChoice) {
            notify("Vui lòng chọn một hộp quà!");
            return;
        }

        return openSelectedMysteryBox();
    }

    // Các trò chơi khác giữ nguyên cơ chế draw_game
    const requiresChoice = [
        "scratch",
        "envelope",
        "number",
        "tree"
    ].includes(selectedGame);

    if (requiresChoice && !selectedChoice) {
        notify("Vui lòng chọn một phần thưởng!");
        return;
    }

    drawing = true;

    const button = document.getElementById("playGameBtn");

    try {
        if (button) {
            button.disabled = true;
            button.textContent = "ĐANG QUAY...";
        }

        const { data, error } = await db.rpc("draw_game", {
            p_game_type: selectedGame
        });

        if (error) throw error;

        if (selectedGame === "wheel") {
            await spinWheelToResult(data);
        }

        showResult(data);

    } catch (error) {
        console.error(error);
        notify(error.message || "Có lỗi xảy ra!");

    } finally {
        drawing = false;

        if (button && !boxOpened) {
            button.disabled = false;
            button.textContent = "CHƠI LẠI";
        }
    }
}