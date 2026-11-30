
/* =====================================================
   TẾT 2027 - LỄ HỘI MAY MẮN
   MAIN APPLICATION - SUPABASE
===================================================== */


/* =====================================================
   1. SUPABASE CONFIGURATION
===================================================== */

const db = window.supabase.createClient(
    CONFIG.SUPABASE_URL,
    CONFIG.SUPABASE_ANON_KEY
);


/* =====================================================
   2. GLOBAL VARIABLES
===================================================== */

let currentUser = null;
let currentRole = "user";

let authMode = "login";

let selectedGame = null;
let selectedChoice = null;

let drawing = false;

// Ngăn sự kiện đăng nhập tự động trong lúc đăng ký
let ignoreAuthEvents = false;


/* =====================================================
   3. GAME DATA
===================================================== */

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
    box: ["🎁", "🎁", "🎁", "🎁","🎁","🎁"],
    scratch: ["🎫", "🎫", "🎫","🎫","🎫","🎫"],
    envelope: ["🧧", "🧧", "🧧", "🧧", "🧧","🧧"],
    number: ["1", "2", "3", "4", "5", "6", "7", "8", "9"],
    tree: ["🌸", "🌸", "🌸", "🌸", "🌸"]
};


const gameNames = Object.fromEntries(
    games.map(game => [game.id, game.name])
);


/* =====================================================
   4. UTILITIES
===================================================== */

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


/* =====================================================
   5. AUTHENTICATION
===================================================== */

// Chuyển đổi giữa đăng nhập và đăng ký

function switchAuth(mode) {

    authMode = mode;

    const loginTab = document.getElementById("loginTab");
    const registerTab = document.getElementById("registerTab");

    const title = document.getElementById("authTitle");
    const button = document.getElementById("authSubmit");

    const passwordInput = document.getElementById("password");

    loginTab.classList.toggle(
        "selected",
        mode === "login"
    );

    registerTab.classList.toggle(
        "selected",
        mode === "register"
    );

    title.textContent = mode === "login"
        ? "Chào mừng bạn!"
        : "Tạo tài khoản mới";

    button.textContent = mode === "login"
        ? "ĐĂNG NHẬP"
        : "ĐĂNG KÝ";

    passwordInput.autocomplete = mode === "login"
        ? "current-password"
        : "new-password";

    passwordInput.placeholder = mode === "login"
        ? "Nhập mật khẩu"
        : "Ít nhất 6 ký tự";

    document.getElementById("authMessage").textContent = "";
}


// Xử lý form đăng ký và đăng nhập

document.getElementById("authForm")
.addEventListener("submit", async function(event) {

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
        message.textContent = "Vui lòng nhập đầy đủ email và mật khẩu.";
        return;
    }

    if (mode === "register" && password.length < 6) {
        message.textContent = "Mật khẩu phải có ít nhất 6 ký tự.";
        return;
    }

    button.disabled = true;
    button.textContent = "ĐANG XỬ LÝ...";

    message.textContent = "";
    message.style.color = "#ffffff";

    try {

        /* =========================================
           ĐĂNG KÝ TÀI KHOẢN
        ========================================= */

        if (mode === "register") {

            // Chặn xử lý sự kiện đăng nhập trong lúc đăng ký
            ignoreAuthEvents = true;

            const { data, error } = await db.auth.signUp({
                email: email,
                password: password
            });

            if (error) {
                throw error;
            }

            // Nếu Supabase tự tạo session,
            // đăng xuất ngay để buộc người dùng đăng nhập lại.
            if (data.session) {

                const { error: signOutError } =
                    await db.auth.signOut();

                if (signOutError) {
                    throw signOutError;
                }
            }

            // XÓA TOÀN BỘ EMAIL VÀ MẬT KHẨU
            form.reset();

            // CHUYỂN SANG ĐĂNG NHẬP
            switchAuth("login");

            // THÔNG BÁO ĐĂNG KÝ THÀNH CÔNG
            message.style.color = "#72ff9c";

            if (data.session) {

                message.textContent =
                    "🎉 Đăng ký thành công! Vui lòng đăng nhập bằng tài khoản vừa tạo.";

            } else {

                message.textContent =
                    "🎉 Đăng ký thành công! Hãy kiểm tra Gmail để xác nhận email trước khi đăng nhập.";

            }

            return;
        }


        /* =========================================
           ĐĂNG NHẬP TÀI KHOẢN
        ========================================= */

        ignoreAuthEvents = true;

        const { data, error } = await db.auth.signInWithPassword({
            email: email,
            password: password
        });

        if (error) {
            throw error;
        }

        if (!data.session) {
            throw new Error("Không tạo được phiên đăng nhập.");
        }

        message.style.color = "#72ff9c";
        message.textContent = "Đăng nhập thành công!";

        // Tải thông tin người dùng và chuyển vào trang chủ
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

});


/* =====================================================
   6. SESSION MANAGEMENT
===================================================== */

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


/* =====================================================
   7. HEADER
===================================================== */

function updateHeader() {

    document.getElementById("userEmail").textContent =
        currentUser ? currentUser.email : "Khách";

    document.getElementById("logoutBtn").hidden =
        !currentUser;

    document.getElementById("adminNav").hidden =
        currentRole !== "admin";
}


/* =====================================================
   8. LOGOUT
===================================================== */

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


/* =====================================================
   9. NAVIGATION
===================================================== */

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

    if (name === "home") {
        renderHomeGames();
    }

    if (name === "games") {
        renderGames();
    }

    if (name === "rewards") {
        await loadRewards();
    }

    if (name === "history") {
        await loadHistory();
    }

    if (name === "settings") {
        await loadSettings();
    }

    if (name === "admin") {
        await loadAdmin();
    }
}


/* =====================================================
   10. GAME CARDS
===================================================== */

function gameCardHTML(game) {

    return `
        <div class="game-card"
             onclick="startGame('${game.id}')">

            <div class="game-icon">
                ${game.icon}
            </div>

            <h3>${escapeHTML(game.name)}</h3>

            <p>${escapeHTML(game.description)}</p>

            <button type="button">
                CHƠI NGAY
            </button>

        </div>
    `;
}


function renderGames() {

    document.getElementById("gameStage").hidden = true;

    document.getElementById("gamesGrid").hidden = false;

    document.getElementById("gamesGrid").innerHTML =
        games.map(gameCardHTML).join("");
}


function renderHomeGames() {

    document.getElementById("homeGames").innerHTML =
        games.slice(0, 4).map(gameCardHTML).join("");
}


/* =====================================================
   11. START GAME
===================================================== */

function startGame(type) {

    if (!currentUser) {
        showPage("auth");
        return;
    }

    if (drawing) return;

    const game = games.find(item => item.id === type);

    if (!game) return;

    selectedGame = type;
    selectedChoice = null;

    document.getElementById("gamesGrid").hidden = true;

    const stage = document.getElementById("gameStage");

    stage.hidden = false;

    document.getElementById("gameTitle").textContent =
        game.icon + " " + game.name;

    document.getElementById("gameDescription").textContent =
        game.description;

    document.getElementById("gameStatus").textContent =
        "Hãy thử vận may của bạn!";

    document.getElementById("playGameBtn").disabled = false;

    document.getElementById("playGameBtn").textContent =
        "THỬ VẬN MAY";

    renderGameVisual(type);
}


/* =====================================================
   12. GAME VISUALS
===================================================== */

function renderGameVisual(type) {

    const visual = document.getElementById("gameVisual");
    const choices = document.getElementById("gameChoices");

    choices.innerHTML = "";
    visual.innerHTML = "";

    if (type === "wheel") {

        visual.innerHTML = `
            <div class="wheel" id="wheel">
                🧧
            </div>
        `;

    }

    else if (type === "dice") {

        visual.innerHTML = `
            <div class="dice" id="dice">
                🎲
            </div>
        `;

    }

    else if (type === "slot") {

        visual.innerHTML = `
            <div class="slot" id="slot">
                <span>🧧</span>
                <span>🌸</span>
                <span>💰</span>
            </div>
        `;

    }

    else {

        const options = gameChoices[type] || [];

        choices.innerHTML = options.map((symbol, index) => `

            <button class="game-choice"
                type="button"
                data-choice="${index + 1}"
                onclick="selectChoice(this)">

                ${symbol}

            </button>

        `).join("");

    }
}


/* =====================================================
   13. SELECT GAME CHOICE
===================================================== */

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


/* =====================================================
   14. BACK TO GAMES
===================================================== */

function backToGames() {

    if (drawing) return;

    selectedGame = null;
    selectedChoice = null;

    renderGames();
}


/* =====================================================
   15. PLAY GAME
===================================================== */

async function playSelectedGame() {

    if (!currentUser || !selectedGame || drawing) return;

    const requiresChoice = [
        "box",
        "scratch",
        "envelope",
        "number",
        "tree"
    ].includes(selectedGame);

    if (requiresChoice && !selectedChoice) {

        notify("Bạn hãy chọn một phần trước!");

        return;
    }

    drawing = true;

    const button = document.getElementById("playGameBtn");

    const status = document.getElementById("gameStatus");

    button.disabled = true;

    button.textContent = "ĐANG THỬ VẬN MAY...";

    status.textContent = "✨ Đang khám phá phần thưởng...";

    const wheel = document.getElementById("wheel");
    const dice = document.getElementById("dice");
    const slot = document.getElementById("slot");

    if (wheel) {
        wheel.classList.add("spinning");
    }

    if (slot) {
        slot.classList.add("spinning");
    }

    if (dice) {
        dice.style.animation = "diceRoll .1s infinite";
    }

    const symbols = ["🧧", "🌸", "💰", "🎊", "✨"];

    const interval = setInterval(() => {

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

    let result = null;

    try {

        await new Promise(resolve => setTimeout(resolve, 1800));

        const { data, error } = await db.rpc("draw_game", {
            p_game_type: selectedGame
        });

        if (error) {
            throw error;
        }

        result = data;

    } catch (error) {

        status.textContent = error.message;

        notify(error.message);

    } finally {

        clearInterval(interval);

        if (wheel) {
            wheel.classList.remove("spinning");
        }

        if (slot) {
            slot.classList.remove("spinning");
        }

        if (dice) {
            dice.style.animation = "none";
        }

        drawing = false;

        button.disabled = false;

        button.textContent = "CHƠI LẠI";

    }

    if (!result) return;

    showResult(result);
}


/* =====================================================
   16. RESULT
===================================================== */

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


/* =====================================================
   17. CONFETTI
===================================================== */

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


/* =====================================================
   18. REWARDS
===================================================== */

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

            <span>
                ${item.amount === 0 ? "🍀" : "🧧"}
            </span>

            <h3>${escapeHTML(item.name)}</h3>

            <p>${money(item.amount)}</p>

        </div>

    `).join("");
}


/* =====================================================
   19. USER GAME HISTORY
===================================================== */

async function loadHistory() {

    const body = document.getElementById("historyBody");

    body.innerHTML = `
        <tr>
            <td colspan="4">Đang tải...</td>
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
                <td colspan="4">
                    ${escapeHTML(error.message)}
                </td>
            </tr>
        `;

        return;
    }

    if (!data.length) {

        body.innerHTML = `
            <tr>
                <td colspan="4">
                    Chưa có lịch sử trò chơi.
                </td>
            </tr>
        `;

        return;
    }

    body.innerHTML = data.map(item => `

        <tr>

            <td>
                ${escapeHTML(gameNames[item.game_type] || item.game_type)}
            </td>

            <td>
                ${escapeHTML(item.prize_name)}
            </td>

            <td>
                ${money(item.amount)}
            </td>

            <td>
                ${formatDate(item.created_at)}
            </td>

        </tr>

    `).join("");
}


/* =====================================================
   20. PERSONAL PROBABILITY SETTINGS
===================================================== */

async function loadSettings() {

    const list = document.getElementById("settingsList");

    list.innerHTML = "Đang tải tỷ lệ...";

    const { data: settings, error } = await db
        .from("prize_settings")
        .select("id,prize_code,weight")
        .eq("user_id", currentUser.id)
        .order("prize_code");

    if (error) {

        list.textContent = error.message;

        return;
    }

    const { data: prizes, error: prizeError } = await db
        .from("prizes")
        .select("code,name,amount,active");

    if (prizeError) {

        list.textContent = prizeError.message;

        return;
    }

    const prizeMap = new Map(
        prizes.map(prize => [prize.code, prize])
    );

    list.innerHTML = settings.map(setting => {

        const prize = prizeMap.get(setting.prize_code);

        if (!prize) return "";

        return `

            <div class="setting-row">

                <div>

                    <strong>
                        ${escapeHTML(prize.name)}
                    </strong>

                    <small>
                        - ${money(prize.amount)}
                    </small>

                </div>

                <input
                    type="number"
                    class="weight-input"
                    data-id="${setting.id}"
                    value="${setting.weight}"
                    min="0"
                    max="100"
                    step="1"
                    aria-label="Tỷ lệ ${escapeHTML(prize.name)}"
                >

            </div>

        `;

    }).join("");

    document.querySelectorAll(".weight-input").forEach(input => {

        input.addEventListener("input", updateTotal);

    });

    updateTotal();
}


function updateTotal() {

    const inputs = [...document.querySelectorAll(".weight-input")];

    const total = inputs.reduce((sum, input) => {

        return sum + (Number(input.value) || 0);

    }, 0);

    document.getElementById("totalWeight").textContent =
        total.toFixed(2) + "%";

    document.getElementById("totalWeight").style.color =
        Math.abs(total - 100) < 0.001
            ? "#72ff9c"
            : "#ff7777";
}


/* =====================================================
   21. SAVE PROBABILITY SETTINGS
===================================================== */

async function saveSettings() {

    const button = document.getElementById("saveSettingsBtn");

    const message = document.getElementById("settingsMessage");

    const inputs = [...document.querySelectorAll(".weight-input")];

    const values = inputs.map(input => Number(input.value));

    if (values.some(value =>
        !Number.isFinite(value) || value < 0 || value > 100
    )) {

        message.textContent = "Tỷ lệ phải từ 0 đến 100%.";

        return;
    }

    const total = values.reduce((a, b) => a + b, 0);

    if (Math.abs(total - 100) > 0.001) {

        message.textContent =
            "Tổng tỷ lệ phải bằng chính xác 100%.";

        return;
    }

    button.disabled = true;

    try {

        const updates = inputs.map((input, index) => ({

            id: Number(input.dataset.id),

            weight: values[index]

        }));

        for (const item of updates) {

            const { error } = await db
                .from("prize_settings")
                .update({
                    weight: item.weight
                })
                .eq("id", item.id)
                .eq("user_id", currentUser.id);

            if (error) {
                throw error;
            }

        }

        message.textContent =
            "Đã lưu tỷ lệ thành công!";

        notify("Đã cập nhật xác suất!");

    } catch (error) {

        message.textContent = error.message;

    } finally {

        button.disabled = false;

    }
}


/* =====================================================
   22. ADMIN DASHBOARD
===================================================== */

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

                <td>
                    ${escapeHTML(user.email)}
                </td>

                <td>
                    ${user.role === "admin" ? "👑 Admin" : "Người dùng"}
                </td>

                <td>
                    ${new Date(user.created_at).toLocaleDateString("vi-VN")}
                </td>

            </tr>

        `).join("");

    const userMap = new Map(
        users.map(user => [user.id, user.email])
    );

    const body = document.getElementById("adminHistoryBody");

    body.innerHTML = history.map(item => `

        <tr>

            <td>
                ${escapeHTML(userMap.get(item.user_id) || "Không rõ")}
            </td>

            <td>
                ${escapeHTML(gameNames[item.game_type] || item.game_type)}
            </td>

            <td>
                ${escapeHTML(item.prize_name)}
            </td>

            <td>
                ${money(item.amount)}
            </td>

            <td>
                ${formatDate(item.created_at)}
            </td>

            <td>

                <button class="danger-button"
                    onclick="deleteHistory(${item.id})">

                    Xóa

                </button>

            </td>

        </tr>

    `).join("");

    if (!history.length) {

        body.innerHTML = `
            <tr>
                <td colspan="6">
                    Chưa có lịch sử.
                </td>
            </tr>
        `;

    }
}


/* =====================================================
   23. ADMIN DELETE ONE HISTORY
===================================================== */

async function deleteHistory(id) {

    if (currentRole !== "admin") return;

    if (!confirm("Bạn có chắc muốn xóa lịch sử này?")) {
        return;
    }

    const { error } = await db
        .from("game_history")
        .delete()
        .eq("id", id);

    if (error) {

        notify(error.message);

        return;
    }

    notify("Đã xóa lịch sử.");

    await loadAdmin();
}


/* =====================================================
   24. ADMIN DELETE ALL HISTORY
===================================================== */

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


/* =====================================================
   25. APPLICATION INITIALIZATION
===================================================== */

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


/* =====================================================
   26. SUPABASE AUTH STATE LISTENER
===================================================== */

db.auth.onAuthStateChange((event) => {

    // Không xử lý sự kiện trong lúc đăng ký hoặc đăng nhập
    // vì các thao tác này đã được xử lý trực tiếp trong form.
    if (ignoreAuthEvents) return;

    if (event === "SIGNED_IN" || event === "SIGNED_OUT") {

        setTimeout(() => {

            if (ignoreAuthEvents) return;

            loadSession();

        }, 0);

    }

});


/* =====================================================
   27. START APPLICATION
===================================================== */

initializeApp();

console.log("TẾT 2027 - LỄ HỘI MAY MẮN READY!");
